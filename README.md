<p align="center"><img src="assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>The studio for <a href="https://github.com/paperclipai/paperclip">Paperclip</a>'s AI companies: set one up in minutes, run it professionally.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>Download</b></a> ·
  <a href="#why">Why a desktop app</a> ·
  <a href="#tour">Tour</a> ·
  <a href="#faq">FAQ</a>
</p>

<p align="center">
  <b>English</b> ·
  <a href="docs/readme/README.de.md">Deutsch</a> ·
  <a href="docs/readme/README.es.md">Español</a> ·
  <a href="docs/readme/README.fr.md">Français</a> ·
  <a href="docs/readme/README.it.md">Italiano</a> ·
  <a href="docs/readme/README.pt.md">Português</a> ·
  <a href="docs/readme/README.ru.md">Русский</a> ·
  <a href="docs/readme/README.ar.md">العربية</a> ·
  <a href="docs/readme/README.hi.md">हिन्दी</a> ·
  <a href="docs/readme/README.ja.md">日本語</a> ·
  <a href="docs/readme/README.zh.md">中文</a>
</p>

<p align="center"><img src="assets/paperclip-studio.png" alt="Paperclip's dashboard in the Paperclip Studio window, with the Studio menu open" width="100%"></p>

Paperclip Studio is the Windows app for [Paperclip](https://github.com/paperclipai/paperclip): one click runs Paperclip on your PC or connects you to one that runs elsewhere, and the app around it sets companies up from ready-made teams and keeps an eye on them.

<a name="why"></a>

## Why a desktop app

Paperclip is a server you start in a terminal and use in a browser tab. Paperclip Studio turns it into an app, and adds what it takes to set a company up well and keep it running.

| | Paperclip in a browser tab | Paperclip in Paperclip Studio |
| --- | --- | --- |
| **Start** | Install Node.js, run the server in a terminal | One click, server and database included |
| **New company** | Import a package you found | Templates, collections and a wizard, with an AI that proposes the team |
| **Overview** | Agent by agent | Every agent's model, status, skills and cost on one page, and a company check |
| **Several Paperclips** | One tab per server, each signed in by hand | Local and remotes side by side, each with its own session |
| **Updates** | By hand | The app updates itself; signed server updates with a backup first |
| **Feel** | A website | Menus, shortcuts, tray icon, 32 designs, 11 languages |

<a name="tour"></a>

## A tour

<table>
<tr>
<td width="50%" valign="top">
<img src="assets/templates.gif" alt="Searching the templates, opening one with its goals and hierarchy, and importing it as a new company" width="100%">
<p><b>From a template</b><br>Paperclip's catalog, Clipmart and collections of agents and skills: look inside a team, then import it</p>
</td>
<td width="50%" valign="top">
<img src="assets/wizard.gif" alt="The wizard: name and purpose, a template's agents, one more from the list, skills and Paperclip's check" width="100%">
<p><b>Your own team</b><br>The wizard puts a company together from agents of any template, shows the org chart as it grows, and has Paperclip check it before it is created</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="assets/find-agent.gif" alt="Three agents picked for a task and compared side by side with their instructions" width="100%">
<p><b>The right agent for a task</b><br>Pick up to four candidates and compare them side by side, instructions included</p>
</td>
<td width="50%" valign="top">
<img src="assets/team.gif" alt="The team overview with a model changed, the skill matrix and the company check with the org chart" width="100%">
<p><b>The team at a glance</b><br>Every agent's model, status, skills and cost on one page; change a model in place, give skills in the matrix, and let the company check find the weak spots</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="assets/company-check.png" alt="The company check with its findings next to the org chart" width="100%">
<p><b>Company check</b><br>Fixed rules find agents in error, paused ones, missing capabilities and cost carried by one agent, next to the org chart; <b>Review with AI …</b> goes deeper.</p>
</td>
<td width="50%" valign="top">
<img src="assets/settings.gif" alt="The gear menu changing the accent colour, the design, the colour scheme and the language" width="100%">
<p><b>Your way</b><br>Accent colour, 32 designs, light or dark and 11 languages, from the gear</p>
</td>
</tr>
</table>

<a name="install"></a>

## Install

1. Download the installer from the [latest release](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) and run it.
2. Start **Paperclip Studio** and choose **Start local**, or connect to a Paperclip that runs elsewhere.
3. **Company → New company from template …** to start from a team, or **Company → New company …** to build your own.

Windows 10 or 11, 64-bit. The first local start downloads the Paperclip server, about 530 MB; after that the app keeps itself up to date.

<a name="faq"></a>

## FAQ

<details>
<summary><b>Is this Paperclip?</b></summary>
<br>

No. It runs Paperclip's own server unchanged and shows Paperclip's own interface; everything about companies, agents and tasks is in [Paperclip's documentation](https://docs.paperclip.ing/).

</details>

<details>
<summary><b>I use PaperclipDesk. What changes?</b></summary>
<br>

Paperclip Studio is its new name. PaperclipDesk 1.x updates itself to it like to any other version: Paperclip Studio replaces it and keeps your companies, connections and settings.

</details>

<details>
<summary><b>Where does my data live?</b></summary>
<br>

Locally in `%APPDATA%\Paperclip`, or on the remote you connect to. Uninstalling removes what the app kept; updates keep everything.

</details>

<details>
<summary><b>Does it need an AI account?</b></summary>
<br>

Your agents need whatever their adapter uses, e.g. Claude Code with your subscription. The app's own AI assistant is optional: your Claude Code, or Google AI, Groq, OpenAI, Anthropic or Mistral with your own key, kept in the Windows credential store.

</details>

<details>
<summary><b>Does it collect data?</b></summary>
<br>

No telemetry. It talks to your Paperclip, to GitHub for updates, the server package and templates, and to an AI only when you turn the assistant on, with only what the page shows you before it asks.

</details>

<details>
<summary><b>Something goes wrong?</b></summary>
<br>

| What you see | What to do |
| --- | --- |
| Local Paperclip could not be started | **Gear → Log** shows the server's output; **Try again** starts it once more. |
| A remote is refused | The message names the reason. |
| Paperclip looks stuck | **Gear → Reload**, then **Gear → Local server … → Restart**. |
| You want to start over | **Gear → Local server … → Reset local server**, with the backup on. |

Still stuck? [Open an issue](https://github.com/T-AI-Labs/PaperclipStudio/issues) with the relevant part of the log.

</details>

## Contributing

Build it with Rust, Node.js 24 and Git: `npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`. [CLAUDE.md](CLAUDE.md) explains the architecture and the rules of the codebase.

## License

[MIT](LICENSE.md). Paperclip is a separate project, also MIT; Paperclip Studio runs its server unchanged and is not affiliated with it. The libraries inside the app are listed in [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt).
