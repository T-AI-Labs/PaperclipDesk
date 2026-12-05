# Paperclip Studio company wizard test plan

## Application Overview

The company wizard ("Studio" -> "Neue Firma …") fills the shell window under the heading "Neue Firma" and has four steps shown as pills: "1. Grundlagen", "2. Team", "3. Skills", "4. Anlegen". Footer buttons: "Zurück" (from step 2 on) and "Weiter" (steps 1-3). It builds a draft (name, description, goals, agents with titles, bosses and skills) and at the end composes a company package and imports it as a NEW company into the local Paperclip. Close button "Schließen" at the top right; Escape also closes the page. Step 1: textbox "Name der neuen Firma" (placeholder "z. B. Northwind Labs"), textarea "Worum es geht", textarea "Ziele, eines pro Zeile", combobox of 16 catalog templates (default "Superpowers Dev Shop · 4 Agenten · 14 Skills"), button "Übernehmen", and a hint "Ein KI-Assistent kann die Firma aus einer Beschreibung vorschlagen. Einschalten im Zahnrad unter App → KI-Assistent." (the AI assistant box, Claude, is off in test data: do not test it). Step 2: "Team im Entwurf · N", search "Im Team suchen …", per-row inputs aria-label "Name" and "Titel", boss select "Berichtet an" (first option "Niemandem (Spitze)"), delete button "Entfernen", picker "Agent hinzufügen" with search "1084 Agenten aus Vorlagen und Sammlungen durchsuchen …" (click a row adds the agent), own-agent field aria-label "Eigener Agent" (placeholder "Eigener Agent, z. B. Support-Leitung") with button "Anlegen", and an "Organigramm" panel. Step 3: left list of agents ("wird ergänzt" marks the target, "Keine Skills"), select "Skills für", search "811 Skills aus Vorlagen und Sammlungen durchsuchen …", click a row toggles the skill. Step 4: summary "<name>", "<N> Agenten · <M> Skills", button "Prüfen", then "Paperclip kann die Firma so anlegen: N Agenten, M Skills.", a "KI der Agenten" table, optional "Zugangsdaten" fields, and button "Firma anlegen" ("Wird angelegt …" while running). On success the toast "Firma „<name>“ angelegt." appears and the wizard closes. Notes for implementers: (1) Do NOT take an aria snapshot of the whole page on steps 2 and 3: the tables hold 1084 and 811 rows (200 shown, button "200 weitere anzeigen"), and a full snapshot is slow and in exploration coincided with the session dying; scope locators narrowly (getByLabel, getByRole). (2) "Weiter" has to be matched with exact:true, otherwise "200 weitere anzeigen" also matches. (3) Network: "Prüfen" with only own agents needs no network; with any agent that comes from a template, "Prüfen" reads that template's files (companyTemplateFiles, took about 5 s in exploration, probably GitHub) and for collection agents/skills fetches from raw.githubusercontent.com; the tables of step 2/3 are built from bundled snapshots, but `live` collections may add entries from api.github.com when the page opens. (4) Check results through Paperclip's API from the Paperclip page: GET /api/companies and GET /api/companies/<id>/agents (the e2e helper `api(paperclip, path)`); Paperclip imports in the background and names the company before its agents are in, so poll for the agent count. After creating, the app moves Paperclip to the new company. (5) Every scenario starts from the seed state: local server running, one company from the template "AI Review Studio" in front, shell on the normal Paperclip view; open the wizard with menuitem "Studio" then menuitem "Neue Firma …" (exact match; "Neue Firma aus Vorlage …" is a different entry). Use unique company names per test (e.g. with Date.now()).

## Test Scenarios

### 1. Opening and basics step

**Seed:** `e2e/seed.spec.ts`

#### 1.1. Open the wizard from the Studio menu

**File:** `e2e/wizard/open.spec.ts`

**Steps:**
  1. Click menuitem 'Studio' in the menu bar, check the menu groups 'Firma aufbauen', 'Firma im Blick', 'In diese Firma laden'
    - expect: Entries 'Neue Firma …' and 'Neue Firma aus Vorlage …' are listed under 'Firma aufbauen'
  2. Click menuitem 'Neue Firma …'
    - expect: Heading 'Neue Firma' (level 1) and button 'Schließen' are visible
    - expect: Four pills '1. Grundlagen', '2. Team', '3. Skills', '4. Anlegen'; only '1. Grundlagen' is enabled
    - expect: 'Weiter' is disabled
    - expect: 'Name der neuen Firma' is empty with placeholder 'z. B. Northwind Labs'; 'Worum es geht' and 'Ziele, eines pro Zeile' are empty
    - expect: The combobox shows 'Superpowers Dev Shop · 4 Agenten · 14 Skills'
    - expect: Hint 'Ein KI-Assistent kann die Firma aus einer Beschreibung vorschlagen. Einschalten im Zahnrad unter App → KI-Assistent.' is shown; no assistant input is offered
    - expect: No '… Agenten im Entwurf.' line is shown
    - expect: Check: no new company exists yet in GET /api/companies (still only the seed company). Needs network: no.

#### 1.2. Template combobox lists the catalog sorted by stars

**File:** `e2e/wizard/template-list.spec.ts`

**Steps:**
  1. Open the wizard and click the template combobox
    - expect: A listbox with 16 options, each 'Name · N Agenten · M Skills', first (selected) 'Superpowers Dev Shop · 4 Agenten · 14 Skills', then 'Agency Agents · 167 Agenten · 0 Skills', 'GStack · 5 Agenten · 27 Skills', 'K-Dense Science Lab · 54 Agenten · 177 Skills', 'Donchitos Game Studio · 49 Agenten · 37 Skills', 'Product Compass Consulting · 48 Agenten · 65 Skills', 'MiniMax Studio · 5 Agenten · 10 Skills', 'Fullstack Forge · 49 Agenten · 66 Skills', 'Trail of Bits Security · 28 Agenten · 35 Skills', 'ClawTeam Capital', 'ClawTeam Engineering', 'ClawTeam Research Lab', 'RedOak Review', 'TÂCHES Creative', 'AgentSys Engineering', 'Aeon Intelligence' (options may change when the catalog snapshot is refreshed: assert the count and the first entry, not every label)
  2. Pick 'GStack · 5 Agenten · 27 Skills'
    - expect: The combobox shows the picked template; the draft is unchanged (no 'Agenten im Entwurf.' line) until 'Übernehmen' is clicked. Needs network: no.

### 2. Validation and step gating

**Seed:** `e2e/seed.spec.ts`

#### 2.1. Empty or whitespace-only name blocks 'Weiter' and the later steps

**File:** `e2e/wizard/name-required.spec.ts`

**Steps:**
  1. Open the wizard; leave the name empty
    - expect: 'Weiter' disabled, pills 2-4 disabled
  2. Fill 'Name der neuen Firma' with three spaces '   '
    - expect: 'Weiter' stays disabled and '2. Team' stays disabled (name is trimmed)
  3. Fill 'Wizard Probe'
    - expect: 'Weiter' and '2. Team' become enabled; '3. Skills' and '4. Anlegen' stay disabled because the draft has no agents
  4. Clear the name again
    - expect: 'Weiter' and '2. Team' are disabled again. Needs network: no.

#### 2.2. Empty team keeps steps 3 and 4 unreachable

**File:** `e2e/wizard/no-agents.spec.ts`

**Steps:**
  1. Open the wizard, enter a name, click 'Weiter'
    - expect: Step 2: 'Team im Entwurf · 0', empty-state text 'Noch keine Agenten. Füge unten welche hinzu oder übernimm im ersten Schritt eine Vorlage.'
    - expect: Organigramm shows 'Erscheint, sobald Agenten da sind.'
    - expect: 'Weiter' is disabled and pills '3. Skills' and '4. Anlegen' are disabled
    - expect: 'Zurück' is visible
  2. Add one own agent (see the own-agent scenario), then remove it with 'Entfernen'
    - expect: 'Weiter' enabled while one agent exists, disabled again after removal. Needs network: no.

#### 2.3. Own agent field: empty input and Enter

**File:** `e2e/wizard/own-agent-validation.spec.ts`

**Steps:**
  1. On step 2 leave 'Eigener Agent' empty
    - expect: The 'Anlegen' button next to it is disabled
  2. Type spaces only and press Enter
    - expect: No agent is added; 'Team im Entwurf · 0'
  3. Type '  Support-Leitung  ' and press Enter
    - expect: One agent 'Support-Leitung' (trimmed) with origin 'eigener Agent', 0 skills, top of the company ('Niemandem (Spitze)'); the field is cleared. Needs network: no.

### 3. Happy paths

**Seed:** `e2e/seed.spec.ts`

#### 3.1. Create a company with own agents only (offline happy path)

**File:** `e2e/wizard/create-own-agents.spec.ts`

**Steps:**
  1. Open the wizard; fill name '<unique>' and description 'Test description', goals 'Goal one' newline 'Goal two'
    - expect: Fields keep their values
  2. Click 'Weiter'; add own agents 'Support-Leitung' and 'Analyst' via 'Eigener Agent' + Enter
    - expect: 'Team im Entwurf · 2'; the first agent is the top, the second reports to the first (boss select shows the first agent's name); Organigramm shows both
  3. Click 'Weiter' (step 3)
    - expect: Left list shows both agents with 'Keine Skills'; first agent has the marker 'wird ergänzt'; 'Skills für' select shows the first agent; search placeholder '811 Skills aus Vorlagen und Sammlungen durchsuchen …'
  4. Click 'Weiter' (step 4)
    - expect: Name, description, '2 Agenten · 0 Skills' (no 'aus …' suffix) and button 'Prüfen'; no 'Weiter' button
  5. Click 'Prüfen'
    - expect: Within a few seconds: 'Paperclip kann die Firma so anlegen: 2 Agenten, 0 Skills.'
    - expect: Section 'KI der Agenten' lists both agents with default 'Claude Code' / 'Claude Opus 5.5'
    - expect: Button 'Firma anlegen' is enabled; the 'Prüfen' button is gone
  6. Click 'Firma anlegen'
    - expect: Wizard closes within a few seconds; toast 'Firma „<unique>“ angelegt.' (also in the bell)
    - expect: Check via API: GET /api/companies contains the company '<unique>'; polling GET /api/companies/<id>/agents yields 2 agents named 'Support-Leitung' and 'Analyst'; the company description equals 'Test description'
    - expect: Paperclip in front is now the new company. Needs network: no (own agents only).

#### 3.2. Create a company from a catalog template (network)

**File:** `e2e/wizard/create-from-template.spec.ts`

**Steps:**
  1. Open the wizard, fill the name '<unique>', leave the combobox on 'Superpowers Dev Shop · 4 Agenten · 14 Skills', click 'Übernehmen'
    - expect: Line '4 Agenten im Entwurf.' appears
    - expect: 'Worum es geht' is filled with 'A disciplined software development company powered by the Superpowers workflow — brainstorm, plan, build with TDD, review, and ship'
    - expect: 'Ziele, eines pro Zeile' is filled with three goals (starting 'Build software through disciplined, test-driven development')
    - expect: Pills 2-4 are enabled
  2. Click 'Weiter'
    - expect: 'Team im Entwurf · 4': CEO, Code Reviewer, Lead Engineer, Release Engineer, origin 'Superpowers Dev Shop'; one agent has 'Niemandem (Spitze)' (CEO), the others report to someone
  3. Click 'Weiter' twice to step 4, click 'Prüfen'
    - expect: Summary '4 Agenten · 13 Skills · aus Superpowers Dev Shop' style line (skills count is the number of distinct skills in use)
    - expect: Progress text 'Liest Superpowers Dev Shop …' then 'Paperclip prüft die Firma …' (about 5 s)
    - expect: 'Paperclip kann die Firma so anlegen: 4 Agenten, N Skills.'
  4. Click 'Firma anlegen'
    - expect: Toast 'Firma „<unique>“ angelegt.'; wizard closes
    - expect: Check via API: company exists, 4 agents (poll), skills present in GET /api/companies/<id>/skills; reporting lines match the table. Needs network: YES (template files).

### 4. Going back and forth

**Seed:** `e2e/seed.spec.ts`

#### 4.1. Draft survives Zurück / Weiter and clicking the step pills

**File:** `e2e/wizard/back-and-forth.spec.ts`

**Steps:**
  1. Open the wizard, fill name and description, click 'Übernehmen' (4 agents), 'Weiter', rename the first agent via the 'Name' input to 'Chief Renamed', 'Weiter' to step 3, 'Weiter' to step 4
    - expect: Step 4 header shows the name and '4 Agenten'
  2. Click 'Zurück' three times
    - expect: Step 1 shows the same name, description, goals and '4 Agenten im Entwurf.'
  3. Click pill '4. Anlegen' directly, then pill '2. Team'
    - expect: Pills jump between steps without 'Weiter'; step 2 still shows 'Chief Renamed'. Needs network: no.

#### 4.2. Editing after 'Prüfen' invalidates the check

**File:** `e2e/wizard/recheck-after-edit.spec.ts`

**Steps:**
  1. Build a draft with one own agent, go to step 4 and click 'Prüfen' until 'Firma anlegen' appears
    - expect: Check passes
  2. Click 'Zurück' twice, add a second own agent 'Extra', return to step 4
    - expect: 'Prüfen' is offered again (the previous check belongs to the old draft); summary says '2 Agenten · 0 Skills'; 'Firma anlegen' is not shown until 'Prüfen' passes again
  3. Click 'Prüfen' and 'Firma anlegen'
    - expect: API shows 2 agents. Needs network: no.

#### 4.3. Closing and reopening gives an empty wizard

**File:** `e2e/wizard/reopen-empty.spec.ts`

**Steps:**
  1. Open the wizard, enter a name, add an own agent, close with 'Schließen'
    - expect: Wizard closes, Paperclip view returns
  2. Open the wizard again
    - expect: All fields empty, step 1, pills 2-4 disabled (draft was discarded). Needs network: no.

### 5. Team step (agents)

**Seed:** `e2e/seed.spec.ts`

#### 5.1. Own agent: duplicate names are allowed and get unique slugs

**File:** `e2e/wizard/own-agent-duplicates.spec.ts`

**Steps:**
  1. Step 2: add 'Support-Leitung' twice via 'Eigener Agent' + Enter
    - expect: 'Team im Entwurf · 2' with two rows named 'Support-Leitung' (slugs support-leitung and support-leitung-2 internally)
  2. Add an agent named '!!!' (only symbols)
    - expect: It is accepted (slug falls back to 'agent')
  3. Go to step 4, 'Prüfen', 'Firma anlegen'
    - expect: API shows 3 agents; Paperclip accepts them without error (documented behaviour: duplicate names are not rejected). Needs network: no.

#### 5.2. Edit name, title and boss of draft agents

**File:** `e2e/wizard/team-edit.spec.ts`

**Steps:**
  1. Add three own agents A, B, C; set the 'Titel' input of B to 'Head of Ops'
    - expect: Title is kept; the Organigramm shows it
  2. Open the 'Berichtet an' select of A
    - expect: Options: 'Niemandem (Spitze)' plus B and C but not A itself
  3. Make A report to B (B reports to A already is impossible): open the select of B and check A is listed only if A is not below B
    - expect: No cycle can be created: agents below the edited agent are not offered as bosses
  4. Clear the 'Name' of C
    - expect: Row stays; elsewhere (boss selects, step 3, Organigramm) C shows by its slug instead of an empty label. Needs network: no.

#### 5.3. Remove an agent re-parents its reports

**File:** `e2e/wizard/team-remove.spec.ts`

**Steps:**
  1. Add own agents A (top), B (reports to A), C (reports to A); set C's boss to B; click 'Entfernen' on B
    - expect: 'Team im Entwurf · 2'; C now reports to A (B's boss)
  2. Remove A (the top)
    - expect: C becomes top ('Niemandem (Spitze)'). Removing all agents shows 'Noch keine Agenten. …' again. Needs network: no.

#### 5.4. Search and filters in the team table

**File:** `e2e/wizard/team-filter.spec.ts`

**Steps:**
  1. Click 'Übernehmen' on step 1 for the default template, go to step 2, type 'review' in 'Im Team suchen …'
    - expect: Counter shows '1 Einträge'-style count and only 'Code Reviewer' remains
  2. Clear search; open the filter 'Berichtet an' and choose 'Spitze', then 'Mit Vorgesetztem'
    - expect: Only the CEO for 'Spitze'; the other three for 'Mit Vorgesetztem'
  3. Use the 'Herkunft' filter
    - expect: Options list only origins in the draft ('Superpowers Dev Shop'). Needs network: no.

#### 5.5. Add agents from the picker (templates and collections)

**File:** `e2e/wizard/team-picker.spec.ts`

**Steps:**
  1. Step 2 with an own agent 'Boss' in the draft; search the picker 'Code Reviewer' and click a row
    - expect: Search label '… Agenten aus Vorlagen und Sammlungen durchsuchen …' shows e.g. '1084'; the clicked row gets a check mark (aria-label 'Im Entwurf'); 'Team im Entwurf · 2'; the new agent reports to the top agent 'Boss'; origin column shows its template name
  2. Click the same picker row again
    - expect: The agent is added a second time (no toggle), slug gets suffix -2 (documented behaviour)
  3. Use picker filter 'Entwurf' -> 'Noch nicht im Entwurf' / 'Im Entwurf'
    - expect: Rows are filtered accordingly; the table shows at most 200 rows with a button '200 weitere anzeigen' that reveals more. Needs network: no for the bundled snapshot (rows from `live` collections need network).

#### 5.6. Second template goes under the existing top

**File:** `e2e/wizard/two-templates.spec.ts`

**Steps:**
  1. On step 1 click 'Übernehmen' for the default template, pick 'GStack · 5 Agenten · 27 Skills' and click 'Übernehmen'
    - expect: '9 Agenten im Entwurf.'; description and goals stay those of the first template (only filled when empty)
  2. Step 2
    - expect: Only one agent is 'Niemandem (Spitze)' (the first template's CEO); the second template's top reports to it; slugs collide-free
  3. Click 'Übernehmen' twice on the same template
    - expect: Agents are duplicated without a warning ('8 Agenten im Entwurf.' after taking Superpowers twice; names appear twice, e.g. two 'CEO' rows). Needs network: no.

### 6. Skills step

**Seed:** `e2e/seed.spec.ts`

#### 6.1. Add and remove skills per agent

**File:** `e2e/wizard/skills.spec.ts`

**Steps:**
  1. Own agents 'A' and 'B' in the draft, go to step 3
    - expect: Both show 'Keine Skills'; target is A ('wird ergänzt')
  2. Click the first skill row in the table
    - expect: A gets a skill chip in the left list, 'Keine Skills' vanishes for A; the row shows a check (aria-label 'Hat der Agent')
  3. Click the same row again
    - expect: The skill is removed from A
  4. Click B's name in the left list or choose B in 'Skills für'; click a skill row
    - expect: 'wird ergänzt' moves to B; the skill is added to B only
  5. Click the chip's 'Entfernen' button (aria-label 'Entfernen') in the left list
    - expect: The skill chip disappears
  6. Use the filter 'Agent' -> 'Hat der Agent' / 'Hat der Agent noch nicht'
    - expect: Rows are filtered by the target agent. Needs network: no for selection; step 4 'Prüfen' reads the skill's files from GitHub (network yes) when a skill from a template or collection is selected.

#### 6.2. Template agents come with their skills

**File:** `e2e/wizard/skills-from-template.spec.ts`

**Steps:**
  1. Take the default template, go to step 3
    - expect: Agents show skill chips; the 'Agenten' column of the skill table counts agents of the template that use each skill
  2. Add one skill from another template to an agent, go to step 4 and 'Prüfen'
    - expect: Summary lists both templates in 'aus <A>, <B>'; check passes with the combined skill count. Needs network: YES.
  3. 'Firma anlegen'
    - expect: API: GET /api/companies/<id>/skills includes the extra skill. Needs network: YES.

### 7. Create step edge cases

**Seed:** `e2e/seed.spec.ts`

#### 7.1. Duplicate company name is not rejected

**File:** `e2e/wizard/duplicate-name.spec.ts`

**Steps:**
  1. Create a company named '<unique>' with one own agent through the whole wizard
    - expect: Company created
  2. Run the wizard again with the very same name '<unique>' and one own agent
    - expect: Observed in exploration: no error; GET /api/companies lists two companies with the identical name '<unique>'. The test should assert the current behaviour (two companies) and be flagged, or be turned into an expectation of an error if the app is fixed. Needs network: no.

#### 7.2. Name that cannot be slugified (symbols, very long, umlauts)

**File:** `e2e/wizard/odd-names.spec.ts`

**Steps:**
  1. Create companies named 'Büro Ärger ÖÜ', '!!!' and a 200-character name, each with one own agent
    - expect: Each passes 'Prüfen' or shows a readable destructive alert (role alert); none ends in a blank page. If created, the name in GET /api/companies is the typed name (trimmed). '!!!' falls back to the slug 'company'. Needs network: no.

#### 7.3. Prüfen shows errors from Paperclip

**File:** `e2e/wizard/check-error.spec.ts`

**Steps:**
  1. Not directly reproducible with valid input; stop the local server (Lokal chip) before 'Prüfen' on step 4 of an own-agent draft
    - expect: The step offers the NeedsPaperclip start prompt or an error alert; 'Firma anlegen' is not available until the check passes. Mark as optional / flaky.

#### 7.4. Buttons are locked while creating

**File:** `e2e/wizard/creating-state.spec.ts`

**Steps:**
  1. Use a template with several agents (e.g. default), step 4, 'Prüfen', 'Firma anlegen'
    - expect: Button shows 'Wird angelegt …' with a spinner and is disabled; text 'Große Vorlagen brauchen einige Minuten.' appears; clicking it again does not create a second company
    - expect: After completion exactly one company with that name exists. Needs network: YES.

### 8. Cancelling

**Seed:** `e2e/seed.spec.ts`

#### 8.1. Close with 'Schließen' creates nothing

**File:** `e2e/wizard/cancel-close.spec.ts`

**Steps:**
  1. Open the wizard, enter a name, 'Übernehmen' the default template, go to step 4
    - expect: Draft complete
  2. Click 'Schließen'
    - expect: Wizard closes immediately without a confirmation dialog (draft is discarded silently - note for the team)
    - expect: Check: GET /api/companies has no company with that name; the seed company is still in front. Needs network: no.

#### 8.2. Escape closes the wizard

**File:** `e2e/wizard/cancel-escape.spec.ts`

**Steps:**
  1. Open the wizard, enter a name, press Escape with focus in the page (not in an open select)
    - expect: The wizard closes (App.tsx closes full-window pages on Escape); when the template combobox list is open, the first Escape only closes the list. Exploration note: sending Escape while the combobox was open ended the CDP session once; verify carefully. Needs network: no.

#### 8.3. Switching to another app page or menu entry while the wizard is open

**File:** `e2e/wizard/cancel-navigate.spec.ts`

**Steps:**
  1. With the wizard open and a draft, click menu 'Studio' -> 'Team-Übersicht'
    - expect: The wizard is replaced by the team overview page; reopening the wizard starts empty. No company is created. Needs network: no.

### 9. Not covered on purpose

**Seed:** `e2e/seed.spec.ts`

#### 9.1. AI assistant box (excluded, needs Claude)

**File:** `e2e/wizard/assistant.spec.ts`

**Steps:**
  1. Do not automate. With the assistant switched on, step 1 would show an input in the box at the top and a proposal would jump to step 2 'Team'. In the test data the assistant is off; the test only asserts the hint text 'Ein KI-Assistent kann die Firma aus einer Beschreibung vorschlagen. Einschalten im Zahnrad unter App → KI-Assistent.' (see 'Open the wizard from the Studio menu').
    - expect: Excluded from the suite
