# Apex

Flugkurve, Pfeilgeschwindigkeit und Abgriff (Stringwalking) für den Blankbogen. Läuft komplett im Browser, ohne Server und ohne Konto. Als PWA installierbar und offlinefähig.

## Installieren auf dem iPhone
1. Die GitHub-Pages-Adresse in **Safari** öffnen.
2. Teilen → **Zum Home-Bildschirm**.

Setups werden lokal im Gerät gespeichert. Die installierte App und Safari haben getrennte Speicher, Setups müssen also in der App neu angelegt werden.

## Aktualisieren
Nach Änderungen an Dateien in `sw.js` die Zeile `const CACHE = 'apex-v1'` hochzählen (`apex-v2`, …), sonst zeigen Geräte weiter die alte Fassung.
