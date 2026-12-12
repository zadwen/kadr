# KADR

KADR is an iPhone-first streaming app for films, classic Japanese animation and episodic series. The same interface runs on Android and the web. It includes bilingual browsing and search, title details and credits, a local library, per-episode watch progress, and an inline and fullscreen video player. Arabic and English subtitle tracks are included for Tears of Steel, Sintel and Sprite Fright.

The catalog includes open-licensed and archival titles. [Content credits and license terms](CONTENT.md) identify the source and restrictions for each title. A third-party host supplies some streams, so those titles need an internet connection. The library, viewing history and app language live on the device and do not require an account.

## Run locally

On Linux or macOS, run `./open-kadr.sh` from the project directory to start the local app and open your browser. The address is local to the computer running KADR. Use `./open-kadr.sh --no-browser` to print the address without opening a window.

To start the app directly, install Node.js 22.12 or later and use the included lockfile.

```sh
npm ci
npm run build
npm start
```

Open [KADR on port 4173](http://localhost:4173). The Fastify server serves the production interface, byte-range media and the read-only catalog API. Set `HOST` and `PORT` to configure the listener. Run `npm run dev` for frontend development.

## Native builds

```sh
npm run native:sync
npx cap open ios
```

For iOS, open the generated Swift Package Manager project in Xcode on macOS. Select a simulator or configure your signing team for a device build. The project targets iOS and iPadOS 16 or later. The app includes its own privacy manifest for on-device preferences.

The private GitHub repository includes a manually triggered **Build unsigned iOS IPA** workflow. It compiles for physical iOS devices and uploads `KADR-unsigned.ipa` as an Actions artifact. Device installation requires Apple signing and provisioning for the device or TestFlight distribution.

For Android, run `npx cap open android` after synchronization. Use JDK 21 and Android SDK 36 to assemble the debug APK with `cd android && ./gradlew :app:assembleDebug`. The app targets Android 7.0 or later with a current Android System WebView. Native builds bundle the catalog, artwork, local media and caption assets. Both platforms use HTTPS for remote streams.

## Catalog and playback

Edit [public/data/catalog.json](public/data/catalog.json) to update titles, featured selections or collections. Each title has a stable ID and at least one episode with an HTTPS stream or bundled media path. Preserve title and episode IDs so existing playback progress still maps to the correct item. Use compatible H.264/AAC MP4 sources and enable byte ranges for efficient seeking. Place UTF-8 WebVTT subtitle files under `public/captions/` and reference them with `src`, `lang` and `label`. Rebuild and sync to distribute catalog updates in the native apps.

The server exposes `GET /health`, `GET /api/catalog` and `GET /api/titles/:id`. The server loads the catalog at startup. There are no write or media proxy endpoints.

## Tests

```sh
npm test
npx playwright install chromium webkit
npm run test:e2e
npm audit
```

The browser tests use desktop Chromium, iPhone-size WebKit and Android-size Chromium. They check browsing, saved titles, Arabic search and layout, subtitle selection, episode navigation, and H.264 playback with seeking and resume. On Linux, install the Playwright browser dependencies and a GStreamer H.264 decoder such as `gstreamer1.0-libav` for WebKit video tests.
