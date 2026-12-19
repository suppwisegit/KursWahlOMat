# Datenschutzerklärung (Privacy Policy)

**Letzte Aktualisierung: 19. Dezember 2026**

Diese Datenschutzerklärung klärt über Art, Umfang und Zweck der Verarbeitung
personenbezogener Daten in der App „Emmy-Kurswahl-O-Mat“ auf.

## 1. Grundprinzip: Keine Datenübertragung durch die App

Die App-Logik läuft vollständig auf deinem Gerät (progressive Web-App). **Es
werden keine personenbezogenen Daten, Kurswahl-Daten oder Eingaben durch die
App an uns oder an Dritte übertragen.** Es gibt kein Backend, keine
Nutzerkonten, keine Anmeldung und keine Analyse-/Trackingdienste.

Ausnahme Hosting: Die App wird über GitHub Pages (GitHub, Inc.) ausgeliefert.
Beim Abruf der Seite verarbeitet GitHub dabei technisch bedingt
Zugriffsdaten (z. B. IP-Adresse, Uhrzeit, aufgerufene Dateien) in
Server-Logfiles. Es gelten insoweit die Datenschutzbestimmungen von GitHub:
https://docs.github.com/en/site-policy/privacy-policies/github-privacy-statement
Auf die Logverarbeitung durch den Hostinganbieter haben wir keinen Einfluss;
die App selbst sendet darüber hinaus keine Daten.

Insbesondere werden **keine KI-Dienste** genutzt: Die Prüfung der Kurswahl
erfolgt lokal per Regel-Engine gegen die Emmy-Tabelle. Es geht nichts an
Google oder einen anderen KI-Anbieter.

## 2. Lokaler Speicher (localStorage)

Deine Auswahl (Prüfungsfächer, 5. Prüfungskomponente, Zusatzkurse) wird
ausschließlich im lokalen Speicher deines Browsers (`localStorage`, Schlüssel
`kurswahlomat-v2`) gespeichert, damit du beim Zurückkehren weitermachen kannst.
Diese Daten verlassen dein Gerät nicht. Über den Button „Zurücksetzen“ in der
App kannst du die gespeicherten Daten jederzeit löschen (alternativ leere den
Browser-Speicher für diese Seite).

Es werden keine Cookies zu Trackingzwecken gesetzt.

## 3. Offlinefähigkeit (Service Worker)

Damit die App nach dem ersten Laden auch offline funktioniert, registriert sie
einen Service Worker, der die App-Dateien (HTML, JavaScript, CSS, Icons) auf
deinem Gerät zwischenspeichert. Dabei werden keine Nutzungsdaten übertragen.

## 4. Externe Ressourcen

Alle benötigten Ressourcen (Schriftart, Styles, Skripte) werden zusammen mit
der App ausgeliefert bzw. lokal gebündelt. Zur Laufzeit werden keine
Inhalte von Drittanbieter-Servern (z. B. CDN-Schriftarten) geladen.

## 5. Kontakt

Bei Fragen zum Datenschutz wende dich bitte an den Ersteller der App bzw. die
Schule (Emmy-Noether-Gymnasium, Berlin).
