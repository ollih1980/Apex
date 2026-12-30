# BareboWorks

Barebow toolbox: flight path, string walk, spine, FOC and tiller calculators, plus logs for tuning, scoring, arrow weight & speed, and draw weight & arrow length. Runs entirely in the browser, with no server and no account. Installable as a PWA and works offline.

## Tools
- **Flight path, string walk, spine, FOC, tiller:** calculators.
- **My equipment:** bow and arrow configs, with a ☆/★ default that loads at start.
- **Tuning log:** record tuning sessions.
- **Arrow weight & speed:** arrow weight and speed.
- **Draw weight & arrow length:** draw weight and arrow length by riser.
- **Scoring:** training log with ends of 3 or 6 arrows, target clicks or ring buttons, MPI, group size and trend charts.
- **Backup:** export configs, full backup (configs, defaults, tuning, scores) and import / restore.

Live: https://ollih1980.github.io/BareboWorks/

## Install on your phone
- **iPhone / iPad:** open the page in **Safari**, then Share → **Add to Home Screen**.
- **Android / desktop Chrome:** open the page, then use the browser's **Install** option.

Setups are stored locally on the device. The installed app and the browser keep separate storage, so use **My setups → Export / Import** to move setups between them.

## Updating
After changing any file, increase the version in `sw.js` (`const CACHE = 'apex-v2'` → `apex-v3`, …). Otherwise devices keep showing the old version. An installed app may need to be opened twice to pick up an update.

## Copyright
© 2026 Oliver Hoffmann. All rights reserved.
