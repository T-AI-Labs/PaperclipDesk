<p align="center"><img src="../../assets/app-icon.png" alt="" width="96"></p>

<h1 align="center">Paperclip Studio</h1>

<p align="center"><em>O estúdio para as empresas de IA do <a href="https://github.com/paperclipai/paperclip">Paperclip</a>: montadas em minutos, geridas de forma profissional.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/PaperclipStudio/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fsrc-tauri%2Ftauri.conf.json&query=%24.version&style=flat-square&label=version" alt="Version"></a>
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2FPaperclipStudio%2Fmain%2Fpackage.json&query=%24.paperclip.server&style=flat-square&label=paperclip%20server" alt="Paperclip server"></a>
  <img src="https://img.shields.io/badge/status-beta-orange?style=flat-square" alt="Beta">
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 | 11">
  <a href="../../LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8a2be2?style=flat-square" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/PaperclipStudio/releases/latest"><b>Transferir</b></a> ·
  <a href="#why">Porquê uma app de desktop</a> ·
  <a href="#tour">Visita</a> ·
  <a href="#faq">Perguntas frequentes</a>
</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.it.md">Italiano</a> ·
  <b>Português</b> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.zh.md">中文</a>
</p>

<p align="center"><img src="../../assets/paperclip-studio.png" alt="O painel do Paperclip na janela do Paperclip Studio, com o menu Studio aberto" width="100%"></p>

O Paperclip Studio é a app Windows para o [Paperclip](https://github.com/paperclipai/paperclip): um clique executa o Paperclip no seu PC ou liga-o a um que corre noutro lugar, e a app à volta monta empresas a partir de equipas prontas e mantém-nas debaixo de olho.

<a name="why"></a>

## Porquê uma app de desktop

O Paperclip é um servidor que se inicia num terminal e se usa num separador do navegador. O Paperclip Studio transforma-o numa app e acrescenta o necessário para montar bem uma empresa e mantê-la a funcionar.

| | Paperclip num separador do navegador | Paperclip no Paperclip Studio |
| --- | --- | --- |
| **Início** | Instalar o Node.js, iniciar o servidor num terminal | Um clique, servidor e base de dados incluídos |
| **Nova empresa** | Importar um pacote encontrado | Modelos, coleções e um assistente, com uma IA que propõe a equipa |
| **Visão geral** | Agente a agente | Modelo, estado, skills e custo de cada agente numa página, e uma verificação da empresa |
| **Vários Paperclips** | Um separador por servidor, cada um com início de sessão manual | Local e remotos lado a lado, cada um com a sua sessão |
| **Atualizações** | À mão | A aplicação atualiza-se sozinha; atualizações assinadas do servidor com cópia de segurança prévia |
| **Sensação** | Um site | Menus, atalhos, ícone na área de notificação, 32 designs, 11 idiomas |

<a name="tour"></a>

## Uma visita

<table>
<tr>
<td width="50%" valign="top">
<img src="../../assets/templates.gif" alt="Pesquisar modelos, abrir um com os seus objetivos e hierarquia e importá-lo como nova empresa" width="100%">
<p><b>A partir de um modelo</b><br>O catálogo do Paperclip, o Clipmart e coleções de agentes e skills: veja uma equipa por dentro e depois importe-a</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/wizard.gif" alt="O assistente: nome e objetivo, os agentes de um modelo, mais um da lista, skills e a verificação do Paperclip" width="100%">
<p><b>A sua própria equipa</b><br>O assistente junta uma empresa com agentes de qualquer modelo, mostra o organograma à medida que cresce e deixa o Paperclip verificá-la antes de ser criada</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/find-agent.gif" alt="Três agentes escolhidos para uma tarefa e comparados lado a lado com as suas instruções" width="100%">
<p><b>O agente certo para uma tarefa</b><br>Escolha até quatro candidatos e compare-os lado a lado, com instruções</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/team.gif" alt="A vista da equipa com um modelo alterado, a matriz de skills e a verificação da empresa com o organograma" width="100%">
<p><b>A equipa num relance</b><br>Modelo, estado, skills e custo de cada agente numa página; mude um modelo no local, atribua skills na matriz e deixe a verificação da empresa encontrar os pontos fracos</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="../../assets/company-check.png" alt="A verificação da empresa com as suas conclusões ao lado do organograma" width="100%">
<p><b>Verificação da empresa</b><br>Regras fixas encontram agentes com erro, agentes em pausa, capacidades em falta e custos concentrados num só agente, ao lado do organograma; <b>Avaliar com IA …</b> vai mais fundo.</p>
</td>
<td width="50%" valign="top">
<img src="../../assets/settings.gif" alt="O menu da engrenagem a mudar a cor de destaque, o design, o esquema de cores e o idioma" width="100%">
<p><b>À sua maneira</b><br>Cor de destaque, 32 designs, claro ou escuro e 11 idiomas, a partir da engrenagem</p>
</td>
</tr>
</table>

<a name="install"></a>

## Instalação

1. Transfira o instalador da [versão mais recente](https://github.com/T-AI-Labs/PaperclipStudio/releases/latest) e execute-o.
2. Inicie o **Paperclip Studio** e escolha **Iniciar localmente**, ou ligue-se a um Paperclip que corre noutro lugar.
3. **Empresa → Nova empresa a partir de modelo …** para começar com uma equipa, ou **Empresa → Nova empresa …** para juntar a sua.

Windows 10 ou 11, 64 bits. O primeiro início local transfere o servidor do Paperclip, cerca de 530 MB; depois a aplicação mantém-se atualizada sozinha.

<a name="faq"></a>

## Perguntas frequentes

<details>
<summary><b>Isto é o Paperclip?</b></summary>
<br>

Não. Executa o próprio servidor do Paperclip sem alterações e mostra a própria interface do Paperclip; tudo sobre empresas, agentes e tarefas está na [documentação do Paperclip](https://docs.paperclip.ing/).

</details>

<details>
<summary><b>Uso o PaperclipDesk. O que muda?</b></summary>
<br>

Paperclip Studio é o seu novo nome. O PaperclipDesk 1.x atualiza-se para ele como para qualquer outra versão: o Paperclip Studio substitui-o e mantém as suas empresas, ligações e definições.

</details>

<details>
<summary><b>Onde ficam os meus dados?</b></summary>
<br>

Localmente em `%APPDATA%\Paperclip`, ou no servidor remoto a que se liga. Desinstalar remove o que a aplicação guardou; as atualizações mantêm tudo.

</details>

<details>
<summary><b>Preciso de uma conta de IA?</b></summary>
<br>

Os seus agentes precisam do que o respetivo adaptador usa, por exemplo o Claude Code com a sua subscrição. O assistente de IA da aplicação é opcional: o seu Claude Code, ou Google AI, Groq, OpenAI, Anthropic ou Mistral com a sua própria chave, guardada no gestor de credenciais do Windows.

</details>

<details>
<summary><b>Recolhe dados?</b></summary>
<br>

Sem telemetria. Fala com o seu Paperclip, com o GitHub para atualizações, o pacote do servidor e os modelos, e com uma IA apenas quando ativa o assistente, e só com o que a página lhe mostra antes.

</details>

<details>
<summary><b>Algo corre mal?</b></summary>
<br>

| O que vê | O que fazer |
| --- | --- |
| Não foi possível iniciar o Paperclip local | **Engrenagem → Registro** mostra a saída do servidor; **Tentar novamente** inicia-o outra vez. |
| Um remoto é recusado | A mensagem indica o motivo. |
| O Paperclip parece bloqueado | **Engrenagem → Recarregar**, depois **Engrenagem → Servidor local … → Reiniciar**. |
| Quer recomeçar do zero | **Engrenagem → Servidor local … → Repor servidor local**, com a cópia de segurança ativada. |

Continua sem funcionar? [Abra uma issue](https://github.com/T-AI-Labs/PaperclipStudio/issues) com a parte relevante do registo.

</details>

## Contribuir

Compila-se com Rust, Node.js 24 e Git: `npm ci`, `npm run prepare-server`, `npm run prepare-server-ui`, `npm run dev`. O [CLAUDE.md](../../CLAUDE.md) explica a arquitetura e as regras do código.

## Licença

[MIT](../../LICENSE.md). O Paperclip é um projeto separado, também MIT; o Paperclip Studio executa o seu servidor sem alterações e não lhe está afiliado. As bibliotecas da aplicação estão listadas em [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt).
