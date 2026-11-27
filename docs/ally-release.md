# v1.2.1 — Ultima V Ally

First Ally release of the fork of synthwave-pixel/ultima5. The user accepted the controller experience, display fit and music in the isolated build and authorized live Steam application.

This patch completes the first release's packaging and CI compatibility: packaged builds include the Ally helpers, headless tests supply browser location, diagnostics use the shared game brand, and the viewport test helper has explicit types. Gameplay and controller behavior match the accepted v1.2.0 build.

- Controller-first contextual interaction using the engine's existing physical gamepad controls.
- Phone touch controls stay hidden in Ally mode.
- Native window geometry fits the Ally at high Windows scaling without changing display settings.
- Music starts automatically without requiring a mouse or touchscreen gesture.
- Standalone local runtime with separate engine saves, disabled automatic updates and cloud mutations, and reversible Steam launch routing.

The tested source is recorded by the annotated release tag. Local deployment records retain the exact feature commit, payload SHA256, installed verification and rollback backup. Verification includes 150 targeted tests, TypeScript/Vite production build, native display/audio checks, and the user's handheld playtest. Full campaign coverage is still ongoing.

This GitHub Release contains authored source only. Owned Ultima V data, saves, the local Electron runtime and deployment evidence are not uploaded. It is not a general-purpose installer. Build preparation is documented in scripts/prepare-live.py; this workstation's installed runtime is independent of the development checkout.

To return to the original DOS game, clear Ultima V's Steam Launch Options and restore its previous per-game Controller override to Enable Steam Input (the previous UseSteamControllerConfig value was 2; Ally uses 0 for native input). Original game files and DOS saves are preserved. Keep the Ally profile backed up separately before changing the installed runtime; Steam Cloud synchronization is disabled for these engine saves. Closed-Steam configuration backups and the original DOS game/profile copies are retained locally for recovery.
