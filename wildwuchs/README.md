# Wildwuchs

Ein kleines Handyspiel als installierbare Web-App. Du steuerst nachts ein Glühwürmchen über eine Insel. Was du mit deinem Lichtfaden umrundest, wächst zu. Bei Sonnenaufgang gewinnt, wer die meisten Punkte hat.

Regeln, Funktionen und Entscheidungen stehen im [Entwurf](../docs/superpowers/specs/2026-12-31-wildwuchs-design.md).

- **Spielen:** Webserver im Hauptordner starten (`python -m http.server 8080`) und `http://localhost:8080/wildwuchs/` öffnen. Auf GitHub Pages liegt das Spiel unter `…/monatslauf/wildwuchs/`.
- **Tests:** `npm test` in diesem Ordner (Node 22, keine Pakete nötig).
- **Icons neu erzeugen:** `node tools/make-icons.mjs` (braucht Playwright).
- **Updates:** bei jeder Änderung `VERSION` in `sw.js` erhöhen, sonst bleibt auf den Handys die alte Fassung. Neue Dateien dort auch in `SHELL` eintragen.
- **Schriften:** Almendra und Alegreya Sans, beide unter der SIL Open Font License (`fonts/OFL-*.txt`).

Spielstand und Rekorde liegen nur im Browser des Geräts. Es gibt keinen Server und kein Konto.
