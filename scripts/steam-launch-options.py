"""Change only Ultima V's Steam launch line, with Steam closed and a byte backup."""
import argparse
import csv
import io
import os
from pathlib import Path
import subprocess
import tempfile


APP_PATH = ('UserLocalConfigStore', 'Software', 'Valve', 'Steam', 'apps', '3067520')
CONTROLLER_PATH = ('UserLocalConfigStore', 'apps', '3067520')
KEYS = ('LaunchOptions', 'UseSteamControllerConfig')


def tokens(text):
    result = []
    i = 0
    while i < len(text):
        if text[i].isspace():
            i += 1
        elif text.startswith('//', i):
            end = text.find('\n', i)
            i = len(text) if end < 0 else end + 1
        elif text[i] in '{}':
            result.append((text[i], text[i], i, i + 1))
            i += 1
        elif text[i] == '"':
            start = i
            i += 1
            value = []
            while i < len(text) and text[i] != '"':
                if text[i] == '\\':
                    i += 1
                    if i == len(text):
                        raise ValueError('Unterminated VDF escape')
                    value.append({'n': '\n', 't': '\t', '"': '"', '\\': '\\'}.get(text[i], '\\' + text[i]))
                else:
                    value.append(text[i])
                i += 1
            if i == len(text):
                raise ValueError('Unterminated VDF string')
            i += 1
            result.append(('string', ''.join(value), start, i))
        else:
            raise ValueError('Unexpected unquoted VDF token')
    return result


def parse(text):
    stream = tokens(text)
    position = 0

    def block(nested=False):
        nonlocal position
        entries = []
        while position < len(stream):
            key = stream[position]
            if key[0] == '}':
                if not nested:
                    raise ValueError('Unexpected VDF closing brace')
                position += 1
                return entries, key
            if key[0] != 'string' or position + 1 >= len(stream):
                raise ValueError('Invalid VDF key/value')
            value = stream[position + 1]
            position += 2
            if value[0] == '{':
                children, close = block(True)
                entries.append((key, children, close))
            elif value[0] == 'string':
                entries.append((key, value, None))
            else:
                raise ValueError('Invalid VDF value')
        if nested:
            raise ValueError('Unclosed VDF block')
        return entries, None

    return block()[0]


def app_block(text, key='LaunchOptions'):
    if key not in KEYS:
        raise ValueError('Unsupported configuration key')
    entries = parse(text)
    close = None
    for part in CONTROLLER_PATH if key == 'UseSteamControllerConfig' else APP_PATH:
        matches = [entry for entry in entries if entry[0][1].casefold() == part.casefold()]
        if len(matches) != 1 or matches[0][2] is None:
            raise ValueError('Required unique Ultima V configuration block is missing')
        _, entries, close = matches[0]
    matches = [entry for entry in entries if entry[0][1].casefold() == key.casefold()]
    if len(matches) > 1 or (matches and matches[0][2] is not None):
        raise ValueError('Ambiguous Ultima V configuration key')
    return matches[0][1] if matches else None, close


def launch_line(text, key='LaunchOptions'):
    value, _ = app_block(text, key)
    return value[1] if value else None


def patched(text, line, key='LaunchOptions'):
    if any(character in line for character in '\r\n\0'):
        raise ValueError('Launch line must be a single line without NUL')
    quoted = '"' + line.replace('\\', '\\\\').replace('"', '\\"') + '"'
    if key == 'UseSteamControllerConfig' and line not in ('0', '1', '2'):
        raise ValueError('Steam controller configuration must be 0, 1 or 2')
    value, close = app_block(text, key)
    if value:
        output = text[:value[2]] + quoted + text[value[3]:]
    else:
        newline = '\r\n' if '\r\n' in text else '\n'
        line_start = text.rfind('\n', 0, close[2]) + 1
        prefix = text[line_start:close[2]]
        if prefix.strip() == '':
            output = text[:line_start] + prefix + '\t"' + key + '"\t\t' + quoted + newline + text[line_start:]
        else:
            output = text[:close[2]] + newline + '\t"' + key + '"\t\t' + quoted + newline + text[close[2]:]
    if launch_line(output, key) != line:
        raise ValueError('Candidate launch line verification failed')
    return output


def decode(data):
    for bom, encoding in ((b'\xff\xfe', 'utf-16-le'), (b'\xfe\xff', 'utf-16-be'), (b'\xef\xbb\xbf', 'utf-8')):
        if data.startswith(bom):
            return data[len(bom):].decode(encoding), encoding, bom
    return data.decode('utf-8'), 'utf-8', b''


def require_steam_closed():
    if os.name != 'nt':
        raise ValueError('Live edits require Windows Steam process verification')
    result = subprocess.run(['tasklist', '/FI', 'IMAGENAME eq steam.exe', '/FO', 'CSV', '/NH'],
                            capture_output=True, text=True, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    for row in csv.reader(io.StringIO(result.stdout)):
        if row and row[0].strip().casefold() == 'steam.exe':
            raise ValueError('Steam.exe is running; close Steam before editing its configuration')


def edit(config, backup, line, key='LaunchOptions'):
    require_steam_closed()
    if not config.is_absolute() or not backup.is_absolute():
        raise ValueError('Config and backup paths must be absolute')
    if config.is_symlink() or not config.is_file() or config.name.casefold() != 'localconfig.vdf':
        raise ValueError('Config must be a regular localconfig.vdf file')
    if config.resolve() == backup.resolve():
        raise ValueError('Backup must differ from config')
    original = config.read_bytes()
    text, encoding, bom = decode(original)
    candidate = bom + patched(text, line, key).encode(encoding)
    # The backup is exclusive-created, never overwritten, and precedes any live edit.
    with backup.open('xb') as handle:
        handle.write(original)
        handle.flush()
        os.fsync(handle.fileno())
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=config.parent, prefix='.ultima5-launch-', delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(candidate)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temporary, config.stat().st_mode)
        require_steam_closed()
        if config.read_bytes() != original:
            raise ValueError('Configuration changed during edit; backup retained, no replacement performed')
        os.replace(temporary, config)
        temporary = None
        actual = config.read_bytes()
        if actual != candidate or launch_line(decode(actual)[0], key) != line:
            raise ValueError('Post-write verification failed; original bytes remain in the backup')
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def self_test():
    sample = ('"UserLocalConfigStore" { "Software" { "valve" { "Steam" { "apps" {\r\n'
              '"111" { "LaunchOptions" "sibling { value }" }\r\n'
              '"3067520" { "nested" { "x" "escaped \\\" } brace" } // } ignored\r\n'
              '\t}\r\n"222" { "LaunchOptions" "keep" } } } } } }')
    line = '"C:\\Program Files\\engine.exe" %command%'
    added = patched(sample, line)
    assert launch_line(added) == line
    assert added.replace('\t\t"LaunchOptions"\t\t"' + line.replace('\\', '\\\\').replace('"', '\\"') + '"\r\n', '') == sample
    changed = patched(added, 'second "quoted" \\ value')
    assert launch_line(changed) == 'second "quoted" \\ value'
    assert '"sibling { value }"' in changed and '"LaunchOptions" "keep"' in changed
    assert launch_line(patched(changed, '')) == ''
    controller = changed[:-1] + ('"apps" { "3067520" { "UseSteamControllerConfig" "2" } '
                                '"111" { "UseSteamControllerConfig" "2" } } }')
    controller_changed = patched(controller, '0', 'UseSteamControllerConfig')
    assert controller_changed == controller.replace('"3067520" { "UseSteamControllerConfig" "2"',
                                                    '"3067520" { "UseSteamControllerConfig" "0"')
    assert launch_line(controller_changed) == launch_line(changed)
    assert launch_line(controller_changed, 'UseSteamControllerConfig') == '0'
    inserted = patched(controller.replace('"UseSteamControllerConfig" "2"', '', 1),
                       '0', 'UseSteamControllerConfig')
    assert launch_line(inserted, 'UseSteamControllerConfig') == '0'
    assert launch_line(inserted) == launch_line(changed)
    for encoding, bom in [('utf-8', b''), ('utf-8', b'\xef\xbb\xbf'), ('utf-16-le', b'\xff\xfe'), ('utf-16-be', b'\xfe\xff')]:
        raw = bom + sample.encode(encoding)
        decoded, detected, marker = decode(raw)
        assert marker + decoded.encode(detected) == raw
    for malformed in [sample + '}', sample.replace('"3067520"', '"000"'), sample.replace('"3067520"', '"3067520" {} "3067520"')]:
        try:
            patched(malformed, line)
        except ValueError:
            pass
        else:
            raise AssertionError('Malformed/ambiguous VDF accepted')
    print('PASS targeted VDF replacement, insertion, escaping, siblings, BOM/newlines, malformed input')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config', type=Path)
    parser.add_argument('--line')
    parser.add_argument('--key', choices=KEYS, default='LaunchOptions')
    parser.add_argument('--backup', type=Path)
    parser.add_argument('--read', action='store_true')
    parser.add_argument('--self-test', action='store_true')
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    if args.config is None or not args.config.is_absolute():
        parser.error('--config must be absolute')
    if args.read:
        if args.line is not None or args.backup is not None:
            parser.error('--read cannot be combined with --line or --backup')
        print(launch_line(decode(args.config.read_bytes())[0], args.key) or '')
        return
    if args.line is None or args.backup is None:
        parser.error('Editing requires --line and --backup')
    edit(args.config, args.backup, args.line, args.key)
    print('Updated and verified Ultima V ' + args.key + '; original bytes backed up.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        raise SystemExit(str(error)) from None
