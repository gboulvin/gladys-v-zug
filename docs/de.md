# V-ZUG

V-ZUG-Geräte: Status, laufendes Programm und Restzeit, lokal im Heimnetz

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **V-ZUG** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und füllen Sie **Geräteadressen** aus: die lokalen IP-Adressen (oder Hostnamen) Ihrer V-ZUG-Geräte, durch Kommas getrennt (zu finden in der V-ZUG-Home-App oder im Router; eine feste Adresse ist ideal). Klicken Sie auf **Verbindung testen**: Es wird angezeigt, wie viele Geräte geantwortet haben. Die Integration spricht direkt im Heimnetz mit den Geräten (lokale API): kein Konto, keine Cloud. Öffnen Sie danach den Reiter Erkennung und fügen Sie die gefundenen Geräte hinzu.

## Geräte

Jedes Gerät liefert ein Gladys-Gerät mit: **Läuft** (an/aus), **Status** (`running` oder `standby`), **Aktuelles Programm** und **Restzeit** (Sekunden). Gelesen wird alle **Aktualisierungsintervall** Sekunden (standardmäßig 5 Minuten, höchstens jede Minute).

## Szenen und Dashboards

- **Auslöser**: _Programm gestartet_, _Programm beendet_ und _Gerät nicht erreichbar_, mit Gerätefilter und den Variablen `device_name` und `program`.
- **Aktion**: _Gerät aktualisieren_ liest das Gerät sofort und liefert `reachable`, `state`, `program` und `remaining_seconds`.
- **Widget**: _V-ZUG-Geräte_ zeigt Status, Programm und Restzeit jedes Geräts, mit einer Schaltfläche Aktualisieren.

## Grenzen

Die Geräte sind nur lesbar (kein Fernstart). Die Antworten der lokalen API unterscheiden sich je nach Modell und Firmware: Wird ein Gerät nicht gefunden oder zeigt kein Programm, öffnen Sie ein Issue mit den Protokollen der Integration.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-v-zug/issues).
