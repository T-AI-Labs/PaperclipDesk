<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em><a href="https://github.com/paperclipai/paperclip">Paperclip</a> の AI 企業のためのスタジオ。数分で立ち上げ、本格的に運営する。</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>ダウンロード</b></a> ·
  <a href="#why">デスクトップアプリである理由</a> ·
  <a href="#tour">ツアー</a> ·
  <a href="#faq">よくある質問</a>
</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <b>日本語</b> ·
  <a href="README.zh.md">中文</a>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="Paperclip Studio のウィンドウに表示された Paperclip のダッシュボードと、開いた Studio メニュー" width="100%"></p>

Paperclip Studio は [Paperclip](https://github.com/paperclipai/paperclip) のための Windows アプリです。ワンクリックで PC 上の Paperclip を起動するか、別の場所で動いている Paperclip に接続し、その周りのアプリが既成のチームから会社を立ち上げて見守ります。

<a name="why"></a>

## デスクトップアプリである理由

Paperclip は、ターミナルで起動してブラウザーのタブで使うサーバーです。Paperclip Studio はそれをアプリにし、会社をうまく立ち上げて動かし続けるために必要なものを加えます。

| | ブラウザーのタブの Paperclip | Paperclip Studio の Paperclip |
| --- | --- | --- |
| **起動** | Node.js をインストールし、ターミナルでサーバーを起動 | ワンクリック、サーバーとデータベース込み |
| **新しい会社** | 見つけたパッケージをインポート | テンプレート、コレクション、ウィザード。AI がチームを提案 |
| **概要** | エージェントごと | 全エージェントのモデル、状態、スキル、コストを 1 ページに、さらに会社チェック |
| **複数の Paperclip** | サーバーごとにタブ、それぞれ手動でサインイン | ローカルとリモートを並べて、それぞれ独自のセッション |
| **更新** | 手動 | アプリは自動で更新。サーバーの署名付き更新は事前にバックアップ |
| **使い心地** | Web サイト | メニュー、ショートカット、トレイアイコン、32 のデザイン、11 言語 |

<a name="tour"></a>

## ひと回りツアー

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="テンプレートを検索し、目標と階層を確認して新しい会社としてインポート" width="100%">
<p><b>テンプレートから</b><br>Paperclip のカタログ、Clipmart、エージェントとスキルのコレクション。チームの中身を確認してからインポート</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="ウィザード：名前と目的、テンプレートのエージェント、リストからもう 1 人、スキル、Paperclip のチェック" width="100%">
<p><b>自分のチーム</b><br>ウィザードがどのテンプレートのエージェントからでも会社を組み立て、育っていく組織図を表示し、作成前に Paperclip がチェック</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="タスクのために選んだ 3 人のエージェントを指示とともに並べて比較" width="100%">
<p><b>タスクにぴったりのエージェント</b><br>候補を最大 4 人選び、指示も含めて並べて比較</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="モデルを変更したチーム概要、スキルマトリックス、組織図付きの会社チェック" width="100%">
<p><b>チームをひと目で</b><br>全エージェントのモデル、状態、スキル、コストを 1 ページに。モデルをその場で変更し、マトリックスでスキルを付与し、会社チェックで弱点を見つける</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="組織図の横に結果を示す会社チェック" width="100%">
<p><b>会社チェック</b><br>決まったルールで、エラーのエージェント、一時停止中のエージェント、足りない能力、1 人のエージェントに偏ったコストを組織図の横に示します。<b>AI で評価 …</b> はさらに深く見ます。</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="歯車メニューでアクセントカラー、デザイン、配色、言語を変更" width="100%">
<p><b>自分好みに</b><br>アクセントカラー、32 のデザイン、ライトとダーク、11 言語を歯車から</p>
</td>
</tr>
</table>

<a name="install"></a>

## インストール

1. [最新リリース](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) からインストーラーをダウンロードして実行します。
2. **Paperclip Studio** を起動し、**ローカルで起動** を選ぶか、別の場所で動いている Paperclip に接続します。
3. チームから始めるなら **会社 → テンプレートから新しい会社を作成 …**、自分で組み立てるなら **会社 → 新しい会社 …** を選びます。

Windows 10 または 11、64 ビット。最初のローカル起動で Paperclip サーバー（約 530 MB）をダウンロードします。その後はアプリが自動で最新に保ちます。

<a name="faq"></a>

## よくある質問

<details>
<summary><b>これは Paperclip ですか？</b></summary>
<br>

いいえ。Paperclip のサーバーをそのまま動かし、Paperclip 自身の画面を表示します。会社、エージェント、タスクについては [Paperclip のドキュメント](https://docs.paperclip.ing/) を参照してください。

</details>

<details>
<summary><b>PaperclipDesk を使っています。何が変わりますか？</b></summary>
<br>

Paperclip Studio は PaperclipDesk の新しい名前です。PaperclipDesk 1.x は他のバージョンと同じように自動でこれに更新されます。Paperclip Studio が PaperclipDesk を置き換え、会社、接続、設定はそのまま引き継がれます。

</details>

<details>
<summary><b>データはどこに保存されますか？</b></summary>
<br>

ローカルでは `%APPDATA%\Paperclip`、またはリモートの接続先です。アンインストールでアプリが保存したものは削除され、更新ではすべて保持されます。

</details>

<details>
<summary><b>AI のアカウントは必要ですか？</b></summary>
<br>

エージェントにはアダプターが使うもの、たとえばサブスクリプション付きの Claude Code が必要です。アプリの AI アシスタントは任意です。あなたの Claude Code、または自分のキーで Google AI、Groq、OpenAI、Anthropic、Mistral を使えます。キーは Windows の資格情報マネージャーに保存されます。

</details>

<details>
<summary><b>データを収集しますか？</b></summary>
<br>

テレメトリーはありません。通信先はあなたの Paperclip、更新・サーバーパッケージ・テンプレートのための GitHub、そしてアシスタントをオンにしたときだけ AI です。送るのはページが先に見せた内容だけです。

</details>

<details>
<summary><b>うまくいかないときは？</b></summary>
<br>

| 表示される内容 | 対処 |
| --- | --- |
| ローカルの Paperclip を起動できませんでした | **歯車 → ログ** にサーバーの出力が表示されます。**再試行** でもう一度起動します。 |
| リモートが拒否された | メッセージに理由が表示されます。 |
| Paperclip が止まったように見える | **歯車 → 再読み込み**、次に **歯車 → ローカルサーバー … → 再起動**。 |
| 最初からやり直したい | バックアップをオンにして **歯車 → ローカルサーバー … → ローカルサーバーをリセット**。 |

解決しない場合は、ログの該当部分を添えて [issue を作成](https://github.com/T-AI-Labs/PaperclipStudio/issues) してください。

</details>

## コントリビュート

Rust、Node.js 24、Git でビルドします：`npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`。アーキテクチャとコードのルールは [CLAUDE.md](../../CLAUDE.md) にあります。

## ライセンス

[MIT](../../LICENSE.md)。Paperclip は別のプロジェクトで、同じく MIT です。Paperclip Studio はそのサーバーをそのまま動かし、Paperclip とは提携していません。アプリに含まれるライブラリは [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt) にあります。
