"""Prepare a local-only portable candidate; never install or modify Steam.

The manifest hashes immutable payload files, excluding itself and the top-level
.local profile/evidence directory. Existing outputs are always refused.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]


def plain(path):
    """Reject symlinks and Windows junctions/reparse points, including parents."""
    for item in (path, *path.parents):
        if item.exists() or item.is_symlink():
            info = item.lstat()
            if stat.S_ISLNK(info.st_mode) or getattr(info, 'st_file_attributes', 0) & 0x400:
                raise ValueError(f'Links/reparse points are forbidden: {item}')


def files_under(directory, omit_node_modules=False):
    plain(directory)
    if not directory.is_dir():
        raise ValueError(f'Missing directory: {directory}')
    result = []
    def fail(error):
        raise error

    for parent, dirs, files in os.walk(directory, followlinks=False, onerror=fail):
        parent = Path(parent)
        for name in dirs + files:
            plain(parent / name)
        if omit_node_modules:
            dirs[:] = [name for name in dirs if name != 'node_modules']
        dirs.sort()
        for name in sorted(files):
            item = parent / name
            if not item.is_file():
                raise ValueError(f'Not a regular file: {item}')
            result.append(item)
    return result


def package_at(name, importer, desktop):
    if not re.fullmatch(r'(?:@[A-Za-z0-9_.-]+/)?[A-Za-z0-9_.-]+', name) or name in ('.', '..'):
        raise ValueError(f'Invalid dependency name: {name}')
    here = importer
    while here.is_relative_to(desktop):
        if here.name != 'node_modules':
            candidate = here / 'node_modules' / name
            plain(candidate)
            if (candidate / 'package.json').is_file():
                return candidate
        if here == desktop:
            break
        here = here.parent
    raise FileNotFoundError(f'Missing runtime dependency {name} required by {importer}')


def runtime_packages(desktop, metadata):
    pending = [(name, desktop, False) for name in metadata.get('dependencies', {})]
    found = {}
    while pending:
        name, importer, optional = pending.pop()
        try:
            package = package_at(name, importer, desktop)
        except FileNotFoundError:
            if optional:
                continue
            raise
        if package in found:
            continue
        info = json.loads((package / 'package.json').read_text(encoding='utf-8'))
        found[package] = {'path': package.relative_to(desktop).as_posix(),
                          'name': info['name'], 'version': info['version']}
        dependencies = dict(info.get('dependencies', {}))
        optional_names = info.get('optionalDependencies', {})
        dependencies.update(optional_names)
        # Non-optional peers can be runtime imports as well. Installed optional
        # peers are retained, absent optional peers are allowed by npm's contract.
        dependencies.update(info.get('peerDependencies', {}))
        peer_meta = info.get('peerDependenciesMeta', {})
        pending.extend((dep, package, dep in optional_names or
                        peer_meta.get(dep, {}).get('optional', False))
                       for dep in dependencies)
    return found


def digest(path):
    result = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            result.update(chunk)
    return result.hexdigest()


def inventory(output):
    entries = []
    # Do not inspect mutable profile contents: Chromium can create live locks.
    for child in sorted(output.iterdir()):
        if child.name == '.local':
            plain(child)
            continue
        if child.name == 'manifest.json':
            plain(child)
            continue
        candidates = files_under(child) if child.is_dir() else [child]
        for path in candidates:
            plain(path)
            entries.append({'path': path.relative_to(output).as_posix(),
                            'sha256': digest(path), 'bytes': path.stat().st_size})
    return sorted(entries, key=lambda item: item['path'])


def candidate_hash(entries):
    canonical = [{'path': entry['path'], 'sha256': entry['sha256']} for entry in entries]
    return hashlib.sha256(json.dumps(canonical, sort_keys=True, separators=(',', ':'),
                                     ensure_ascii=True).encode('utf-8')).hexdigest()


def local_path(raw):
    path = Path(raw)
    if not path.is_absolute():
        raise ValueError('Output must be an absolute path under repository .local')
    plain(path)
    path = path.resolve()
    allowed = (ROOT / '.local').resolve()
    if path == allowed or not path.is_relative_to(allowed):
        raise ValueError('Output must be a child of repository .local')
    return path


def verify(output):
    plain(output)
    plain(output / 'manifest.json')
    manifest = json.loads((output / 'manifest.json').read_text(encoding='utf-8'))
    entries = inventory(output)
    if entries != manifest['files'] or len(entries) != manifest['fileCount']:
        raise ValueError('Candidate file inventory/hash mismatch')
    if candidate_hash(entries) != manifest['candidateSha256']:
        raise ValueError('Candidate digest mismatch')
    return manifest


def prepare(output, version, commit):
    if output.exists():
        raise ValueError(f'Refusing existing output: {output}')
    if not re.fullmatch(r'\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?', version):
        raise ValueError('Version must be a semantic version')
    if not re.fullmatch(r'[0-9a-f]{40}', commit):
        raise ValueError('Source commit must be an exact lowercase 40-character SHA')
    actual = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    if actual != commit:
        raise ValueError(f'Source commit differs from current HEAD: {actual}')
    desktop = ROOT / 'desktop'
    plain(desktop / 'package.json')
    metadata = json.loads((desktop / 'package.json').read_text(encoding='utf-8'))
    packages = runtime_packages(desktop, metadata)
    plan = []

    def add_tree(source, target, omit_node_modules=False):
        plan.extend((path, target / path.relative_to(source))
                    for path in files_under(source, omit_node_modules))

    for path in sorted(desktop.glob('*.cjs')):
        plain(path)
        plan.append((path, Path('desktop') / path.name))
    add_tree(desktop / 'build', Path('desktop/build'))
    add_tree(desktop / 'app', Path('desktop/app'))
    add_tree(desktop / 'node_modules/electron/dist', Path('runtime'))
    add_tree(ROOT / 'gamedata/ultima5', Path('gamedata/ultima5'))
    for package in sorted(packages):
        add_tree(package, Path('desktop') / package.relative_to(desktop), True)
    if not (desktop / 'app/index.html').is_file():
        raise ValueError('Built desktop/app/index.html is required')
    if not (desktop / 'node_modules/electron/dist/electron.exe').is_file():
        raise ValueError('Windows Electron runtime is required')
    targets = [target.as_posix() for _, target in plan]
    if len(targets) != len(set(targets)):
        raise ValueError('Duplicate candidate destination')
    # Validation above completes before the first write. An interrupted candidate
    # is left for inspection and must never be reused as a later output.
    output.parent.mkdir(parents=True, exist_ok=True)
    output.mkdir()
    (output / '.local').mkdir()
    for source, relative in sorted(plan, key=lambda pair: pair[1].as_posix()):
        destination = output / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, destination)
    metadata['version'] = version
    (output / 'desktop/package.json').write_text(
        json.dumps(metadata, indent=2, ensure_ascii=True) + '\n', encoding='utf-8')
    entries = inventory(output)
    manifest = {'schemaVersion': 1, 'version': version, 'sourceCommit': commit,
                'candidateSha256': candidate_hash(entries), 'fileCount': len(entries),
                'hashAlgorithm': 'sha256', 'excluded': ['manifest.json', '.local/**'],
                'runtimeVersion': (output / 'runtime/version').read_text().strip(),
                'runtimePackages': sorted(packages.values(), key=lambda item: item['path']),
                'files': entries}
    (output / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    return verify(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', help='New absolute candidate directory under repository .local')
    parser.add_argument('--version')
    parser.add_argument('--source-commit')
    parser.add_argument('--verify', metavar='DIRECTORY', help='Verify a previously prepared local candidate')
    args = parser.parse_args()
    if args.verify:
        if args.output or args.version or args.source_commit:
            parser.error('--verify cannot be combined with preparation arguments')
        output = local_path(args.verify)
        manifest = verify(output)
    else:
        if not all((args.output, args.version, args.source_commit)):
            parser.error('--output, --version and --source-commit are required')
        output = local_path(args.output)
        manifest = prepare(output, args.version, args.source_commit)
    print(json.dumps({'output': str(output), 'sourceCommit': manifest['sourceCommit'],
                      'version': manifest['version'], 'fileCount': manifest['fileCount'],
                      'candidateSha256': manifest['candidateSha256']}, indent=2))


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        print(f'ERROR: {error}', file=sys.stderr)
        sys.exit(1)
