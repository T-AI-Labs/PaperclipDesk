<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>Lo studio per le aziende IA di <a href="https://github.com/paperclipai/paperclip">Paperclip</a>: impostate in pochi minuti, gestite in modo professionale.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>Scarica</b></a> ·
  <a href="#why">Perché un’app desktop</a> ·
  <a href="#tour">Tour</a> ·
  <a href="#faq">Domande frequenti</a>
</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <b>Italiano</b> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.zh.md">中文</a>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="La dashboard di Paperclip nella finestra di Paperclip Studio, con il menu Studio aperto" width="100%"></p>

Paperclip Studio è l’app Windows per [Paperclip](https://github.com/paperclipai/paperclip): con un clic avvia Paperclip sul tuo PC o ti collega a uno che gira altrove, e l’app intorno imposta aziende a partire da team già pronti e le tiene d’occhio.

<a name="why"></a>

## Perché un’app desktop

Paperclip è un server che si avvia in un terminale e si usa in una scheda del browser. Paperclip Studio lo trasforma in un’app e aggiunge ciò che serve per impostare bene un’azienda e farla funzionare.

| | Paperclip in una scheda del browser | Paperclip in Paperclip Studio |
| --- | --- | --- |
| **Avvio** | Installare Node.js, avviare il server in un terminale | Un clic, server e database inclusi |
| **Nuova azienda** | Importare un pacchetto trovato | Modelli, raccolte e una procedura guidata, con un’IA che propone il team |
| **Panoramica** | Agente per agente | Modello, stato, skill e costo di ogni agente in una pagina, e un controllo dell’azienda |
| **Più Paperclip** | Una scheda per server, ognuna con accesso manuale | Locale e remoti affiancati, ognuno con la propria sessione |
| **Aggiornamenti** | A mano | L’app si aggiorna da sola; aggiornamenti firmati del server con backup preventivo |
| **Esperienza** | Un sito web | Menu, scorciatoie, icona nella barra, 32 design, 11 lingue |

<a name="tour"></a>

## Un tour

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="Cercare i modelli, aprirne uno con obiettivi e gerarchia e importarlo come nuova azienda" width="100%">
<p><b>Da un modello</b><br>Il catalogo di Paperclip, Clipmart e raccolte di agenti e skill: guarda dentro un team, poi importalo</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="La procedura guidata: nome e scopo, gli agenti di un modello, uno in più dall’elenco, skill e verifica di Paperclip" width="100%">
<p><b>Il tuo team</b><br>La procedura guidata compone un’azienda con agenti di qualsiasi modello, mostra l’organigramma mentre cresce e la fa verificare da Paperclip prima della creazione</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="Tre agenti scelti per un compito e confrontati fianco a fianco con le loro istruzioni" width="100%">
<p><b>L’agente giusto per un compito</b><br>Scegli fino a quattro candidati e confrontali fianco a fianco, istruzioni comprese</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="La vista del team con un modello cambiato, la matrice delle skill e il controllo dell’azienda con l’organigramma" width="100%">
<p><b>Il team in un colpo d’occhio</b><br>Modello, stato, skill e costo di ogni agente in una pagina; cambia un modello sul posto, assegna skill nella matrice e lascia che il controllo dell’azienda trovi i punti deboli</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="Il controllo dell’azienda con i suoi risultati accanto all’organigramma" width="100%">
<p><b>Controllo dell’azienda</b><br>Regole fisse trovano agenti in errore, agenti in pausa, capacità mancanti e costi a carico di un solo agente, accanto all’organigramma; <b>Valuta con l’IA …</b> va più a fondo.</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="Il menu dell’ingranaggio cambia colore d’accento, design, schema di colori e lingua" width="100%">
<p><b>A modo tuo</b><br>Colore d’accento, 32 design, chiaro o scuro e 11 lingue, dall’ingranaggio</p>
</td>
</tr>
</table>

<a name="install"></a>

## Installazione

1. Scarica il programma di installazione dall’[ultima versione](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) ed eseguilo.
2. Avvia **Paperclip Studio** e scegli **Avvia in locale**, oppure collegati a un Paperclip che gira altrove.
3. **Azienda → Nuova azienda da modello …** per partire da un team, oppure **Azienda → Nuova azienda …** per comporre il tuo.

Windows 10 o 11, 64 bit. Il primo avvio locale scarica il server di Paperclip, circa 530 MB; poi l’app si mantiene aggiornata da sola.

<a name="faq"></a>

## Domande frequenti

<details>
<summary><b>È Paperclip?</b></summary>
<br>

No. Avvia il server di Paperclip senza modifiche e mostra l’interfaccia di Paperclip; tutto su aziende, agenti e attività è nella [documentazione di Paperclip](https://docs.paperclip.ing/).

</details>

<details>
<summary><b>Uso PaperclipDesk. Cosa cambia?</b></summary>
<br>

Paperclip Studio è il suo nuovo nome. PaperclipDesk 1.x si aggiorna a Paperclip Studio come a qualsiasi altra versione: lo sostituisce e mantiene le tue aziende, connessioni e impostazioni.

</details>

<details>
<summary><b>Dove sono i miei dati?</b></summary>
<br>

In locale in `%APPDATA%\Paperclip`, oppure sul server remoto a cui ti colleghi. La disinstallazione rimuove ciò che l’app ha conservato; gli aggiornamenti mantengono tutto.

</details>

<details>
<summary><b>Serve un account IA?</b></summary>
<br>

I tuoi agenti hanno bisogno di ciò che usa il loro adattatore, ad esempio Claude Code con il tuo abbonamento. L’assistente IA dell’app è facoltativo: il tuo Claude Code, oppure Google AI, Groq, OpenAI, Anthropic o Mistral con la tua chiave, conservata nel gestore credenziali di Windows.

</details>

<details>
<summary><b>Raccoglie dati?</b></summary>
<br>

Nessuna telemetria. Parla con il tuo Paperclip, con GitHub per aggiornamenti, pacchetto del server e modelli, e con un’IA solo quando attivi l’assistente, e solo con ciò che la pagina ti mostra prima.

</details>

<details>
<summary><b>Qualcosa non va?</b></summary>
<br>

| Cosa vedi | Cosa fare |
| --- | --- |
| Impossibile avviare il Paperclip locale | **Ingranaggio → Registro** mostra l’output del server; **Riprova** lo avvia di nuovo. |
| Un remoto viene rifiutato | Il messaggio indica il motivo. |
| Paperclip sembra bloccato | **Ingranaggio → Ricarica**, poi **Ingranaggio → Server locale … → Riavvia**. |
| Vuoi ricominciare da capo | **Ingranaggio → Server locale … → Ripristina server locale**, con il backup attivo. |

Ancora bloccato? [Apri una issue](https://github.com/T-AI-Labs/PaperclipStudio/issues) con la parte rilevante del registro.

</details>

## Contribuire

Si compila con Rust, Node.js 24 e Git: `npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`. [CLAUDE.md](../../CLAUDE.md) spiega l’architettura e le regole del codice.

## Licenza

[MIT](../../LICENSE.md). Paperclip è un progetto separato, anch’esso MIT; Paperclip Studio ne avvia il server senza modifiche e non vi è affiliato. Le librerie dell’app sono elencate in [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt).
