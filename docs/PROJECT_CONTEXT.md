# Project Context

> Автоматически обновляется workflow `.github/workflows/sync-context.yml` при каждом push в `main`.

## Структура файлов
```text
.agents/project.conf
.agents/skills/auto-task/SKILL.md
.agents/skills/dispatch/SKILL.md
.agents/skills/start-ticket/SKILL.md
.agents/workflows/auto-task.md
.github/ISSUE_TEMPLATE/agent-task.md
.github/workflows/sync-context.yml
.gitignore
AGENTS.md
AI_INSTRUCTIONS.md
CLAUDE.md
Dockerfile
GEMINI.md
HANDOFF.md
LTEMPLATE_REFERENCE.md
README.md
SPEC.md
android/.gitignore
android/app/.gitignore
android/app/build.gradle
android/app/capacitor.build.gradle
android/app/proguard-rules.pro
android/app/src/androidTest/java/com/getcapacitor/myapp/ExampleInstrumentedTest.java
android/app/src/main/AndroidManifest.xml
android/app/src/main/java/com/andreizav/lpgfinder/MainActivity.java
android/app/src/main/res/drawable-land-hdpi/splash.png
android/app/src/main/res/drawable-land-mdpi/splash.png
android/app/src/main/res/drawable-land-xhdpi/splash.png
android/app/src/main/res/drawable-land-xxhdpi/splash.png
android/app/src/main/res/drawable-land-xxxhdpi/splash.png
android/app/src/main/res/drawable-port-hdpi/splash.png
android/app/src/main/res/drawable-port-mdpi/splash.png
android/app/src/main/res/drawable-port-xhdpi/splash.png
android/app/src/main/res/drawable-port-xxhdpi/splash.png
android/app/src/main/res/drawable-port-xxxhdpi/splash.png
android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml
android/app/src/main/res/drawable/ic_launcher_background.xml
android/app/src/main/res/drawable/splash.png
android/app/src/main/res/layout/activity_main.xml
android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml
android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml
android/app/src/main/res/mipmap-hdpi/ic_launcher.png
android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-mdpi/ic_launcher.png
android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png
android/app/src/main/res/values/ic_launcher_background.xml
android/app/src/main/res/values/strings.xml
android/app/src/main/res/values/styles.xml
android/app/src/main/res/xml/file_paths.xml
android/app/src/test/java/com/getcapacitor/myapp/ExampleUnitTest.java
android/build.gradle
android/capacitor.settings.gradle
android/gradle.properties
android/gradle/wrapper/gradle-wrapper.jar
android/gradle/wrapper/gradle-wrapper.properties
android/gradlew
android/gradlew.bat
android/settings.gradle
android/variables.gradle
angular.json
backend/__pycache__/database.cpython-312.pyc
backend/__pycache__/main.cpython-312.pyc
backend/__pycache__/models.cpython-312.pyc
backend/__pycache__/routers.cpython-312.pyc
backend/__pycache__/schemas.cpython-312.pyc
backend/database.py
backend/main.py
backend/models.py
backend/requirements.txt
backend/routers.py
backend/schemas.py
backend/seed.py
backend/stations.json
capacitor.config.json
docs/PROJECT_CONTEXT.md
docs/PROJECT_INIT_TEMPLATE.md
docs/TASKS_HISTORY.md
index.html
index.tsx
metadata.json
package-lock.json
package.json
scripts/drive-relay.sh
src/app.component.ts
src/app.routes.ts
src/components/station-detail/station-detail.component.ts
src/components/station-form/station-form.component.ts
src/components/station-list/station-list.component.ts
src/components/station-map/station-map.component.ts
src/environments/environment.prod.ts
src/environments/environment.ts
src/manifest.json
src/services/station.service.ts
src/types.ts
tsconfig.json
```

## Последние 15 коммитов
- `99741b7` 2026-12-16 — chore(init): bootstrap Servel Standard constitution, queue bridge and context sync (Andrey Zavoznenko)
- `9bca2bb` 2026-10-03 — change (Andrey Zavoznenko)
- `b3331f3` 2026-10-03 — Add Dockerfile and configure full-stack deployment (Andrey Zavoznenko)
- `cc2c555` 2026-09-19 — fix: track environment.ts with correct backend api port 8001 (Andrey Zavoznenko)
- `ac7bbaf` 2026-09-19 — connect to db (Andrey Zavoznenko)
- `0db84fe` 2026-01-25 — feat: Implement LPG station data management using Firestore with CRUD operations, filtering, and a dedicated detail view. (andrei)
- `730e555` 2026-01-24 — feat: Implement Telegram bot for updating station data and update `.gitignore` to reflect new environment file path. (andrei)
- `84ea776` 2026-01-24 — Merge branch 'main' of https://github.com/andreizav/Israel-LPG-Finder into main (andrei)
- `d370d78` 2026-01-24 — feat: Implement Telegram bot for updating station data in Firestore and add environment variable exclusions to gitignore. (andrei)
- `43ba541` 2026-01-24 — feat: Implement a Telegram bot for updating Firestore station data from JSON messages, add environment configuration, and update gitignore rules. (andrei)
- `2b7ca12` 2026-01-24 — Delete src/environments/environment.ts (Andrey)
- `eebb1ee` 2026-01-24 — feat: add Telegram bot for updating LPG station data from JSON input with admin access control. (andrei)
- `19b95bb` 2026-01-24 — feat: add Telegram bot for updating station data via JSON messages with access control and reporting. (andrei)
- `2068fc2` 2026-01-24 — chore: Initialize project dependencies and TypeScript configuration. (andrei)
- `826592e` 2026-01-24 — feat: Implement `StationService` for managing LPG station data with Firestore integration, reactive state, filtering, and sorting. (andrei)

## Актуальный `HANDOFF.md`
# Israel-LPG-Finder — Session Handoff State
Compact disk sync between **Antigravity IDE** and **Claude Code**. Keep under 40 lines.

## Completed (`main`)
- Bootstrapped Servel Standard constitution, queue bridge, and context sync (GitHub: `andreizav/Israel-LPG-Finder`, Google Drive: `projects/israel-lpg-finder` / `1ydMuG36cK-fkeM_m05ohqyMn_fdWL_pL`).

## Verification
- Bridges checked (`gh auth status`, Google Drive folder `projects/israel-lpg-finder` + `NEXT_TASK.md` verified), Zero-Seed `.gitignore` active.

## Next Atomic Step
- Run `next`, `/run-task`, or `/auto-task` to execute `T-001` or the first `ready` GitHub Issue.
