<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>Das Studio für die KI-Firmen von <a href="https://github.com/paperclipai/paperclip">Paperclip</a>: in Minuten aufgesetzt, professionell geführt.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>Download</b></a> ·
  <a href="#why">Warum eine Desktop-App</a> ·
  <a href="#tour">Rundgang</a> ·
  <a href="#faq">FAQ</a>
</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <b>Deutsch</b> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.zh.md">中文</a>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="Das Dashboard von Paperclip im Fenster von Paperclip Studio, mit geöffnetem Studio-Menü" width="100%"></p>

Paperclip Studio ist die Windows-App für [Paperclip](https://github.com/paperclipai/paperclip): Ein Klick startet Paperclip auf deinem PC oder verbindet dich mit einem, das anderswo läuft, und die App drumherum setzt Firmen aus fertigen Teams auf und behält sie im Blick.

<a name="why"></a>

## Warum eine Desktop-App

Paperclip ist ein Server, den man im Terminal startet und im Browser-Tab bedient. Paperclip Studio macht daraus eine App und bringt mit, was es braucht, um eine Firma gut aufzusetzen und am Laufen zu halten.

| | Paperclip im Browser-Tab | Paperclip in Paperclip Studio |
| --- | --- | --- |
| **Start** | Node.js installieren, Server im Terminal starten | Ein Klick, Server und Datenbank inklusive |
| **Neue Firma** | Ein gefundenes Paket importieren | Vorlagen, Sammlungen und ein Wizard, mit einer KI, die das Team vorschlägt |
| **Überblick** | Agent für Agent | Modell, Status, Skills und Kosten aller Agenten auf einer Seite, dazu ein Firmencheck |
| **Mehrere Paperclips** | Ein Tab pro Server, jeder von Hand angemeldet | Lokal und Remotes nebeneinander, jede mit eigener Sitzung |
| **Updates** | Von Hand | Die App aktualisiert sich selbst; signierte Server-Updates mit Backup vorher |
| **Gefühl** | Eine Website | Menüs, Tastenkürzel, Tray-Symbol, 32 Designs, 11 Sprachen |

<a name="tour"></a>

## Ein Rundgang

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="Vorlagen durchsuchen, eine mit Zielen und Hierarchie öffnen und als neue Firma importieren" width="100%">
<p><b>Aus einer Vorlage</b><br>Paperclips Katalog, Clipmart und Sammlungen von Agenten und Skills: erst ins Team hineinschauen, dann importieren</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="Der Wizard: Name und Zweck, die Agenten einer Vorlage, ein weiterer aus der Liste, Skills und Paperclips Prüfung" width="100%">
<p><b>Dein eigenes Team</b><br>Der Wizard stellt eine Firma aus Agenten beliebiger Vorlagen zusammen, zeigt das Organigramm, während sie wächst, und lässt Paperclip sie prüfen, bevor sie entsteht</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="Drei Agenten für eine Aufgabe ausgewählt und nebeneinander mit ihren Anweisungen verglichen" width="100%">
<p><b>Der richtige Agent für eine Aufgabe</b><br>Bis zu vier Kandidaten auswählen und nebeneinander vergleichen, samt Anweisungen</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="Die Teamübersicht mit geändertem Modell, die Skill-Matrix und der Firmencheck mit Organigramm" width="100%">
<p><b>Das Team auf einen Blick</b><br>Modell, Status, Skills und Kosten aller Agenten auf einer Seite; ein Modell direkt ändern, Skills in der Matrix vergeben und den Firmencheck die Schwachstellen finden lassen</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="Der Firmencheck mit seinen Befunden neben dem Organigramm" width="100%">
<p><b>Firmencheck</b><br>Feste Regeln finden Agenten mit Fehlern, pausierte Agenten, fehlende Fähigkeiten und Kosten, die an einem einzigen Agenten hängen, neben dem Organigramm; <b>Mit KI bewerten …</b> geht tiefer.</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="Das Zahnrad-Menü ändert Akzentfarbe, Design, Farbschema und Sprache" width="100%">
<p><b>Nach deinem Geschmack</b><br>Akzentfarbe, 32 Designs, hell oder dunkel und 11 Sprachen, im Zahnrad</p>
</td>
</tr>
</table>

<a name="install"></a>

## Installation

1. Lade den Installer aus dem [neuesten Release](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) und führe ihn aus.
2. Starte **Paperclip Studio** und wähle **Lokal starten**, oder verbinde dich mit einem Paperclip, das woanders läuft.
3. **Firma → Neue Firma aus Vorlage …**, um mit einem Team anzufangen, oder **Firma → Neue Firma …**, um dein eigenes zusammenzustellen.

Windows 10 oder 11, 64 Bit. Der erste lokale Start lädt den Paperclip-Server herunter, etwa 530 MB; danach hält sich die App selbst aktuell.

<a name="faq"></a>

## FAQ

<details>
<summary><b>Ist das Paperclip?</b></summary>
<br>

Nein. Die App startet Paperclips eigenen Server unverändert und zeigt Paperclips eigene Oberfläche; alles über Firmen, Agenten und Aufgaben steht in [Paperclips Dokumentation](https://docs.paperclip.ing/).

</details>

<details>
<summary><b>Ich nutze PaperclipDesk. Was ändert sich?</b></summary>
<br>

Paperclip Studio ist sein neuer Name. PaperclipDesk 1.x aktualisiert sich darauf wie auf jede andere Version: Paperclip Studio ersetzt es und behält deine Firmen, Verbindungen und Einstellungen.

</details>

<details>
<summary><b>Wo liegen meine Daten?</b></summary>
<br>

Lokal in `%APPDATA%\Paperclip`, oder auf dem Remote, mit dem du dich verbindest. Die Deinstallation entfernt, was die App angelegt hat; Updates behalten alles.

</details>

<details>
<summary><b>Brauche ich ein KI-Konto?</b></summary>
<br>

Deine Agenten brauchen, was ihr Adapter verwendet, zum Beispiel Claude Code mit deinem Abo. Der KI-Assistent der App ist optional: dein Claude Code, oder Google AI, Groq, OpenAI, Anthropic oder Mistral mit deinem eigenen Schlüssel, gespeichert in der Windows-Anmeldeinformationsverwaltung.

</details>

<details>
<summary><b>Sammelt die App Daten?</b></summary>
<br>

Keine Telemetrie. Sie spricht mit deinem Paperclip, mit GitHub für Updates, das Server-Paket und Vorlagen, und mit einer KI nur, wenn du den Assistenten einschaltest, und dann nur mit dem, was dir die Seite vorher zeigt.

</details>

<details>
<summary><b>Etwas klappt nicht?</b></summary>
<br>

| Was du siehst | Was du tun kannst |
| --- | --- |
| Lokales Paperclip konnte nicht gestartet werden | **Zahnrad → Protokoll** zeigt die Ausgabe des Servers; **Erneut versuchen** startet ihn noch einmal. |
| Ein Remote wird abgelehnt | Die Meldung nennt den Grund. |
| Paperclip hängt | **Zahnrad → Neu laden**, dann **Zahnrad → Lokaler Server … → Neu starten**. |
| Du willst von vorn beginnen | **Zahnrad → Lokaler Server … → Lokalen Server zurücksetzen**, mit eingeschaltetem Backup. |

Hilft das nicht? [Eröffne ein Issue](https://github.com/T-AI-Labs/PaperclipStudio/issues) mit dem passenden Teil des Protokolls.

</details>

## Mitmachen

Gebaut wird mit Rust, Node.js 24 und Git: `npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`. [CLAUDE.md](../../CLAUDE.md) erklärt die Architektur und die Regeln des Codes.

## Lizenz

[MIT](../../LICENSE.md). Paperclip ist ein eigenes Projekt, ebenfalls MIT; Paperclip Studio startet seinen Server unverändert und gehört nicht dazu. Die Bibliotheken in der App stehen in [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt).
