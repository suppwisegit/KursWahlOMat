# Emmy-Kurswahl-O-Mat

Ein Kurswahlhelfer für die gymnasiale Oberstufe am Emmy-Noether-Gymnasium Berlin.
Die App prüft die Kurswahl **deterministisch gegen die echte Emmy-Tabelle**
(112 konkrete Wahlzeilen, Stand der Tabelle vom 04.02.2025) und erstellt daraus
den vollständigen Übersichtsplan – **ohne KI, ohne API-Schlüssel, ohne Backend
und ohne dass Daten das Gerät verlassen**.

## Was die App kann

- **Prüfungsfächer wählen:** 2 Leistungskurse (Reihenfolge egal – die Engine
  behandelt das LK-Paar immer ungeordnet), 3. PF (schriftlich) und 4. PF
  (mündlich). Ausgegraute Fächer sind zu deiner bisherigen Wahl nicht möglich.
- **5. Prüfungskomponente:** PP oder BLL, Referenzfach nach der jeweiligen
  Tabellenspalte (getrennt für PP und BLL), Bezugsfach nach dem Merkblatt
  (mind. 2 Halbjahre, auch Prüfungsfach möglich).
- **Harte Tabellenprüfung:** Konkrete erlaubte Fachlisten je Zeile und Slot,
  „muss verschieden“-Constraints, rote Klammergruppen, Kernfach- und
  Aufgabenfeld-Regeln, max. ein Fach aus Musik/Kunst/DS/Sport unter den PF.
- **Diagnose:** Passt eine Wahl nicht, zeigt die Engine die nächstliegende
  Zeile mit der genauen Abweichung – inklusive Tausch-Hinweis für 3./4. PF.
- **PDF-Download:** Das amtliche Formular (Original-PDF der Senatsverwaltung)
  wird exakt mit der eigenen Wahl ausgefüllt – Name/Fremdsprachen bleiben
  zum Eintragen frei.
- **Übersichtsplan-Generator:** Ergänzt alle Pflichtkurse der Zeile
  (Spalten 6–13 der Emmy-Tabelle) plus bedingte Pflichten (Geschichte/PW,
  Physik/Chemie bei Biologie als einziger NW, Sport-Theorie, künstlerisches
  Fach, EK Studium und Beruf) und prüft 132–138 Jahreswochenstunden sowie
  mindestens 32 Kurse. Freiwillige Zusatzkurse sind wählbar.
- **Geführter Fragen-Flow:** Eine Frage pro Schritt mit Fortschrittsbalken.
  Unmögliche Fächer sind antippbar – die App erklärt die Blockade und bietet
  konkrete Lösungsvorschläge an.
- **Mobil & offline:** PWA (installierbar), funktioniert nach dem ersten Laden
  auch offline. Die Eingaben werden nur lokal im Browser gespeichert.

## Architektur

```
src/
  domain/
    subjects.ts     Fach-Metadaten (AF-Zugehörigkeit, Kategorien, Synonyme)
    emmyTable.ts    Die 112 Emmy-Zeilen als typisierte Daten (generiert, s. u.)
    validate.ts     Zeilen-Matching (LK-Paar ungeordnet) + globale Regeln + Diagnose
    plan.ts         Pflichtkurs-/Plan-Logik (132–138 Std., 32 Kurse, Bedingungen)
    types.ts
  components/
    SubjectGrid.tsx Fachauswahl, nach Aufgabenfeldern gruppiert
    PlanView.tsx    Übersichtsplan im Formular-Look + Semesterkarten
    export/            Gefülltes amtliches AcroForm-PDF (Originalvorlage)
  App.tsx           Schritt-für-Schritt-Auswahl (mobile-first)
scripts/
  extract-emmy-table.py  PDF -> emmyTable.ts (Provenienz der generierten Daten)
```

## Die Emmy-Tabelle pflegen

`src/domain/emmyTable.ts` wird aus der offiziellen PDF
`02b_Emmy-Tabelle_ab2023.pdf` extrahiert (Wort-Boxen + Farbinfo aus
`pdftohtml -xml`, rote Klammern = Constraints). Bei einer neuen
Tabellenversion:

```bash
python3 scripts/extract-emmy-table.py <pfad-zur-pdf>   # schreibt src/domain/emmyTable.ts
npm test                                                # prüft 112 Zeilen + alle Regeln
```

Danach die generierte Datei gegen die PDF stichprobieren. Die Tests stellen
u. a. sicher, dass jede Zeile mindestens eine gültige konkrete Belegung hat
und dass LK-Tausch die Zeile nie ändert.

## Entwicklung

```bash
npm install
npm run dev        # http://localhost:3000/KursWahlOMat/
npm test           # Engine-Tests (Vitest)
npm run typecheck
npm run build      # Typecheck + Production-Build (PWA) nach dist/
npm run deploy     # GitHub Pages (gh-pages)
```

## Datenschutz

Es werden **keine Daten an Server gesendet**. Auswahl und Plan liegen nur im
`localStorage` des jeweiligen Geräts. Siehe `PrivacyPolicy.md`.

## Technologie

React 19 + TypeScript + Vite, Tailwind CSS (lokal gebaut, kein CDN),
`vite-plugin-pwa`. Kein Backend, keine externen Laufzeit-Requests.

## Lizenz

MIT (siehe `LICENSE`) – ausgenommen ist die amtliche Formularvorlage
(`public/templates/uebersichtsplan.pdf`, siehe `NOTICE.md`).
Maßgeblich für die echte Kurswahl bleibt das
Beratungsgespräch mit der Oberstufenkoordination.
