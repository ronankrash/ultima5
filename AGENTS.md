# Ultima V Ally engine fork

This is the user's authorized fork of synthwave-pixel/ultima5. Preserve upstream history and attribution. Local development uses feature/ally-playtest. Keep origin pointed at the user's fork and upstream read-only; never push upstream or open PRs without instruction.

Read project-state.json, docs/ally-playtest.md and the coordinator's feature-release/git-checkpoint skills in ../coordinator/.agents/skills/. The original Steam installation and saves are the preserved baseline. Owned game data belongs only in ignored gamedata/ultima5 or .local. Do not commit or upload owned game files, saves, profiles, credentials, generated evidence or dependencies. The public fork inherits upstream's existing licensed assets; our new changes must contain authored source/config/docs only.

User authorized creating the public fork and isolated build/playtesting. This does not authorize modifying Steam launch settings, artwork or cloud saves, system-wide installation, enabling auto-updates, publishing a game release, or replacing the production game. Playtesting must use a distinct local profile and copied game data.

One writer per module/checkout; concurrent workers must have disjoint ownership. Never revert others' work. Keep game changes on the feature branch until authorized live deployment and verification; then merge/tag/release under coordinator workflow. Checkpoints are not releases. Public-fork synchronization is explicitly authorized by the user's fork request: use local-only coordinator checkpoint then explicitly push the exact feature branch/tag to the configured public origin (the coordinator helper permits automatic sync only to private repos).

Checks: upstream web build and relevant tests, plus isolated-mode checks for our launcher. See docs/developer-notes.md. Retain lockfiles; use local dependencies, no global tool installation. Record unavailable/failed checks honestly and keep runtime logs in ignored .local/.
