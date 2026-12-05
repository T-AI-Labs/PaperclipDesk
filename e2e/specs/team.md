# Team overview

## Application Overview

The Team overview is opened by the button "Team" in the menu bar. It lists the agents of the company in front (template: 9 agents of a YouTube review studio, e.g. Research Lead, Packaging Designer, Trend Scout, Head of Production, Growth Lead, Standards Editor, Scriptwriter, Test Lab Engineer, Showrunner) with columns Agent, Modell, Status, Skills, Anweisungen, Letzter Lauf, Kosten im Monat. Already covered by company.spec.ts and not planned here: every agent listed, changing a model, giving/taking a skill in the matrix. Start state: fresh app, local server running, one template company in front.

## Test Scenarios

### 1. Team overview

**Seed:** `e2e/seed.spec.ts`

#### 1.1. Columns and cell contents of a fresh company

**File:** `e2e/team.spec.ts`

**Steps:**
  1. Click button "Team"
    - expect: Controls: textbox "Agenten durchsuchen", radios Liste and Skill-Matrix, combobox "Firma", buttons "Aktualisieren" and "Schließen"
    - expect: Column headers Agent, Modell, Status, Skills, Anweisungen, Letzter Lauf, Kosten im Monat; 9 body rows
  2. Read the first row (Growth Lead)
    - expect: Agent cell shows name and title (e.g. Packaging Designer / Title and Thumbnail Designer)
    - expect: Model combobox shows "Standard des Adapters" next to adapter Claude Code
    - expect: Status "Bereit"; skills as chips with "+N" overflow (paperclip, packaging, analytics-retro, +1)
    - expect: Instructions "Eine Datei"; last run "–"; monthly cost US$0.00

#### 1.2. Search the list

**File:** `e2e/team.spec.ts`

**Steps:**
  1. Type "lead" into "Agenten durchsuchen"
    - expect: Exactly Growth Lead and Research Lead remain
  2. Replace with "SCRIPT"
    - expect: Case-insensitive: Scriptwriter is listed. Observed: Head of Production is listed too, so search also matches skills or other fields (e.g. script-craft)
  3. Replace with "zzzz"
    - expect: Body shows "Keine Treffer"
  4. Clear the field
    - expect: All 9 rows return

#### 1.3. Sort by column

**File:** `e2e/team.spec.ts`

**Steps:**
  1. Click the header button "Agent" once, then twice, then three times, reading the agent names after each click
    - expect: Observed from the default (ascending by name): click 1 gives descending (Trend Scout ... Growth Lead), click 2 gives the unsorted original order (Research Lead, Packaging Designer, Trend Scout ...), click 3 gives ascending (Growth Lead ... Trend Scout)

#### 1.4. Filter by status

**File:** `e2e/team.spec.ts`

**Steps:**
  1. Click "Nach Status filtern"
    - expect: A list with the single status "Bereit" and count 9 is shown
  2. Pick "Bereit", close the popup with Escape
    - expect: All 9 rows stay (all agents are Bereit)
  3. Combine: pick Bereit and type "trend" in the search
    - expect: Only Trend Scout remains
  4. Unpick Bereit and clear search
    - expect: 9 rows

#### 1.5. Row opens details with instructions and a way into Paperclip

**File:** `e2e/team.spec.ts`

**Steps:**
  1. Click the Agent cell of Scriptwriter
    - expect: A dialog titled Scriptwriter with "Claude Code · Standard des Adapters" and tabs/sections Anweisungen, Skills, Fähigkeiten
    - expect: Instructions show file AGENTS.md and its text starting "You are the Scriptwriter of AI Review Studio"
    - expect: Buttons: AGENTS.md, "In Paperclip öffnen", Close (the close button label is English, observed)
  2. Click "In Paperclip öffnen"
    - expect: Dialog and Team page close; Paperclip is in front
    - expect: Field "Adresse in Paperclip" shows /PREFIX/agents/scriptwriter/instructions
  3. With the paperclip fixture check the page
    - expect: Paperclip title "Instructions • Scriptwriter • Agents • <company> • Paperclip", headings Scriptwriter and Instructions, text of the AGENTS.md visible (checked at /PREFIX/agents/scriptwriter/instructions on the Paperclip seed)

#### 1.6. Switch between Liste and Skill-Matrix

**File:** `e2e/team.spec.ts`

**Steps:**
  1. Click radio "Skill-Matrix"
    - expect: Radio is checked, list radio is not; search field is now "Skills durchsuchen"
    - expect: Columns: Agent, then one per skill with a count (e.g. agentmail 0, analytics-retro 1, board-briefing 1, fact-check 1, first-task 0, packaging 2, paperclip 9)
  2. Click radio "Liste"
    - expect: Back to the list with 9 rows and the search "Agenten durchsuchen"
  3. Click "Schließen"
    - expect: Team page closes; the radios are gone and Paperclip's page shows again
  4. Click button "Skill-Matrix" in the menu bar
    - expect: Opens directly in the matrix view

#### 1.7. Company combobox and refresh

**File:** `e2e/team.spec.ts`

**Steps:**
  1. Open Team, click combobox "Firma"
    - expect: Only the company in front is offered (one option, name starting "E2E")
  2. Press Escape, click "Aktualisieren"
    - expect: List is reloaded with the same 9 agents, no error toast

#### 1.8. Team page without a usable company

**File:** `e2e/team.spec.ts`

**Steps:**
  1. Open the Studio menu
    - expect: With a company in front "Team-Übersicht" and "Skill-Matrix" are enabled (they are disabled when no company is current; not reproduced here)
  2. Choose Studio > Team-Übersicht
    - expect: Same page as the button "Team"

## Observed while planning

- Sorting cycles through three states per column; the middle one is the list's own order.
- The search matches more than the name, e.g. skills: "SCRIPT" also lists Head of Production (script-craft).
- The details' close button was named "Close" for screen readers in every language; fixed.
- A fresh company's agents are all "Bereit", so the status filter cannot be checked for excluding anything without an
  agent in another status.
