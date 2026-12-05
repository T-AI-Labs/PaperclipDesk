<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>El estudio para las empresas de IA de <a href="https://github.com/paperclipai/paperclip">Paperclip</a>: montadas en minutos, dirigidas con profesionalidad.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>Descargar</b></a> ·
  <a href="#why">Por qué una app de escritorio</a> ·
  <a href="#tour">Recorrido</a> ·
  <a href="#faq">Preguntas frecuentes</a>
</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <b>Español</b> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.zh.md">中文</a>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="El panel de Paperclip en la ventana de Paperclip Studio, con el menú Studio abierto" width="100%"></p>

Paperclip Studio es la app de Windows para [Paperclip](https://github.com/paperclipai/paperclip): con un clic ejecuta Paperclip en tu PC o te conecta a uno que funciona en otro lugar, y la app que lo rodea monta empresas a partir de equipos listos y las vigila.

<a name="why"></a>

## Por qué una app de escritorio

Paperclip es un servidor que se inicia en una terminal y se usa en una pestaña del navegador. Paperclip Studio lo convierte en una app y añade lo necesario para montar bien una empresa y mantenerla en marcha.

| | Paperclip en una pestaña del navegador | Paperclip en Paperclip Studio |
| --- | --- | --- |
| **Inicio** | Instalar Node.js, arrancar el servidor en una terminal | Un clic, servidor y base de datos incluidos |
| **Nueva empresa** | Importar un paquete que encontraste | Plantillas, colecciones y un asistente, con una IA que propone el equipo |
| **Visión general** | Agente por agente | Modelo, estado, skills y coste de cada agente en una página, y una revisión de la empresa |
| **Varios Paperclip** | Una pestaña por servidor, cada una con su inicio de sesión manual | Local y remotos lado a lado, cada uno con su propia sesión |
| **Actualizaciones** | A mano | La app se actualiza sola; actualizaciones firmadas del servidor con copia de seguridad previa |
| **Sensación** | Un sitio web | Menús, atajos, icono en la bandeja, 32 diseños, 11 idiomas |

<a name="tour"></a>

## Un recorrido

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="Buscar plantillas, abrir una con sus objetivos y jerarquía e importarla como empresa nueva" width="100%">
<p><b>Desde una plantilla</b><br>El catálogo de Paperclip, Clipmart y colecciones de agentes y skills: mira dentro de un equipo y luego impórtalo</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="El asistente: nombre y propósito, los agentes de una plantilla, uno más de la lista, skills y la revisión de Paperclip" width="100%">
<p><b>Tu propio equipo</b><br>El asistente arma una empresa con agentes de cualquier plantilla, muestra el organigrama mientras crece y deja que Paperclip la revise antes de crearla</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="Tres agentes elegidos para una tarea y comparados lado a lado con sus instrucciones" width="100%">
<p><b>El agente adecuado para una tarea</b><br>Elige hasta cuatro candidatos y compáralos lado a lado, instrucciones incluidas</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="La vista del equipo con un modelo cambiado, la matriz de skills y la revisión de la empresa con el organigrama" width="100%">
<p><b>El equipo de un vistazo</b><br>Modelo, estado, skills y coste de cada agente en una página; cambia un modelo al momento, asigna skills en la matriz y deja que la revisión de la empresa encuentre los puntos débiles</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="La revisión de la empresa con sus hallazgos junto al organigrama" width="100%">
<p><b>Revisión de la empresa</b><br>Reglas fijas encuentran agentes con errores, agentes en pausa, capacidades que faltan y costes que recaen en un solo agente, junto al organigrama; <b>Evaluar con IA …</b> va más a fondo.</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="El menú del engranaje cambiando el color de acento, el diseño, el esquema de color y el idioma" width="100%">
<p><b>A tu manera</b><br>Color de acento, 32 diseños, claro u oscuro y 11 idiomas, desde el engranaje</p>
</td>
</tr>
</table>

<a name="install"></a>

## Instalación

1. Descarga el instalador de la [última versión](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) y ejecútalo.
2. Inicia **Paperclip Studio** y elige **Iniciar en local**, o conéctate a un Paperclip que funcione en otro lugar.
3. **Empresa → Nueva empresa desde plantilla …** para empezar con un equipo, o **Empresa → Nueva empresa …** para armar el tuyo.

Windows 10 u 11, 64 bits. El primer inicio local descarga el servidor de Paperclip, unos 530 MB; después la app se mantiene actualizada sola.

<a name="faq"></a>

## Preguntas frecuentes

<details>
<summary><b>¿Esto es Paperclip?</b></summary>
<br>

No. Ejecuta el propio servidor de Paperclip sin cambios y muestra la propia interfaz de Paperclip; todo sobre empresas, agentes y tareas está en la [documentación de Paperclip](https://docs.paperclip.ing/).

</details>

<details>
<summary><b>Uso PaperclipDesk. ¿Qué cambia?</b></summary>
<br>

Paperclip Studio es su nuevo nombre. PaperclipDesk 1.x se actualiza a él como a cualquier otra versión: Paperclip Studio lo reemplaza y conserva tus empresas, conexiones y ajustes.

</details>

<details>
<summary><b>¿Dónde están mis datos?</b></summary>
<br>

En local, en `%APPDATA%\Paperclip`, o en el remoto al que te conectes. Desinstalar elimina lo que guardó la app; las actualizaciones lo conservan todo.

</details>

<details>
<summary><b>¿Necesito una cuenta de IA?</b></summary>
<br>

Tus agentes necesitan lo que use su adaptador, por ejemplo Claude Code con tu suscripción. El asistente de IA de la app es opcional: tu Claude Code, o Google AI, Groq, OpenAI, Anthropic o Mistral con tu propia clave, guardada en el almacén de credenciales de Windows.

</details>

<details>
<summary><b>¿Recopila datos?</b></summary>
<br>

Sin telemetría. Habla con tu Paperclip, con GitHub para actualizaciones, el paquete del servidor y las plantillas, y con una IA solo cuando activas el asistente, y solo con lo que la página te muestra antes.

</details>

<details>
<summary><b>¿Algo va mal?</b></summary>
<br>

| Lo que ves | Qué hacer |
| --- | --- |
| No se pudo iniciar el Paperclip local | **Engranaje → Registro** muestra la salida del servidor; **Reintentar** lo inicia de nuevo. |
| Se rechaza un remoto | El mensaje indica el motivo. |
| Paperclip parece bloqueado | **Engranaje → Recargar**, después **Engranaje → Servidor local … → Reiniciar**. |
| Quieres empezar de cero | **Engranaje → Servidor local … → Restablecer servidor local**, con la copia de seguridad activada. |

¿Sigue sin funcionar? [Abre un issue](https://github.com/T-AI-Labs/PaperclipStudio/issues) con la parte relevante del registro.

</details>

## Contribuir

Se compila con Rust, Node.js 24 y Git: `npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`. [CLAUDE.md](../../CLAUDE.md) explica la arquitectura y las reglas del código.

## Licencia

[MIT](../../LICENSE.md). Paperclip es un proyecto independiente, también MIT; Paperclip Studio ejecuta su servidor sin cambios y no está afiliado a él. Las bibliotecas de la app figuran en [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt).
