<h1 align="center">PaperclipDesk</h1>

<p align="center"><em>Paperclip as a Windows desktop app: one click starts it on your PC, or connects you to one that runs elsewhere.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipDesk/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipDesk/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipDesk/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipDesk%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipDesk%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server version"></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Platform: Windows 10 and 11">
  <img src="https://img.shields.io/badge/languages-11-4c9a2a?style=flat-square" alt="11 languages">
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="#what-paperclip-does">What Paperclip does</a> ·
  <a href="#install"><strong>Install</strong></a> ·
</p>

<p align="center"><img src="assets/paperclipdesk.png" alt="The Paperclip dashboard inside the PaperclipDesk window" width="100%"></p>

<p align="center"><sub>The Paperclip dashboard in PaperclipDesk. The menu bar on top belongs to the app, everything below is Paperclip itself.</sub></p>

## What Paperclip does

[Paperclip](https://github.com/paperclipai/paperclip) runs a company whose employees are AI agents. You set the goal and act as its board; the agents plan, split and do the work, and come to you for the decisions that matter.

| | |
| --- | --- |
| **A company with one goal** | Each company is a self-contained AI organization: a goal, a team of agents, a task board and a budget. You can run several companies side by side. |
| **Agents as employees** | The first agent is the CEO. It reads the goal, proposes a strategy and, once you approve it, creates tasks and hires further agents such as engineers, writers or reviewers. |
| **An org chart** | Agents report to a manager, the CEO reports to you. Work and delegation follow these lines. |
| **Tasks on a board** | The work lives as issues in projects, with statuses, assignees, comments and reviews. You can create and assign tasks yourself at any time. |
| **Work in heartbeats** | Agents do not run all the time. They wake on a schedule, on a new assignment or when you click **Run now**, do their work, report and sleep again. Every run is recorded. |
| **Budgets** | Each agent and the company get a monthly budget. An agent that reaches its limit pauses until you raise it. |
| **You stay the board** | Hires, strategies and budget overrides wait in an approval queue for your yes, no or request for changes. You can pause or terminate any agent. |
| **Your choice of AI** | Adapters connect agents to Claude, Codex, Gemini, a local command or your own HTTP service. Skills teach them how to work, connectors give them access to outside services. |

PaperclipDesk adds a menu for the company in front: switch between companies, manage them, open their settings, or start a new company from a ready-made template of [Paperclip's catalog](https://github.com/paperclipai/companies), see [AI companies](#ai-companies). Everything else is Paperclip's own interface; its [documentation](https://docs.paperclip.ing/) explains it in depth.

## AI companies

PaperclipDesk is there to set up AI companies quickly and to run them well. Paperclip runs the company; the app gets it started.

### A company from a template

**New company from template …** in the **Company** menu, or **Company from template** on the welcome page, opens the ready-made companies of [Paperclip's catalog](https://github.com/paperclipai/companies) over the whole window, before any server runs. The templates are a table that searches down to their agents and skills, sorts by any column (the stars of the project each one was made from, recent update, name, number of agents, skills, teams or levels) and filters by category, size and contents. Each template shows its goals, agents, hierarchy, teams and skills before the import. A template that asks for a GitHub token (`GH_TOKEN`) takes it from the [GitHub CLI](https://cli.github.com/) when `gh` is signed in: the app asks `gh auth token` for it only at the import and hands it to Paperclip, which stores it as a secret.

Above the table, **All · Companies · Agents · Skills** switches between ready-made companies and collections of single agents and skills on GitHub, chosen by their stars; a collection's agents and skills are offered in the wizard. The free templates of [Clipmart](https://www.clipmart.ai/) are in the same table, with Clipmart's estimate of their monthly AI costs and an evaluation of what their packages hold; the app builds such a package itself and imports it like any other. A package of your own, a ZIP or a folder, opens from **Own package** above the table. With a GitHub token or a signed-in GitHub CLI, the **GitHub** button searches GitHub for company packages outside the catalog and for any repository with skills.

Before the company is created, you choose which AI its agents work with: a standard for all, e.g. Claude Code with your subscription and the newest Opus model, and any agent set apart; an agent whose template names no adapter would otherwise come in as a plain command without AI. A Claude Code agent that ends up without a model gets the newest Opus at medium effort, and every new agent runs one task at a time instead of Paperclip's twenty in parallel. Only then does the app start the local server, and Paperclip creates the company and switches to it. Projects and tasks the template brings come along: a task lands in the backlog unless the template gives it another status, and a recurring routine runs on its schedule from then on.

<p align="center"><img src="assets/templates.png" alt="The template page with the table of ready-made companies, their category, agents, skills, teams, levels, stars and last update" width="100%"></p>

<p align="center"><img src="assets/template-details.png" alt="A template opened with its goals, its agents as a table and the import with the name of the new company and the AI of its agents" width="100%"></p>

### The company wizard

**New company …** in the **Company** menu opens a wizard that puts a new company together instead of taking a template whole. It starts from a name, a purpose and goals, takes agents of any template or of your own, sets whom each one reports to with the org chart beside it, and adds or removes skills; Paperclip checks the result before it creates the company. An optional AI assistant proposes the whole company from a description and asks back when something essential is missing. It gets only what you wrote and the template catalog.

In the team step, **Find for a task** looks for the agent a job needs among every agent of the templates and collections. Describe the task, and the AI names the best candidates with how well each fits; pick up to four and compare them side by side, with where each comes from, its license, stars, skills and full instructions, and let the AI weigh their strengths and weaknesses for the task and recommend one. **Find an agent for a task …** in the **Desk** menu does the same for the company in front. Without the AI assistant the comparison works as well, without the AI's verdict.

### Running a company

The **Desk** menu works on the company in front and names it at the top of each page.

- **Team overview** lists every agent with its model, changeable in place, status, skills, instructions and cost this month. **Skill matrix** gives skills to agents and takes them away with one click.
- **Company check** looks at the company's structure, skills, instructions, status and cost by fixed rules and lists what it finds next to the org chart. **Review with AI …** has the AI review the company as it is.
- **Load into this company** brings a whole **Template …**, an **Agent from the catalog …**, **Add skills …** or an agent's **Instructions …** into the company in front.
- **Compose with AI …** takes what the company should be able to do. The AI proposes skills, models, capabilities and instructions; you see what goes out before anything is sent, and only what you accept changes.

### The AI assistant

The assistant is off until you pick where its answers come from under **AI assistant …** in the gear: your own [Claude Code](https://claude.com/claude-code) with its subscription, or Google AI, Groq, OpenAI, Anthropic or Mistral with an API key of your own, each with its newest models. Google AI and Groq hand out keys for free; the panel links to the page where you create one. The key stays in the Windows credential store, and the app sends only what each page shows you before it asks.

## Install

1. Download the latest installer from the [Releases page](https://github.com/T-AI-Labs/PaperclipDesk/releases/latest) and run it.
2. Start **PaperclipDesk** from the Start menu.
3. The welcome page suggests **Start local** to run Paperclip on this PC; the other card connects to a Paperclip that already runs elsewhere. Tick **Start the chosen connection automatically from now on** to skip the page next time.

PaperclipDesk needs Windows 10 or 11 (64-bit). The first local start downloads the Paperclip server, about 530 MB. After that the app updates itself.

Uninstalling PaperclipDesk from the Windows settings removes everything it kept: its settings, the remotes, the logs, the local server with its companies and backups, the browser profiles and the downloaded server. A Paperclip CLI installation in `~/.paperclip` that the app shared stays. Updates keep everything.

## Local or remote

| | Local | Remote |
| --- | --- | --- |
| **Where Paperclip runs** | On this PC, started and stopped by PaperclipDesk | On another machine that you or your team already run |
| **What you need** | Nothing beyond the app | The address of that Paperclip |
| **Your data** | In `%APPDATA%\Paperclip` on this PC | On the remote machine |
| **Login** | None, it is your own PC | The remote's own sign-in, kept per connection |

Before it connects, PaperclipDesk checks a remote: that it answers, that it really is a Paperclip, and that its sign-in is ready. A remote over plain `http://` is only opened after you confirmed that you accept an unencrypted connection.

<p align="center"><img src="assets/connection-page.png" alt="The page for remote connections with a card for a saved remote and one to add a remote" width="100%"></p>

The page for remote connections shows each saved remote as a card, with its state and a button to connect, and a card to add a remote. Opening another connection keeps the ones you have open.

The **connection button** at the right of the menu bar names the connection in front. Its menu lists **Local** and your recent remotes with a tick at the open ones: an entry opens its connection or brings it to the front; **Local** starts the local server. **Edit remotes …** opens a panel where you edit, duplicate or delete your remotes, add a new one, and choose under **Open at start** which connections open when the app starts. **Manage remote connections …** at the bottom shows the page for remote connections.

With no connection chosen to open at start, the app starts on the welcome page, which offers the local server and your remotes. **Show this page at every start** on that page, or **Welcome page at every start** in the gear, shows it even when connections are chosen to open at start.

## The menu bar

The menus at the left are about the Paperclip in front; Paperclip's own pages open from them.

| Menu | Entries |
| --- | --- |
| **Company** | The companies of the Paperclip in front, to switch between, **Manage companies …**, **Company settings**, **New company …**, see [The company wizard](#the-company-wizard), and **New company from template …**, see [A company from a template](#a-company-from-a-template) |
| **New** | **New issue …**, **New agent …**, **Search …** |
| **Go to** | **Dashboard**, **Inbox**, **Issues**, **Goals**, **Agents** with each agent's pages, **Approvals**, **Costs** |
| **Desk** | The app's pages for the company in front, see [Running a company](#running-a-company): **Team overview**, **Skill matrix**, **Company check**, **Review with AI …**, and to load into it **Template …**, **Agent from the catalog …**, **Find an agent for a task …**, **Add skills …**, **Instructions …**, **Compose with AI …** |
| **Help** | **Paperclip documentation**, **Report a problem …**, **Troubleshooting** with **Log**, **Open data folder** and **Developer tools**, **About PaperclipDesk** with the versions, the data folder, the project page and the third-party licenses |

At the right sit the connection button, the bell and the gear. The bell lists what waits in Paperclip's inbox for the company in front, read once a minute and opening the entry in Paperclip on a click, and the app's own recent messages, its errors and warnings and those of the local server among them. An error also pops up at the top right with its cause and a button to the log, unless **Show errors as notifications** in the gear is off.

## The gear

The gear opens the settings as a menu, with a search field on top.

| Section | What you find there |
| --- | --- |
| **View** | Zoom in steps of 10 % from 30 % to 300 %, **Reload**, **Full screen**, **Show menu bar** |
| **Appearance** | The colour scheme (system, light or dark), which Paperclip follows too, an accent colour and 32 designs, WinUI 3 by default |
| **App** | The language, **Clear logs on exit**, **Welcome page at every start**, **Show errors as notifications**, **Icon in the system tray**, **AI assistant …** for the wizard, finding agents, composing and reviewing, see [The AI assistant](#the-ai-assistant), and **Back up settings** to export or import them |
| | **Updates …** opens the updates of the app and of the local server, **Local server …** the panel for the local server, **Keyboard shortcuts …** the list of keys; **Quit** ends the app |

The icon in the system tray, on by default, brings the window forward with a click. Its menu has **Show Paperclip**, the **Company**, **New** and **Go to** menus of the menu bar, **Settings …**, which opens the gear, and **Quit**.

<p align="center"><img src="assets/settings.png" alt="The gear menu open over Paperclip, with zoom, colour scheme, accent colour, design, language and the entry for the local server" width="100%"></p>

**Updates …** opens one panel for every update. It shows the version of PaperclipDesk, searches for a newer one and has the switch for the search at launch; below, it offers newer versions of the Paperclip server from a list the project signs, with Paperclip's release notes of each, and copies the data first if you keep the backup on. Once a new version of the app is out, a dot on the gear says so.

**Local server …** opens the **Paperclip server** panel over Paperclip. It shows the version of the local server, restarts or reinstalls the server, has an editor for its `config.json` and `.env`, and resets it. The first time the app starts a local server, it turns Paperclip's experimental **Streamlined UI** off; you can turn it on again in Paperclip's instance settings, and the app leaves it so.

<p align="center"><img src="assets/server-panel.png" alt="The Paperclip server panel with the installed version, the configuration editor and the reset" width="100%"></p>

### The menu bar and keyboard shortcuts

**Show menu bar** in the gear hides the bar, so Paperclip or the app's own page gets the whole window; **F10** brings it back. In full screen (**F11**) the bar hides by itself and F10 shows it there until you leave full screen.

**Gear → Keyboard shortcuts …** lists every action of the menus with its key. Search by name or key, click the keyboard button of an action and press the new keys; a key that belonged to another action moves over. Keys need Ctrl or Alt, except F keys, and Ctrl+A, C, V, X, Y and Z stay with text editing. Shortcuts work while the PaperclipDesk window has the focus, also inside Paperclip.

### Resetting the local server

**Gear → Local server … → Reset local server** stops the local server and empties its data: companies, database and secrets. Two switches, both on by default, keep you safe:

- **Keep a backup** moves the old data aside instead of deleting it.
- **Keep the configuration** carries `config.json` and `.env` over.

Connections to remotes are not affected.

### The log

**Help → Log** follows the server's and the app's log live. Filter by level, search, format the server's JSON lines, or collapse every entry to its first line. A button clears the log shown.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Local Paperclip could not be started** | Read the message, then **Help → Log** for the server's own output. **Try again** starts it once more. |
| The first local start takes long | It downloads the server and creates the database. Later starts are much faster. |
| A remote is refused | The message names the reason: not reachable, a certificate problem, not a Paperclip, or a sign-in that is not set up yet. |
| Paperclip looks stuck | **Gear → View → Reload**. If that does not help, **Gear → Local server … → Restart**. |
| You want to start over | **Gear → Local server … → Reset local server**, with the backup switch on. |

If nothing helps, [open an issue](https://github.com/T-AI-Labs/PaperclipDesk/issues) and attach the relevant part of the log.

## Building from source

You need Rust, Node.js 24 and Git.

```
npm ci
npm run prepare-server
npm run prepare-server-ui
npm run dev
```

The two `prepare` steps stage the Paperclip server once. The architecture, the rules of the codebase and the release process are in [CLAUDE.md](CLAUDE.md).

## License

PaperclipDesk is licensed under the [MIT License](LICENSE.md): you may use, change and share it for any purpose, commercial use included, as long as the copyright notice and the license text stay with every copy.

Paperclip is a separate project, also under the MIT License. PaperclipDesk downloads and runs its server unchanged. The open-source libraries inside PaperclipDesk are listed in [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt) and under **Help → Third-party licenses**.

<p align="center"><sub>PaperclipDesk is an independent project and not affiliated with the Paperclip project.</sub></p>
