# Aapna Map — Search

A 1:1 pixel-faithful rebuild of the **"Search - Apple Maps"** page (`maps.apple.com/search`), branded as **Aapna Map**.

Built directly from the page's own HTML and CSS capture (`src/layout.html`, `src/styles.css`, `src/sections/01-footer.html`, `src/drawings/`). The stylesheet is used verbatim as one global stylesheet; only the font/image URLs were pointed to local copies so everything loads offline. Brand text (`Apple Maps`) was renamed to `Aapna Map`.

## Test on your phone

### Option 1 — Live link (works anywhere, easiest)
Open **https://notankit404-dev.github.io/aapna-map/** in Chrome / Safari on your phone.

Then install it like a normal app:
- **Android (Chrome):** menu ⋮ → **Install app** / **Add to Home screen**
- **iPhone (Safari):** Share → **Add to Home Screen**

It runs full-screen (standalone) with its own icon and works offline after the first load via `sw.js`.

### Option 2 — Local server on the same Wi‑Fi
From this folder:
```sh
python3 -m http.server 8080 --bind 0.0.0.0
```
Open `http://10.63.4.75:8080/` on your phone (replace the IP with this device's current Wi‑Fi IP).

## What's inside
- `index.html` — full page frame with section inlined and both SVG drawings inlined
- `styles.css` — original stylesheet, unmodified rules, local `url()`s
- `fonts/` — SF Pro, SF Pro Italic, SF Pro Symbols APL (Regular + Semibold)
- `pictures/` — map still (`picture-01.webp`), favicon, map-type thumbnails, Look Around assets
- `symbols/` — SF symbol mask SVGs and Aapna Map wordmarks (light/dark)
- `manifest.webmanifest`, `sw.js` — PWA install + offline shell
- `src/`, `build.js`, `clone.zip` — original Sitepeel capture and reproducible build script

## About an APK
An `.apk` requires the Android SDK + Gradle + signing keys, which aren't available in the build environment used here. The PWA above is the installable phone-app equivalent — it gives an app icon, full-screen standalone window, and offline launch without an APK.

If you later want a real `.apk`, install Android Studio (or Android SDK command-line tools) and run:
```sh
npm init -y
npm i -D @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Aapna Map" dev.notankit.aapnamap --web-dir .
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```
The signed debug APK appears at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Notes
- The 7 "Find Nearby" category icons keep their original `cdn.apple-mapkit.com` URLs; Apple's CDN can return HTTP 403 when requested from outside Apple's origin. The category labels and layout are unaffected.
- All other images, fonts and symbols are bundled locally and load offline.
- Light and dark color schemes follow `prefers-color-scheme`, as in the source CSS.
