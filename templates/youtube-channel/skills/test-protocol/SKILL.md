---
name: test-protocol
description: Use when testing AI products hands-on — how to design a fair, reproducible test, the standing task sets per category, what to log for every run, and how to keep the evidence
---

# Test protocol

## Principles

- **Fixed before run.** Write the protocol — tasks, inputs, settings, scoring — into `test-protocol.md` before the first run. After the first product has run, it does not change; a flaw found later is noted as a limit of the test.
- **Same conditions.** Every product gets the same tasks, the same inputs and its comparable plan. If a rival lacks a feature, it scores 0 there; we do not swap in another task.
- **Typical viewer.** Test on the plan and the settings a typical viewer would use, in German where the product offers it, from the EU.
- **Repeat.** Run every task three times where results vary, and report the spread, not the best run.
- **Blind where it can be.** When judging output quality, strip product names and judge the outputs in random order; record the scores before revealing which is which.

## Standing task sets

Keep them in `channel-playbook/task-sets/` and grow them over time; never replace a task, so scores stay comparable across episodes.

- **Assistants and models:** a German business email from bullet points; summarising a long German PDF with page references; a logic puzzle with a known answer; a coding task with tests; a question whose honest answer is "that is not known"; a request the product should refuse.
- **Image and video:** five fixed prompts — product photo, person with hands, text in the image, a German sign, a scene with three named objects — judged on prompt fidelity, artefacts and legible text.
- **Coding tools:** fix a failing test in a small repository; add a feature with tests; explain an unfamiliar codebase; each judged by tests passing and changes reviewed.
- **Voice and audio:** German text with names, numbers and an English term; a noisy recording to transcribe; judged on accuracy and naturalness.
- **Agents and automation:** a three-step web task with a known result; a task that must stop and ask; judged on success, steps and mistakes.

## What to log per run

Run id, date and time, product, version or model name, plan, settings, task, exact input, output (saved in `evidence/`), time to result, cost, success or failure, and the tester's notes. Screenshots for every failure.

## The demo

From the logged runs, pick the moments that show the result best — including at least one weakness of the featured product — and write them as `demo-script.md` with exact inputs, so the recording repeats what the test found.
