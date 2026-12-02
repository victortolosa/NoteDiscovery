# AGENTS.md

AI agent instructions for this repository live in [CLAUDE.md](CLAUDE.md)
(single source of truth — repo map, branch/deploy model, conventions, gotchas).
Read that file before making changes.

Quick facts if you read nothing else:

- Working branch is `custom`; pushing publishes a deployable GHCR image.
  Restarting the server is a separate deployment step. Commit locally; push only
  when asked. This is a personal fork: never push or contribute upstream.
- `npm test` covers editor, Live Preview, save, navigation, and theme behavior.
  Backend revision, theme, and plugin-persistence tests:
  `python -m unittest discover -s tests/backend -v` (development dependencies).
  Verify by running `python run.py` and exercising the app on
  http://localhost:8000 (Swagger at `/api`).
- Syncing upstream: take upstream unless it removes a fork feature; see
  CLAUDE.md and `documentation/CUSTOM_DEPLOYMENT.md`.
- `docs/` is the marketing website; real docs are in `documentation/`.
- `data/` is a real, gitignored notes vault — never commit or clobber it.
