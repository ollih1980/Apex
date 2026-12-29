# Apex

Flight path, arrow speed and anchor-point offset (string walking) for barebow archery. Runs entirely in the browser, with no server and no account. Installable as a PWA and works offline.

Live: https://ollih1980.github.io/Apex/

## Install on your phone
- **iPhone / iPad:** open the page in **Safari**, then Share → **Add to Home Screen**.
- **Android / desktop Chrome:** open the page, then use the browser's **Install** option.

Setups are stored locally on the device. The installed app and the browser keep separate storage, so use **My setups → Export / Import** to move setups between them.

## Updating
After changing any file, increase the version in `sw.js` (`const CACHE = 'apex-v2'` → `apex-v3`, …). Otherwise devices keep showing the old version. An installed app may need to be opened twice to pick up an update.

## Copyright
© 2026 Oliver Hoffmann. All rights reserved.
