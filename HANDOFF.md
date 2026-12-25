# Israel-LPG-Finder — Session Handoff State
Compact disk sync between **Antigravity IDE** and **Claude Code**. Keep under 40 lines.

## Completed (`main`)
- Bootstrapped Servel Standard constitution, queue bridge, and context sync (GitHub: `andreizav/Israel-LPG-Finder`, Google Drive: `projects/israel-lpg-finder` / `1ydMuG36cK-fkeM_m05ohqyMn_fdWL_pL`).
- Runs on Servel (NUC): the backend reads `DATABASE_URL` and `SERVEL_DB_SCHEMA` (schema `israel_lpg_finder`), creates its table on start and opens with an empty list. `backend/seed.py` is manual, never drops anything and loads the 63 stations of `backend/stations.json`. Unknown `/api/*` paths answer 404.

## Verification
- Docker image against a throwaway PostgreSQL with a role limited to one schema: start, create, delete, 404, seed twice.
- Bridges checked (`gh auth status`, Google Drive folder `projects/israel-lpg-finder` + `inbox/` verified), Zero-Seed `.gitignore` active.

## Next Atomic Step
- Run `next`, `/run-task`, or `/auto-task` to execute `T-001` or the first `ready` GitHub Issue.
