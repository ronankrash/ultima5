# Ultima V Ally engine fork

The user authorized forking synthwave-pixel/ultima5 and isolated experimentation. Public fork: https://github.com/ronankrash/ultima5. Local repository is independent of the preserved private companion project codex-ultima5. Upstream baseline: 2a099a139f6f807ca050e9b49b4591c6e2ea0e6a. Work stays on feature/ally-playtest; upstream main/history/credits retained. No live Steam deployment or game release.

## User preferences

Start a fresh adventure; DOS save import is not needed. No phone-style on-screen D-pad or face buttons in the Ally setup. Ally mode now suppresses the whole virtual pad (including pause/fullscreen touch buttons), even after tapping or if a prior profile saved it visible. Physical gamepad code is unchanged; ordinary web/mobile controls remain available. Physical controller input stays enabled. The old companion dual-menu approach is preserved for reference, not the active direction.

## Launch

```powershell
pwsh -NoProfile -File scripts/ally-launch.ps1 -Fullscreen
```

The prepared checkout has local web/desktop dependencies, an Electron runtime, a built desktop/app, and copied owned data in ignored gamedata/ultima5. No system-wide tools or Steam launcher changes are required. The launcher uses .local/ally-profile for saves/settings and a nested Chromium session directory. Close the prior test app before relaunching. Choose Create New Character on the title screen. A confirms/opens contextual actions, B backs out, D-pad/stick navigates. Upstream input settings retain controller mode by default. Menu/Start pauses; F11 toggles fullscreen. Graphics/interface can be changed in Settings.

The launcher is development-checkout only. Packaging the isolated helper is a separate task. No installed-game replacement is implied. It disables Steam scanning/integration/config/cloud/art mutations, updates/news and external links for this playtest, and reads only the configured copied-data folder. It does not create an OS filesystem sandbox.

## Build and checks

Upstream commands are in docs/developer-notes.md and desktop/README.md. The local npm tool is ignored .local/tools/package/bin/npm-cli.js because the existing runtime supplied Node without npm. Dependencies were installed from lockfiles with lifecycle scripts disabled; the Electron vendor runtime was then fetched locally through its package installer. Existing Node24.22.3 successfully builds/runs this checkout; upstream documents Node26.

- Web TypeScript/Vite production build and desktop bundle passed.
- 107 focused tests passed across 11 files for controller/input/save/context menus, touch suppression and isolated mode. Run serially with 30-second limits on this workstation; the full upstream suite has not been run.
- Isolated-mode tests execute the real main entry against mocked native capabilities and invoke mutation/update/news handlers/startup timers. Candidate checks additionally validate Node/PowerShell syntax and profile/environment/path policy.
- Native Electron launch loaded copied assets and reached title/Manage Saves through on-screen controls. Keyboard injection through automation was inconsistent; do not infer physical-controller acceptance from it. User has not yet begun this engine's adventure.
- Smoke capture .local/smoke-no-overlay.png verifies native startup with no virtual controls. It is not campaign or gameplay acceptance. Native UI helper snapshots appeared clipped at Windows scaling; explicit CSS viewport-bounded canvas height was added, but full title/handheld acceptance must be assessed with the actual screen/capture.
- Original Steam game: 152-file pre/post hash inventory, zero changed files. Owned assets, saves, profiles, dependencies, builds and evidence are ignored and are not uploaded.

## Remaining checks

Fresh character creation; physical A/context/B flows; party selection, text/spell entry, combat, vehicles; save/reload; handheld readability and battery behavior. Known upstream vehicle issue reports should be tested. Keep source changes on the feature branch until any separately authorized actual-game application is verified. Do not publish a release for this experiment.
