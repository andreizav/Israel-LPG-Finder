# Archive

`android/` is the former Capacitor shell of the app. It is not built, not tested and not shipped: the app is a PWA now.

To bring it back: move it and `capacitor.config.json` to the repository root, install `@capacitor/android`, `@capacitor/core`
and `@capacitor/cli` (version 8), set an absolute server address in `src/environments/environment.prod.ts`, and allow the
origin `https://localhost` on the server.
