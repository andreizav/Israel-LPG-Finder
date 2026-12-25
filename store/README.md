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
| Content rating | Category "All other app types"; "Online content" is "Yes" (prices and stations are downloaded), the other 12 answers are "No". Rated for everyone / 3+ |
| Target audience | 18 and over |
| Data safety | Approximate location: collected and shared (OpenStreetMap), optional, app functionality, encrypted; nothing else, no accounts |
| Government app | No |
| Financial features, health | None |
| Advertising ID | Not used |
| AI label | Icon and banner: yes (drawn by an AI tool); screenshots: no (taken from the real app) |
| Contact | The email of the developer account |
| Link for messages | `https://andreizav.github.io/lpg/` opens the installed app; without the app it is a page with an install button |

**Why approximate location is declared:** after a tap on "My location" the map asks OpenStreetMap for the area around the person, and
Google counts anything that leaves the device, also to a third party. Everything else stays on the phone. Changing any of this
means changing `PRIVACY.md` and the data safety form in the same release.

**Link for messages:** the page and `.well-known/assetlinks.json` are in the public repository `andreizav.github.io`. The file lists the
Google Play signing key and the upload key; if either changes, change the file too, or the link opens the browser instead of the app.

**Next version:** raise `versionCode` and `versionName` in `android/app/build.gradle`, run the script, upload the new `.aab`.
The version already in Play is 1 (January 2026), so the next free one is 2. The default language is Hebrew.
Retake the screenshots when the interface changes: 1080×1920 (10-inch tablet: 2560×1440), because the long side may be at most twice the short one.
