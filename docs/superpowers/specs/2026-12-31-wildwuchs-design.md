# Wildwuchs – Entwurf

**Absicht:** Ein eigenes kleines Handyspiel als installierbare Web-App. Die Grundidee „Fläche umrunden und einnehmen“ ist aus dem Genre bekannt. Name, Figuren, Optik, Karten, Klänge und die Zusatzregeln sind eigenständig.

**Ziele:** in Sekunden spielbar, einhändig bedienbar, offline, ohne Werbung und ohne Konto, eine Runde dauert zwei Minuten.
**Nicht dabei:** Live-Mehrspieler, Server, Käufe, Tracking.
**Darf nicht passieren:** Monatslauf wird gestört; das Spiel ruckelt auf einem normalen Handy.

## Ansätze
- **Eigener Ordner, Canvas 2D, ohne Bibliothek (gewählt):** kein Build-Schritt, passt zum Repo, läuft auf GitHub Pages.
- Spiele-Engine (Phaser o. ä.): mehr Komfort, aber großer Download und Build-Schritt.
- In Monatslauf eingebaut: gemeinsame Bestenliste, aber zwei sehr verschiedene Apps in einem Gerüst.

## Regeln
- Ein Glühwürmchen fliegt über eine Insel und zieht einen Lichtfaden. Zurück im eigenen Grün wächst alles Umrundete zu.
- Kreuzt jemand einen fremden Faden, erlischt dessen Besitzer und sein ganzes Grün geht an den anderen. Der eigene Faden ist harmlos.
- Nach 2,5 Sekunden fängt der Erloschene auf freiem Land mit einem kleinen Fleck neu an, nie in fremdem Grün. Ist kein Land mehr frei, ist er endgültig raus. Bist du raus oder sind es alle anderen, endet die Runde. Auf der Freien Insel lässt sich das ausschalten: Dann ist er raus, und die Runde endet, wenn du erlischst oder alle anderen erloschen sind.
- 1 Feld = 1 Punkt. Nach rund 20 Sekunden blüht ein Feld und zählt doppelt.
- Auf der Insel gibt es keine Hindernisse, nur das Ufer.
- Die Runde endet nach 120 Sekunden bei Sonnenaufgang.

## Funktionen in Version 1
1. **Drei Spielarten:** Insel der Woche (für alle gleich, wechselt montags), Freie Insel (zufällig, drei Stufen), Stille Nacht (ohne Gegner und Uhr, lange Fäden verblassen).
2. **Fünf Gegner mit eigenem Verhalten:** Schnecke (vorsichtig), Motte (fahrig, liebt Fundstücke), Hirschkäfer (jagt), Grille (weite Runden), Spinne (lauert am eigenen Revier). Jeder hat eine eigene Pflanzenart, damit man sie auch ohne Farbe unterscheidet.
3. **Fundstücke:** Tau (schneller), Spore (Grün wächst sofort um dich), Nebel (Faden unverwundbar).
4. **Inselformen:** rund, Sichel, Kleeblatt, Zwilling, dazu ein erzeugter Name. Einstellung „Runde Insel“: genauer Kreis mit Uferwind, am Rand gleitend bis zum 2,6-fachen Tempo, Fäden höchstens 260 Felder lang, eigene Rekorde. Die Insel der Woche bleibt für alle gleich.
   **Tempo:** Gemütlich, Schnell (Standard) oder Rasant, gilt für alle Figuren und Spielarten, mit eigenen Rekorden.
5. **Herbarium:** 12 Pflanzen als Ziele. Gefundene lassen sich als eigene Blüte wählen.
6. **Herausforderung per Link:** gleiche Insel, gleiche Stufe, Punktzahl zum Schlagen. Kein Server nötig.
7. **Rekorde** je Woche und Stufe, nur auf dem Gerät.
8. **Bedienung:** Wischen, Zeigen, Maus, Tastatur. Warnung, wenn jemand dem Faden nahe kommt. Pause beim Wegwechseln.
9. **Klang** im Browser erzeugt, Vibration (nicht auf dem iPhone), weniger Bewegung nach Systemeinstellung.
10. **PWA:** installierbar, offline, eigener Cache.

## Aufbau (`wildwuchs/`)
`js/core.js` Regeln ohne Browser, mit Tests · `js/bots.js` Gegner · `js/render.js` Zeichnen · `js/creatures.js` Figuren · `js/plants.js` Pflanzen und Ziele · `js/sound.js` Klang · `js/storage.js` Speicher · `js/game.js` Ablauf und Oberfläche.

Der Service Worker von Monatslauf löscht bisher alle fremden Caches derselben Adresse. Er wird auf eigene Caches beschränkt.

## Später möglich
Gemeinsame Bestenliste über Supabase, Geist der eigenen Bestrunde, Wetter, Live-Duell.
