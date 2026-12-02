# OMIE

OMIE-Strompreise Spanien-Portugal: aktueller Preis, Min/Max und Preis für morgen.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **OMIE** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

- **Preiszone**: Spanien oder Portugal (die Preise unterscheiden sich, wenn die Kopplung ausgelastet ist).
- **Aktualisierungsintervall**: wie oft der Preis gelesen wird (mindestens eine Minute, standardmäßig 60 s).
- Schaltfläche **OMIE-Verbindung testen**: liest den aktuellen Preis, um zu prüfen, ob der Dienst antwortet.

Die Preise stammen aus den öffentlichen Dateien des Day-Ahead-Marktes von OMIE: kein Konto, kein API-Schlüssel. Der Dienst läuft nur über die Cloud und betrifft Spanien und Portugal.

## Verwendung

Entdecken Sie das Gerät **OMIE electricity price** in Gladys. Seine Merkmale, alle in €/kWh: aktueller Preis, Preis der nächsten Periode, niedrigster, höchster und durchschnittlicher Preis heute sowie niedrigster und höchster Preis morgen (verfügbar, sobald OMIE sie veröffentlicht, gegen 13 Uhr Madrider Zeit). Der Verlauf wird für Diagramme gespeichert.

### Szenen und Dashboards

- Auslöser **Neue Preisperiode**: wird zu Beginn jeder Periode ausgelöst (alle 15 oder 60 Minuten). Filter nach Preisstufe (Günstigster des Tages, unter dem Durchschnitt, über dem Durchschnitt, Teuerster des Tages); Variablen: Preis, nächster Preis, niedrigster und höchster Preis des Tages.
- Auslöser **Preise für morgen veröffentlicht**: wird ausgelöst, sobald OMIE den nächsten Tag veröffentlicht; Variablen: niedrigster, höchster und durchschnittlicher Preis.
- Szenenaktion **OMIE-Preise aktualisieren**: lädt die Preise erneut herunter; Ausgaben: aktueller, niedrigster, höchster und durchschnittlicher Preis, Stufe, Preise für morgen verfügbar.
- Dashboard-Widget **OMIE-Preise**: aktueller Preis, Stufe, günstigste und teuerste Phasen, Spanne für morgen, Preisverlauf und eine Aktualisieren-Schaltfläche.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-omie/issues).
