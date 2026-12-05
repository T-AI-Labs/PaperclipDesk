<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>为 <a href="https://github.com/paperclipai/paperclip">Paperclip</a> 的 AI 公司打造的工作室：几分钟搭建，专业运营。</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>下载</b></a> ·
  <a href="#why">为什么是桌面应用</a> ·
  <a href="#tour">导览</a> ·
  <a href="#faq">常见问题</a>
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
  <a href="README.ja.md">日本語</a> ·
  <b>中文</b>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="Paperclip Studio 窗口中的 Paperclip 仪表盘，Studio 菜单已打开" width="100%"></p>

Paperclip Studio 是 [Paperclip](https://github.com/paperclipai/paperclip) 的 Windows 应用：一键在你的电脑上运行 Paperclip，或连接到在别处运行的 Paperclip；围绕它的应用用现成的团队搭建公司，并时刻关注它们。

<a name="why"></a>

## 为什么是桌面应用

Paperclip 是一个在终端中启动、在浏览器标签页中使用的服务器。Paperclip Studio 把它变成一个应用，并补上把公司搭建好、让它持续运转所需的一切。

| | 浏览器标签页中的 Paperclip | Paperclip Studio 中的 Paperclip |
| --- | --- | --- |
| **启动** | 安装 Node.js，在终端中运行服务器 | 一键启动，含服务器和数据库 |
| **新公司** | 导入找到的软件包 | 模板、合集和向导，由 AI 提议团队 |
| **概览** | 逐个查看智能体 | 所有智能体的模型、状态、技能和费用集中在一页，另有公司检查 |
| **多个 Paperclip** | 每个服务器一个标签页，各自手动登录 | 本地和远程并排，各有独立会话 |
| **更新** | 手动 | 应用自动更新；服务器更新经过签名，并先做备份 |
| **体验** | 一个网站 | 菜单、快捷键、托盘图标、32 种设计、11 种语言 |

<a name="tour"></a>

## 快速导览

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="搜索模板，打开一个查看其目标和层级，并作为新公司导入" width="100%">
<p><b>从模板开始</b><br>Paperclip 目录、Clipmart 以及智能体和技能合集：先看团队的内容，再导入</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="向导：名称和用途、一个模板的智能体、从列表再加一个、技能以及 Paperclip 的检查" width="100%">
<p><b>你自己的团队</b><br>向导用任意模板的智能体组建公司，随着团队壮大实时显示组织架构图，并在创建前交由 Paperclip 检查</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="为一项任务挑选的三个智能体，连同指令并排比较" width="100%">
<p><b>适合任务的智能体</b><br>挑选最多四个候选者，并排比较，包括它们的指令</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="更改了模型的团队概览、技能矩阵，以及带组织架构图的公司检查" width="100%">
<p><b>团队一览</b><br>所有智能体的模型、状态、技能和费用集中在一页；直接更改模型，在矩阵中分配技能，让公司检查找出薄弱环节</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="组织结构图旁显示检查结果的公司检查" width="100%">
<p><b>公司检查</b><br>固定规则在组织结构图旁找出出错的智能体、已暂停的智能体、缺少的能力以及集中在单个智能体上的费用；<b>用 AI 评估 …</b> 会看得更深。</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="齿轮菜单更改强调色、设计、配色方案和语言" width="100%">
<p><b>随你所好</b><br>强调色、32 种设计、浅色或深色以及 11 种语言，都在齿轮菜单里</p>
</td>
</tr>
</table>

<a name="install"></a>

## 安装

1. 从[最新版本](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest)下载安装程序并运行。
2. 启动 **Paperclip Studio**，选择 **本地启动**，或连接到在别处运行的 Paperclip。
3. 想从现成团队开始，选择 **公司 → 从模板新建公司 …**；想自己组建，选择 **公司 → 新建公司 …**。

Windows 10 或 11，64 位。首次本地启动会下载 Paperclip 服务器，约 530 MB；之后应用会自动保持最新。

<a name="faq"></a>

## 常见问题

<details>
<summary><b>这就是 Paperclip 吗？</b></summary>
<br>

不是。它原样运行 Paperclip 自己的服务器，并显示 Paperclip 自己的界面；有关公司、智能体和任务的一切请见 [Paperclip 文档](https://docs.paperclip.ing/)。

</details>

<details>
<summary><b>我在用 PaperclipDesk，有什么变化？</b></summary>
<br>

Paperclip Studio 是它的新名字。PaperclipDesk 1.x 会像更新到任何其他版本一样自动更新到它：Paperclip Studio 会取代 PaperclipDesk，并保留你的公司、连接和设置。

</details>

<details>
<summary><b>我的数据存放在哪里？</b></summary>
<br>

本地位于 `%APPDATA%\Paperclip`，或位于你连接的远程服务器上。卸载会删除应用保存的内容；更新会保留一切。

</details>

<details>
<summary><b>需要 AI 账号吗？</b></summary>
<br>

你的智能体需要其适配器所用的服务，例如使用你订阅的 Claude Code。应用自带的 AI 助手是可选的：你的 Claude Code，或使用你自己密钥的 Google AI、Groq、OpenAI、Anthropic 或 Mistral，密钥保存在 Windows 凭据管理器中。

</details>

<details>
<summary><b>它会收集数据吗？</b></summary>
<br>

没有遥测。它只与你的 Paperclip 通信，与 GitHub 通信以获取更新、服务器包和模板；只有在你开启助手时才与 AI 通信，而且只发送页面事先展示给你的内容。

</details>

<details>
<summary><b>出了问题？</b></summary>
<br>

| 你看到的情况 | 怎么做 |
| --- | --- |
| 无法启动本地 Paperclip | **齿轮 → 日志** 显示服务器输出；**重试** 会再次启动它。 |
| 远程连接被拒绝 | 消息中会说明原因。 |
| Paperclip 看起来卡住了 | **齿轮 → 重新加载**，然后 **齿轮 → 本地服务器 … → 重新启动**。 |
| 想从头开始 | 保持备份开启，**齿轮 → 本地服务器 … → 重置本地服务器**。 |

仍未解决？请附上日志的相关部分[提交 issue](https://github.com/T-AI-Labs/PaperclipStudio/issues)。

</details>

## 参与贡献

使用 Rust、Node.js 24 和 Git 构建：`npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`。[CLAUDE.md](../../CLAUDE.md) 介绍了架构和代码规则。

## 许可证

[MIT](../../LICENSE.md)。Paperclip 是独立项目，同样采用 MIT；Paperclip Studio 原样运行其服务器，与其没有隶属关系。应用中使用的库列在 [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt) 中。
