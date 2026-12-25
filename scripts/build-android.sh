#!/usr/bin/env bash
# Builds the signed bundle for Google Play. The key and the result stay outside of the repository.
set -euo pipefail
cd "$(dirname "$0")/.."

out="${LPG_PLAY_DIR:-$HOME/Documents/lpg-finder-play}"
export LPG_SIGNING_PROPERTIES="${LPG_SIGNING_PROPERTIES:-$out/key/signing.properties}"
export JAVA_HOME="${LPG_JAVA_HOME:-/opt/homebrew/opt/openjdk@21}"
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
[ -f "$LPG_SIGNING_PROPERTIES" ] || { echo "No upload key: $LPG_SIGNING_PROPERTIES" >&2; exit 1; }

npm test
npm run build:store
npx cap sync android
(cd android && ./gradlew --quiet :app:lintRelease :app:bundleRelease :app:assembleRelease)

version=$(sed -n 's/.*versionName "\(.*\)".*/\1/p' android/app/build.gradle)
cp android/app/build/outputs/bundle/release/app-release.aab "$out/israel-lpg-finder-$version.aab"
"$JAVA_HOME/bin/jarsigner" -verify "$out/israel-lpg-finder-$version.aab" | grep -q '^jar verified' || { echo "The bundle is not signed" >&2; exit 1; }
echo "Ready: $out/israel-lpg-finder-$version.aab"
