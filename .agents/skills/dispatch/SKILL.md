---
name: dispatch
description: Plan and route a Israel-LPG-Finder task using GitHub (andreizav/Israel-LPG-Finder) as Source of Truth and Google Drive (projects/israel-lpg-finder) as optional lightweight NEXT_TASK relay, outputting a terse current-step Routing Card.
---

# Dispatch (Israel-LPG-Finder)

1. Read `HANDOFF.md` and check queue (`gh issue list --repo andreizav/Israel-LPG-Finder --label ready --state open`; in Drive mode also `scripts/drive-relay.sh queue`).
2. Output **only** the current step:
   - **Режим:** Последовательно (or Параллельно only if non-overlapping).
   - **Куда и какой моделью:** `Antigravity` / `Claude Code` + exact model + `Low`/`Medium`/`High`.
   - **Готовый промпт:** concise copy-paste prompt scoped to 1 module/slice.
