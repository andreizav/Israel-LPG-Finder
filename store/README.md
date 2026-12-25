# Google Play listing

Everything that Play Console asks for. Texts and screenshots are in the language folders, the icon and the banner in `graphics/`.
The bundle is built by `scripts/build-android.sh`; the upload key is outside of the repository.

| Question | Answer |
| :--- | :--- |
| Package | `com.andreizav.lpgfinder` (can never change) |
| App or game, price | App, free |
| Category | Maps & Navigation |
| Privacy policy | `https://github.com/andreizav/Israel-LPG-Finder/blob/main/PRIVACY.md` |
| Ads | No |
| App access | All functions are available without special access |
| Content rating | Category "All other app types"; every answer is "No" |
| Target audience | 18 and over |
| Data safety | The developer collects no data and shares no data; there are no accounts |
| Government app | No |
| Financial features, health | None |
| Advertising ID | Not used |
| Contact | The email of the developer account |

**Why "no data collected":** location stays in memory on the phone, entries stay in the app's storage, there is no server and no
analytics. Map tiles and price pages are requested from their sites directly; `PRIVACY.md` names them. Changing any of this
means changing the policy and the data safety form in the same release.

**Next version:** raise `versionCode` and `versionName` in `android/app/build.gradle`, run the script, upload the new `.aab`.
Retake the screenshots when the interface changes: 1080×1920, because the long side may be at most twice the short one.
