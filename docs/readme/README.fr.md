<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>Le studio des entreprises IA de <a href="https://github.com/paperclipai/paperclip">Paperclip</a> : montées en quelques minutes, dirigées avec professionnalisme.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>Télécharger</b></a> ·
  <a href="#why">Pourquoi une app de bureau</a> ·
  <a href="#tour">Visite</a> ·
  <a href="#faq">FAQ</a>
</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <b>Français</b> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.zh.md">中文</a>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="Le tableau de bord de Paperclip dans la fenêtre de Paperclip Studio, menu Studio ouvert" width="100%"></p>

Paperclip Studio est l’app Windows pour [Paperclip](https://github.com/paperclipai/paperclip) : un clic lance Paperclip sur votre PC ou vous connecte à un Paperclip qui tourne ailleurs, et l’app autour monte des entreprises à partir d’équipes toutes prêtes et garde un œil sur elles.

<a name="why"></a>

## Pourquoi une app de bureau

Paperclip est un serveur qu’on lance dans un terminal et qu’on utilise dans un onglet du navigateur. Paperclip Studio en fait une app et ajoute ce qu’il faut pour bien monter une entreprise et la faire tourner.

| | Paperclip dans un onglet du navigateur | Paperclip dans Paperclip Studio |
| --- | --- | --- |
| **Démarrage** | Installer Node.js, lancer le serveur dans un terminal | Un clic, serveur et base de données inclus |
| **Nouvelle entreprise** | Importer un paquet trouvé | Modèles, collections et un assistant, avec une IA qui propose l’équipe |
| **Vue d’ensemble** | Agent par agent | Modèle, statut, skills et coût de chaque agent sur une page, et un contrôle de l’entreprise |
| **Plusieurs Paperclip** | Un onglet par serveur, chacun connecté à la main | Local et distants côte à côte, chacun avec sa propre session |
| **Mises à jour** | À la main | L’application se met à jour seule ; mises à jour signées du serveur avec sauvegarde préalable |
| **Ressenti** | Un site web | Menus, raccourcis, icône de la barre d’état, 32 designs, 11 langues |

<a name="tour"></a>

## Une visite

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="Chercher des modèles, en ouvrir un avec ses objectifs et sa hiérarchie, puis l’importer comme nouvelle entreprise" width="100%">
<p><b>À partir d’un modèle</b><br>Le catalogue de Paperclip, Clipmart et des collections d’agents et de skills : regardez l’intérieur d’une équipe, puis importez-la</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="L’assistant : nom et but, les agents d’un modèle, un de plus depuis la liste, les skills et la vérification de Paperclip" width="100%">
<p><b>Votre propre équipe</b><br>L’assistant compose une entreprise avec des agents de n’importe quel modèle, montre l’organigramme à mesure qu’il grandit et la fait vérifier par Paperclip avant sa création</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="Trois agents choisis pour une tâche et comparés côte à côte avec leurs instructions" width="100%">
<p><b>Le bon agent pour une tâche</b><br>Choisissez jusqu’à quatre candidats et comparez-les côte à côte, instructions comprises</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="La vue d’équipe avec un modèle changé, la matrice des skills et le contrôle de l’entreprise avec l’organigramme" width="100%">
<p><b>L’équipe d’un coup d’œil</b><br>Modèle, statut, skills et coût de chaque agent sur une page ; changez un modèle sur place, attribuez des skills dans la matrice et laissez le contrôle de l’entreprise trouver les points faibles</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="Le contrôle de l’entreprise avec ses constats à côté de l’organigramme" width="100%">
<p><b>Contrôle de l’entreprise</b><br>Des règles fixes repèrent les agents en erreur, ceux en pause, les capacités manquantes et les coûts portés par un seul agent, à côté de l’organigramme ; <b>Évaluer avec l’IA …</b> va plus loin.</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="Le menu de la roue dentée change la couleur d’accent, le design, le thème et la langue" width="100%">
<p><b>À votre façon</b><br>Couleur d’accent, 32 designs, clair ou sombre et 11 langues, depuis la roue dentée</p>
</td>
</tr>
</table>

<a name="install"></a>

## Installation

1. Téléchargez l’installateur depuis la [dernière version](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) et lancez-le.
2. Démarrez **Paperclip Studio** et choisissez **Démarrer en local**, ou connectez-vous à un Paperclip qui tourne ailleurs.
3. **Entreprise → Nouvelle entreprise à partir d’un modèle …** pour partir d’une équipe, ou **Entreprise → Nouvelle entreprise …** pour composer la vôtre.

Windows 10 ou 11, 64 bits. Le premier démarrage local télécharge le serveur Paperclip, environ 530 Mo ; ensuite l’application se tient à jour toute seule.

<a name="faq"></a>

## FAQ

<details>
<summary><b>Est-ce Paperclip ?</b></summary>
<br>

Non. Elle lance le serveur de Paperclip tel quel et affiche l’interface de Paperclip ; tout sur les entreprises, les agents et les tâches se trouve dans la [documentation de Paperclip](https://docs.paperclip.ing/).

</details>

<details>
<summary><b>J’utilise PaperclipDesk. Qu’est-ce qui change ?</b></summary>
<br>

Paperclip Studio est son nouveau nom. PaperclipDesk 1.x se met à jour vers lui comme vers toute autre version : Paperclip Studio le remplace et conserve vos entreprises, connexions et réglages.

</details>

<details>
<summary><b>Où sont mes données ?</b></summary>
<br>

En local dans `%APPDATA%\Paperclip`, ou sur le serveur distant auquel vous vous connectez. La désinstallation supprime ce que l’application a conservé ; les mises à jour gardent tout.

</details>

<details>
<summary><b>Faut-il un compte IA ?</b></summary>
<br>

Vos agents ont besoin de ce qu’utilise leur adaptateur, par exemple Claude Code avec votre abonnement. L’assistant IA de l’application est facultatif : votre Claude Code, ou Google AI, Groq, OpenAI, Anthropic ou Mistral avec votre propre clé, conservée dans le gestionnaire d’identification de Windows.

</details>

<details>
<summary><b>Collecte-t-elle des données ?</b></summary>
<br>

Aucune télémétrie. Elle parle à votre Paperclip, à GitHub pour les mises à jour, le paquet du serveur et les modèles, et à une IA seulement quand vous activez l’assistant, avec uniquement ce que la page vous montre d’abord.

</details>

<details>
<summary><b>Un problème ?</b></summary>
<br>

| Ce que vous voyez | Que faire |
| --- | --- |
| Le Paperclip local n’a pas pu démarrer | **Roue dentée → Journal** affiche la sortie du serveur ; **Réessayer** le relance. |
| Un serveur distant est refusé | Le message en donne la raison. |
| Paperclip semble bloqué | **Roue dentée → Recharger**, puis **Roue dentée → Serveur local … → Redémarrer**. |
| Vous voulez repartir de zéro | **Roue dentée → Serveur local … → Réinitialiser le serveur local**, sauvegarde activée. |

Toujours bloqué ? [Ouvrez une issue](https://github.com/T-AI-Labs/PaperclipStudio/issues) avec la partie utile du journal.

</details>

## Contribuer

Compilation avec Rust, Node.js 24 et Git : `npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`. [CLAUDE.md](../../CLAUDE.md) explique l’architecture et les règles du code.

## Licence

[MIT](../../LICENSE.md). Paperclip est un projet distinct, lui aussi sous MIT ; Paperclip Studio lance son serveur tel quel et n’y est pas affilié. Les bibliothèques de l’application sont listées dans [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt).
