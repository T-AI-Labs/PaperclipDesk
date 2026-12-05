<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>الاستوديو لشركات الذكاء الاصطناعي في <a href="https://github.com/paperclipai/paperclip">Paperclip</a>: تُنشأ في دقائق وتُدار باحترافية.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>تنزيل</b></a> ·
  <a href="#why">لماذا تطبيق سطح مكتب</a> ·
  <a href="#tour">جولة</a> ·
  <a href="#faq">الأسئلة الشائعة</a>
</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <b>العربية</b> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.zh.md">中文</a>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="لوحة Paperclip في نافذة Paperclip Studio مع قائمة Studio مفتوحة" width="100%"></p>

<div dir="rtl">

Paperclip Studio هو تطبيق Windows لـ [Paperclip](https://github.com/paperclipai/paperclip): بنقرة واحدة يشغّل Paperclip على جهازك أو يصلك بـ Paperclip يعمل في مكان آخر، والتطبيق من حوله يُعدّ الشركات من فرق جاهزة ويراقبها.

<a name="why"></a>

## لماذا تطبيق سطح مكتب

Paperclip خادم تشغّله في الطرفية وتستخدمه في علامة تبويب في المتصفح. يحوّله Paperclip Studio إلى تطبيق، ويضيف ما يلزم لإعداد شركة جيدًا وإبقائها تعمل.

| | Paperclip في علامة تبويب بالمتصفح | Paperclip في Paperclip Studio |
| --- | --- | --- |
| **البدء** | تثبيت Node.js وتشغيل الخادم في الطرفية | نقرة واحدة، الخادم وقاعدة البيانات مضمّنان |
| **شركة جديدة** | استيراد حزمة وجدتها | قوالب ومجموعات ومعالج، مع ذكاء اصطناعي يقترح الفريق |
| **نظرة عامة** | وكيلًا وكيلًا | نموذج كل وكيل وحالته ومهاراته وتكلفته في صفحة واحدة، مع فحص للشركة |
| **أكثر من Paperclip** | علامة تبويب لكل خادم، وتسجيل دخول يدوي لكل منها | المحلي والبعيدة جنبًا إلى جنب، لكل منها جلسته |
| **التحديثات** | يدويًا | التطبيق يحدّث نفسه؛ تحديثات موقّعة للخادم مع نسخة احتياطية أولًا |
| **الإحساس** | موقع ويب | قوائم واختصارات وأيقونة في شريط النظام و32 تصميمًا و11 لغة |

<a name="tour"></a>

## جولة سريعة

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="البحث في القوالب وفتح أحدها بأهدافه وتسلسله ثم استيراده كشركة جديدة" width="100%">
<p><b>من قالب</b><br>كتالوج Paperclip وClipmart ومجموعات الوكلاء والمهارات: اطّلع على الفريق من الداخل ثم استورده</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="المعالج: الاسم والغرض ووكلاء قالب ووكيل إضافي من القائمة والمهارات وفحص Paperclip" width="100%">
<p><b>فريقك الخاص</b><br>يجمع المعالج شركة من وكلاء أي قالب، ويعرض الهيكل التنظيمي وهو ينمو، ويدع Paperclip يفحصها قبل إنشائها</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="ثلاثة وكلاء مختارون لمهمة ومقارنون جنبًا إلى جنب مع تعليماتهم" width="100%">
<p><b>الوكيل المناسب للمهمة</b><br>اختر حتى أربعة مرشحين وقارن بينهم جنبًا إلى جنب مع تعليماتهم</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="نظرة الفريق مع تغيير نموذج، ومصفوفة المهارات، وفحص الشركة مع الهيكل التنظيمي" width="100%">
<p><b>الفريق في لمحة</b><br>نموذج كل وكيل وحالته ومهاراته وتكلفته في صفحة واحدة؛ غيّر النموذج في مكانه، وامنح المهارات في المصفوفة، ودع فحص الشركة يجد نقاط الضعف</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="فحص الشركة بنتائجه بجانب الهيكل التنظيمي" width="100%">
<p><b>فحص الشركة</b><br>قواعد ثابتة تجد الوكلاء المتعثرين والمتوقفين مؤقتًا والقدرات الناقصة والتكاليف التي يتحملها وكيل واحد، بجانب الهيكل التنظيمي؛ و<b>التقييم بالذكاء الاصطناعي …</b> يتعمق أكثر.</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="قائمة الترس تغيّر لون التمييز والتصميم ونظام الألوان واللغة" width="100%">
<p><b>على طريقتك</b><br>لون التمييز و32 تصميمًا وفاتح أو داكن و11 لغة، من قائمة الترس</p>
</td>
</tr>
</table>

<a name="install"></a>

## التثبيت

1. نزّل المثبّت من [أحدث إصدار](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) وشغّله.
2. شغّل **Paperclip Studio** واختر **التشغيل محليًا**، أو اتصل بـ Paperclip يعمل في مكان آخر.
3. **الشركة → شركة جديدة من قالب …** لتبدأ بفريق جاهز، أو **الشركة → شركة جديدة …** لتجمع فريقك.

يعمل على Windows 10 أو 11، 64 بت. يُنزّل أول تشغيل محلي خادم Paperclip، نحو 530 ميغابايت؛ بعد ذلك يُبقي التطبيق نفسه محدّثًا.

<a name="faq"></a>

## الأسئلة الشائعة

<details>
<summary><b>هل هذا Paperclip؟</b></summary>
<br>

لا. يشغّل التطبيق خادم Paperclip نفسه دون تغيير ويعرض واجهة Paperclip نفسها؛ كل ما يخص الشركات والوكلاء والمهام موجود في [توثيق Paperclip](https://docs.paperclip.ing/).

</details>

<details>
<summary><b>أستخدم PaperclipDesk. ما الذي يتغير؟</b></summary>
<br>

Paperclip Studio هو اسمه الجديد. يتحدّث PaperclipDesk 1.x إليه كما يتحدّث إلى أي إصدار آخر: يحل Paperclip Studio محله ويحتفظ بشركاتك واتصالاتك وإعداداتك.

</details>

<details>
<summary><b>أين تُحفظ بياناتي؟</b></summary>
<br>

محليًا في `%APPDATA%\Paperclip`، أو على الخادم البعيد الذي تتصل به. إلغاء التثبيت يزيل ما حفظه التطبيق؛ والتحديثات تحتفظ بكل شيء.

</details>

<details>
<summary><b>هل أحتاج إلى حساب ذكاء اصطناعي؟</b></summary>
<br>

يحتاج وكلاؤك إلى ما يستخدمه محوّلهم، مثل Claude Code باشتراكك. مساعد الذكاء الاصطناعي في التطبيق اختياري: Claude Code الخاص بك، أو Google AI أو Groq أو OpenAI أو Anthropic أو Mistral بمفتاحك الخاص، المحفوظ في مدير بيانات الاعتماد في Windows.

</details>

<details>
<summary><b>هل يجمع بيانات؟</b></summary>
<br>

لا قياس عن بُعد. يتواصل مع Paperclip الخاص بك، ومع GitHub للتحديثات وحزمة الخادم والقوالب، ومع ذكاء اصطناعي فقط عندما تشغّل المساعد، وبما تعرضه الصفحة عليك أولًا فقط.

</details>

<details>
<summary><b>حدثت مشكلة؟</b></summary>
<br>

| ما تراه | ما الذي تفعله |
| --- | --- |
| تعذّر تشغيل Paperclip المحلي | **الترس → السجل** يعرض مخرجات الخادم؛ و**إعادة المحاولة** يشغّله مرة أخرى. |
| رُفض خادم بعيد | الرسالة تذكر السبب. |
| Paperclip يبدو متوقفًا | **الترس → إعادة التحميل**، ثم **الترس → الخادم المحلي … → إعادة التشغيل**. |
| تريد البدء من جديد | **الترس → الخادم المحلي … → إعادة تعيين الخادم المحلي** مع تفعيل النسخة الاحتياطية. |

ما زالت المشكلة قائمة؟ [افتح issue](https://github.com/T-AI-Labs/PaperclipStudio/issues) مع الجزء المناسب من السجل.

</details>

## المساهمة

يُبنى باستخدام Rust وNode.js 24 وGit: `npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`. يشرح [CLAUDE.md](../../CLAUDE.md) البنية وقواعد الشيفرة.

## الترخيص

[MIT](../../LICENSE.md). ‏Paperclip مشروع مستقل، بترخيص MIT أيضًا؛ يشغّل Paperclip Studio خادمه دون تغيير ولا يتبع له. المكتبات المضمّنة في التطبيق مذكورة في [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt).

</div>
