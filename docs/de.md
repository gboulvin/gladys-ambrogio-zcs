# Ambrogio (ZCS)

Steuere deine Ambrogio-Mähroboter (ZCS) aus Gladys über die ZCS-Cloud.

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche **Ambrogio (ZCS)** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffne den Tab **Konfiguration** und trage ein:

- **ZCS-Client-Key** und **Anwendungs-Token**: die Zugangsdaten deines ZCS-Cloud-Kontos (der Dienst der Connect-Apps von Ambrogio / Techline / Wiper);
- **IMEI der Mäher**: die IMEI des Connect-Moduls jedes Mähers, durch Kommas getrennt;
- **Aktualisierungsintervall**: wie oft die Mäher gelesen werden (mindestens 60 s, standardmäßig 300 s).

Mit **ZCS-Cloud testen** prüfst du die Zugangsdaten. Die Integration arbeitet nur über die Cloud: Es gibt keine lokale Verbindung.

## Nutzung

Öffne den Tab Erkennung: Pro IMEI wird ein Gerät angeboten. Jeder Mäher hat drei Funktionen: **Mähen** (Schalter: ein startet das Mähen, aus schickt den Mäher zurück zur Station), **Status** (charge, work, pause, fail ...) und **Fehlercode** (`0`, wenn keiner). Ein schlafender Mäher wird vor einem Befehl per SMS geweckt; das kann einige Minuten dauern. Die Taste **Mäher aufwecken** im Tab Konfiguration tut das auf Abruf.

## Szenen und Dashboards

**Auslöser**: _Mäherstatus geändert_ (Filter nach Mäher und neuem Status), _Mäherfehler_ (neuer Fehlercode) und _Mäher offline_. Die erste Messung nach dem Start dient nur als Referenz und löst nichts aus.

**Aktionen**: _Befehl an einen Mäher senden_ (jetzt mähen, zurück zur Station, Rand mähen, aufwecken; Ausgabe `sent`) und _Mäher aktualisieren_ (Ausgaben `state`, `error_code`, `connected`).

**Widget**: _Mäher_ zeigt den Mäh-Schalter live, den Status, die Verbindung, den Fehlercode und die Position, mit den Tasten _Jetzt mähen_ und _Zurück zur Station_. Wähle den Mäher in den Widget-Einstellungen (standardmäßig den ersten).

## Hilfe

Eine Frage oder ein Problem? Frage im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-ambrogio-zcs/issues).
