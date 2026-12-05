# AI Review Studio

A company package for [Paperclip](https://github.com/paperclipai/paperclip): a German-language YouTube channel that publishes one in-depth video a week on the biggest AI product or feature of that week — tested hands-on against its rivals, rated on a fixed rubric, every claim sourced.

## The company

| Agent | Reports to | Team |
| --- | --- | --- |
| Showrunner (editor-in-chief) | the board | |
| Research Lead | Showrunner | Research |
| Trend Scout | Research Lead | Research |
| Test Lab Engineer | Research Lead | Research |
| Standards Editor | Showrunner | |
| Head of Production | Showrunner | Production |
| Scriptwriter | Head of Production | Production |
| Growth Lead | Showrunner | Growth |
| Packaging Designer | Growth Lead | Growth |

The Standards Editor reports to the Showrunner directly and to no production lead, so the fact check stays independent of the deadline.

## The board's part

The human who owns the channel is asked three times a week — the topic, the script, the final cut with its title and thumbnail — and records the narration and the demos unless synthetic narration is the agreed format. Nothing is published without the board's approval.

## Skills

The quality of the channel lives in its skills: `weekly-cycle`, `topic-scoring`, `review-rubric`, `board-briefing`, `source-standards`, `test-protocol`, `script-craft`, `fact-check`, `publishing-compliance`, `production-spec`, `packaging` and `analytics-retro`. They are meant to grow: the weekly retrospective turns what the channel learns into changes to them.

## Inputs

All agents run on Claude Code (`claude_local`); pick the model per agent at the import. `GH_TOKEN` is optional, for the Trend Scout to read GitHub releases; Paperclip Studio can take it from a signed-in GitHub CLI. Accounts for the products under test and for the YouTube channel are connected by the board, never created by the agents.

Made with [Paperclip Studio](https://github.com/T-AI-Labs/PaperclipStudio). MIT licence.
