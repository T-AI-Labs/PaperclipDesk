<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>Студия для ИИ-компаний <a href="https://github.com/paperclipai/paperclip">Paperclip</a>: запуск за минуты, профессиональное управление.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>Скачать</b></a> ·
  <a href="#why">Зачем приложение</a> ·
  <a href="#tour">Обзор</a> ·
  <a href="#faq">Вопросы и ответы</a>
</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.pt.md">Português</a> ·
  <b>Русский</b> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.zh.md">中文</a>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="Панель Paperclip в окне Paperclip Studio с открытым меню Studio" width="100%"></p>

Paperclip Studio — приложение Windows для [Paperclip](https://github.com/paperclipai/paperclip): одним щелчком оно запускает Paperclip на вашем ПК или подключает к Paperclip, который работает в другом месте, а приложение вокруг него собирает компании из готовых команд и следит за ними.

<a name="why"></a>

## Зачем настольное приложение

Paperclip — это сервер, который запускают в терминале и используют во вкладке браузера. Paperclip Studio превращает его в приложение и добавляет всё, что нужно, чтобы хорошо собрать компанию и поддерживать её работу.

| | Paperclip во вкладке браузера | Paperclip в Paperclip Studio |
| --- | --- | --- |
| **Запуск** | Установить Node.js, запустить сервер в терминале | Один клик, сервер и база данных включены |
| **Новая компания** | Импортировать найденный пакет | Шаблоны, коллекции и мастер с ИИ, который предлагает команду |
| **Обзор** | Агент за агентом | Модель, статус, навыки и стоимость каждого агента на одной странице, плюс проверка компании |
| **Несколько Paperclip** | Вкладка на каждый сервер, вход вручную | Локальный и удалённые рядом, у каждого своя сессия |
| **Обновления** | Вручную | Приложение обновляется само; подписанные обновления сервера с резервной копией |
| **Ощущение** | Веб-сайт | Меню, горячие клавиши, значок в трее, 32 дизайна, 11 языков |

<a name="tour"></a>

## Короткий обзор

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="Поиск шаблонов, открытие шаблона с целями и иерархией и импорт как новой компании" width="100%">
<p><b>Из шаблона</b><br>Каталог Paperclip, Clipmart и коллекции агентов и навыков: загляните внутрь команды, затем импортируйте её</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="Мастер: название и цель, агенты шаблона, ещё один из списка, навыки и проверка Paperclip" width="100%">
<p><b>Своя команда</b><br>Мастер собирает компанию из агентов любых шаблонов, показывает растущую оргструктуру и даёт Paperclip проверить её перед созданием</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="Три агента, выбранные для задачи и сравниваемые рядом с их инструкциями" width="100%">
<p><b>Нужный агент для задачи</b><br>Выберите до четырёх кандидатов и сравните их рядом, вместе с инструкциями</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="Обзор команды с изменённой моделью, матрица навыков и проверка компании с оргструктурой" width="100%">
<p><b>Команда как на ладони</b><br>Модель, статус, навыки и стоимость каждого агента на одной странице; меняйте модель на месте, раздавайте навыки в матрице, а проверка компании найдёт слабые места</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="Проверка компании с её находками рядом с оргструктурой" width="100%">
<p><b>Проверка компании</b><br>Фиксированные правила находят агентов с ошибками, приостановленных агентов, недостающие возможности и расходы, которые лежат на одном агенте, рядом с оргструктурой; <b>Оценить с ИИ …</b> идёт глубже.</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="Меню шестерёнки меняет акцентный цвет, дизайн, цветовую схему и язык" width="100%">
<p><b>По-вашему</b><br>Акцентный цвет, 32 дизайна, светлая или тёмная тема и 11 языков — в меню шестерёнки</p>
</td>
</tr>
</table>

<a name="install"></a>

## Установка

1. Скачайте установщик из [последнего релиза](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) и запустите его.
2. Запустите **Paperclip Studio** и выберите **Запустить локально** или подключитесь к Paperclip, который работает в другом месте.
3. **Компания → Новая компания из шаблона …**, чтобы начать с готовой команды, или **Компания → Новая компания …**, чтобы собрать свою.

Windows 10 или 11, 64 бит. Первый локальный запуск скачивает сервер Paperclip, около 530 МБ; дальше приложение обновляется само.

<a name="faq"></a>

## Вопросы и ответы

<details>
<summary><b>Это Paperclip?</b></summary>
<br>

Нет. Приложение запускает собственный сервер Paperclip без изменений и показывает собственный интерфейс Paperclip; всё о компаниях, агентах и задачах — в [документации Paperclip](https://docs.paperclip.ing/).

</details>

<details>
<summary><b>Я пользуюсь PaperclipDesk. Что меняется?</b></summary>
<br>

Paperclip Studio — его новое название. PaperclipDesk 1.x обновляется до него, как до любой другой версии: Paperclip Studio заменяет его и сохраняет ваши компании, подключения и настройки.

</details>

<details>
<summary><b>Где хранятся мои данные?</b></summary>
<br>

Локально в `%APPDATA%\Paperclip` или на удалённом сервере, к которому вы подключаетесь. Удаление стирает то, что сохранило приложение; обновления сохраняют всё.

</details>

<details>
<summary><b>Нужна ли учётная запись ИИ?</b></summary>
<br>

Агентам нужно то, что использует их адаптер, например Claude Code с вашей подпиской. ИИ-ассистент приложения необязателен: ваш Claude Code или Google AI, Groq, OpenAI, Anthropic или Mistral с вашим ключом, который хранится в диспетчере учётных данных Windows.

</details>

<details>
<summary><b>Собирает ли приложение данные?</b></summary>
<br>

Никакой телеметрии. Оно обращается к вашему Paperclip, к GitHub за обновлениями, пакетом сервера и шаблонами, а к ИИ — только если вы включили ассистента, и только с тем, что страница сначала показывает вам.

</details>

<details>
<summary><b>Что-то пошло не так?</b></summary>
<br>

| Что вы видите | Что делать |
| --- | --- |
| Не удалось запустить локальный Paperclip | **Шестерёнка → Журнал** показывает вывод сервера; **Повторить** запускает его снова. |
| Удалённый сервер отклонён | В сообщении указана причина. |
| Paperclip завис | **Шестерёнка → Перезагрузить**, затем **Шестерёнка → Локальный сервер … → Перезапустить**. |
| Хотите начать заново | **Шестерёнка → Локальный сервер … → Сбросить локальный сервер** с включённой резервной копией. |

Не помогло? [Откройте issue](https://github.com/T-AI-Labs/PaperclipStudio/issues) с нужной частью журнала.

</details>

## Участие

Сборка: Rust, Node.js 24 и Git: `npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`. [CLAUDE.md](../../CLAUDE.md) описывает архитектуру и правила кода.

## Лицензия

[MIT](../../LICENSE.md). Paperclip — отдельный проект, тоже под MIT; Paperclip Studio запускает его сервер без изменений и не связан с ним. Библиотеки приложения перечислены в [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt).
