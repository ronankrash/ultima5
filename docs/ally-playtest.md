# Ultima V Ally engine fork

Public fork: https://github.com/ronankrash/ultima5, independent of the preserved companion project codex-ultima5. Upstream baseline: 2a099a139f6f807ca050e9b49b4591c6e2ea0e6a. The user accepted the isolated Ally experience and authorized its first live release. Upstream history/credits remain intact. Further development uses feature branches and separate deployment approval.

## Live v1.2.0

The first release was completed with v1.2.1 packaging/CI cleanup. The live location and Steam routing below are unchanged. Source f8059ebcb44663014bcd9d4fd34dd71781df2008, payload982files SHA256 69d30d884b20535b5e558439e4d705a7205101c5a9905ae8f503c887f745ebab. Full Linux CI passed formatting, lint, tests without owned data, and build (run46075711278). Local focused packaging/brand/headless/isolation checks passed. A broad Windows nodata run exposed upstream path-separator assumptions; Linux CI is the cross-platform workflow evidence. No new gameplay or controller changes were introduced.

The entire previous live v1.2.0 runtime is retained in .local/deployment-v1.2.1/previous-live-v1.2.0. All75 files of the closed profile were verified byte for byte before swapping the staged runtime into the stable location. Original DOS/config rollback remains .local/deployment-v1.2.0. The sections below preserve the first-deployment provenance.

The standalone runtime is installed at %LOCALAPPDATA%/Ultima5Ally. Steam app3067520 launches its runtime/electron.exe with desktop, --ally-playtest --ally-live --fullscreen --no-update-check --no-auto-update and %command%. The historical --ally-playtest flag retains the tested profile/data/cloud isolation policy; --ally-live only changes the window label. It does not depend on this checkout. The closed playtest profile was backed up and copied into the installed .local/ally-profile, preserving progress/settings separately from DOS saves. Updates/cloud remain disabled.

Per-game Steam Input changed from force-on2 (keyboard layout) to disabled0 so physical input reaches the engine. Normal Steam launch, process tracking and exit0/removal passed; a diagnostic Steam relaunch verified fullscreen635x357 at current scaling and automatic decoded title music with audible=true/unmuted. Native title capture shows full canvas and no touch overlay. User's initial handheld playtest was accepted before deployment; extended campaign testing continues.

Runtime source146cc23a77b0d420afabb8d873c5ea09e5f57e99, immutable payload982files SHA256 d929e369352468d35c05144271eebc5061efcbd7790481f624c590b19dbdb0f8. Candidate and installed hashes match independently. Local backups/evidence: .local/deployment-v1.2.0 (deployment.json, installed-diagnostics.json, installed-title.png, closed profile, original152-file DOS game, pre-edit Steam configuration). Original DOS files/saves are unchanged. Rollback clears this game's Launch Options and restores its previous Enable Steam Input override; see docs/ally-release.md. Never restore an entire old Steam configuration over unrelated newer settings without checking differences.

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
- Smoke capture .local/smoke-no-overlay.png verifies native startup with no virtual controls. It is not campaign or gameplay acceptance.
- Original Steam game: 152-file pre/post hash inventory, zero changed files. Owned assets, saves, profiles, dependencies, builds and evidence are ignored and are not uploaded.

## Display and audio follow-up

Windows reports 1920x1080 at 120Hz with custom scaling about 303%. Electron sees a 634x357 logical display. The upstream minimum of 640x400 forced the fullscreen client to 641x400, clipping its bottom. The earlier canvas CSS change did not address that native minimum. Ally mode now clamps saved window geometry and its minimum to the selected display's available work area; ordinary desktop behavior is unchanged. Native fullscreen now measures 635x357 (fractional DPI rounding), with the full 16:10 canvas centered and no touch overlay. Display settings were not changed.

Chromium does not treat physical gamepad input as user activation for audio. Ally mode now permits local audio autoplay and unlocks its audio context after applying sound settings. Ordinary browser/mobile startup keeps its existing gesture requirement. A fresh native launch with no injected input reached title/attract mode with a running context, decoded consort/U5THEME.XMI, nonzero music gain, and Electron audible=true/unmuted. This verifies playback output; listening on the handheld remains a human check.

Verification: 150 tests across 15 files passed, including display fitting, audio startup, isolation, touch suppression, controller input, menus and saves. TypeScript/Vite production build and desktop bundle passed. Candidate Node/PowerShell syntax and isolation-policy checks passed. Evidence: .local/display-audio-regression.log, display-audio-build.log, display-audio-before.json, display-audio-no-input.json, display-audio-fixed.png and display-audio-title.png. Steam's 152-file hash inventory remains unchanged (.local/display-audio-steam-check.json). Full upstream suite was not run; a separate music suite needs optional upgrade/XMI fixtures absent from the owned copied data.

For local diagnosis only, add -Diagnostics to the launcher. It samples display/canvas/audio status for two minutes into .local/ally-profile/diagnostics.json and captures diagnostics-title.png on first audible title playback. Both stay ignored and contain no save contents. Normal launch does not collect diagnostics.

## Remaining checks

Fresh character creation; physical A/context/B flows; party selection, text/spell entry, combat, vehicles; save/reload; handheld readability and battery behavior. Known upstream vehicle issue reports should be tested. Keep source changes on the feature branch until any separately authorized actual-game application is verified. Do not publish a release for this experiment.
