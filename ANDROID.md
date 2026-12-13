# Android app

The game stays plain HTML in the repo root (it still runs from any static host). `android/` is a
[Capacitor](https://capacitorjs.com) project that packages those files into a native app.

- No ads, analytics or network access: the app has no INTERNET permission. Vibration is its only permission.
- Plugins: `@capacitor/app` (back button, pause on leaving), `@capacitor/filesystem` + `@capacitor/share`
  (exporting a level opens the Android share sheet).
- The Nunito font is bundled in `fonts/` (SIL Open Font License, see `fonts/OFL.txt`).

## Build

Needs Node, the Android SDK and **JDK 21**. On this Mac:

```bash
export JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home
```

After changing any web file, copy it into the Android project:

```bash
npm run sync
```

Then build from Android Studio (`npm run open`) or the command line:

```bash
cd android && ./gradlew assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
```

## Release to Google Play

1. Bump `versionCode` (must go up every upload) and `versionName` in `android/app/build.gradle`.
2. In Android Studio: **Build > Generate Signed App Bundle**, then create an upload key the first time.
   Keep the keystore and its passwords out of git and backed up. Play App Signing holds the real signing key.
3. Upload `android/app/release/app-release.aab` in Play Console.

The app id `com.st.domination` is permanent once the first build is uploaded.

### From GitHub Actions
**Actions > Deploy AAB to Internal Testing > Run workflow** bumps `versionCode`, builds, signs and uploads
to the internal testing track. `versionName` is still bumped by hand. It needs these repository secrets:
`RELEASE_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`, `PLAY_SERVICE_ACCOUNT_JSON`.

## Icons

`scripts/make-android-icons.py` regenerates the launcher icons from `icon-512.png` (needs Pillow).

## Store listing

`store/listing/` holds everything for the Play Console listing: the text in `listing.md`, the icon,
the feature graphic and 7 phone screenshots. The images come from real gameplay:

```bash
node store/capture.mjs     # plays levels in headless Chrome, saves store/raw/*.png
node store/compose.mjs     # frames them with captions into store/listing/
```

The privacy policy and terms live on the studio site: https://slumberingthread.com/domination/privacy/ and /domination/tos/ (source in the STWebsite repo).
