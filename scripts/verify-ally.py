"""Candidate-tree checks for authored launch policy; gameplay tests are recorded separately."""
import json
import os
import subprocess
import tempfile
import ast
from pathlib import Path

root = Path(__file__).resolve().parents[1]
for name in ['scripts/prepare-live.py', 'scripts/steam-launch-options.py']:
    ast.parse((root / name).read_text(encoding='utf-8'), filename=name)
subprocess.run(['python', '-B', str(root / 'scripts/steam-launch-options.py'), '--self-test'], check=True)
json.loads((root / 'project-state.json').read_text())
for name in ['desktop/main.cjs', 'desktop/allyMode.cjs', 'desktop/allyWindow.cjs', 'desktop/allyDiagnostics.cjs']:
    subprocess.run(['node', '--check', str(root / name)], check=True)
with tempfile.TemporaryDirectory(prefix='ally-policy-') as scratch:
    code = r'''
const assert = require('node:assert/strict');
const path = require('node:path');
const policy = require(process.argv[1]);
const repo = process.argv[2];
assert.equal(policy.allyMode({argv:[],repoRoot:'/unused'}),null);
const mode = policy.allyMode({argv:['--ally-playtest'],repoRoot:repo});
const paths = {};
const env = {SteamAppId:'123',SteamGameId:'123',KEEP:'yes'};
policy.initializeAlly(mode,{setPath:(name,value)=>paths[name]=value},env);
assert.deepEqual(env,{KEEP:'yes'});
assert.equal(paths.userData,path.join(repo,'.local','ally-profile'));
assert.equal(paths.sessionData,path.join(paths.userData,'session'));
assert.throws(()=>policy.allyMode({argv:['--ally-playtest','--ally-profile',repo],repoRoot:repo}));
assert.throws(()=>policy.validateOutput(mode,path.join(repo,'outside.png')));
assert.equal(policy.disabledOptions().cloudDefault,false);
console.log('PASS isolated profile, environment, path refusal and disabled Cloud policy');
'''
    subprocess.run(['node', '-e', code, str(root / 'desktop/allyMode.cjs'), scratch], check=True)
command = '$errors=$null; [void][System.Management.Automation.Language.Parser]::ParseFile($env:ALLY_VERIFY_SCRIPT,[ref]$null,[ref]$errors); if($errors.Count){throw ($errors | Out-String)}'
environment = os.environ.copy()
environment['ALLY_VERIFY_SCRIPT'] = str(root / 'scripts/ally-launch.ps1')
subprocess.run(['pwsh', '-NoProfile', '-Command', command], env=environment, check=True)
print('PASS candidate source syntax and launch policy. Native/UI/physical acceptance is separate.')
