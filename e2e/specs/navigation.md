# Navigation "Gehe zu" and the address field

## Application Overview

The shell's menu "Gehe zu" lists Paperclip's pages; choosing one navigates the Paperclip webview and the shell's field "Adresse in Paperclip" shows Paperclip's path. The field also accepts typed paths and finds menu commands by typing. Fresh start: the local server runs, a company from a template is in front (prefix e.g. EE, path /EE/dashboard), the shell is in front. PREFIX below means the company's prefix read from the field.

## Test Scenarios

### 1. Gehe zu menu

**Seed:** `e2e/seed.spec.ts`

#### 1.1. Menu lists Paperclip's pages in order

**File:** `e2e/navigation.spec.ts`

**Steps:**
  1. Click the menuitem "Gehe zu" in the menubar
    - expect: Entries in order: Dashboard, Posteingang, Aufgaben, Ziele, Agenten, Genehmigungen, Kosten, Firmeneinstellungen, "Firmen verwalten …"
    - expect: Group labels Arbeit, Team, Firma are shown but are not menu items
    - expect: All entries are enabled
  2. Hover "Agenten"
    - expect: A submenu opens: "Alle Agenten", then one submenu per agent of the template (Research Lead, Packaging Designer, Trend Scout, Head of Production, Growth Lead, Standards Editor, Scriptwriter, Test Lab Engineer, Showrunner)

#### 1.2. Each page entry updates the address field

**File:** `e2e/navigation.spec.ts`

**Steps:**
  1. For each of Dashboard, Posteingang, Aufgaben, Ziele, Genehmigungen, Kosten, Firmeneinstellungen, Firmen verwalten …: open "Gehe zu", click the entry, wait ~1.5 s, read the value of textbox "Adresse in Paperclip"
    - expect: Values: /PREFIX/dashboard, /PREFIX/inbox/mine, /PREFIX/issues, /PREFIX/goals, /PREFIX/approvals/pending, /PREFIX/costs, /PREFIX/company/settings, /PREFIX/companies
    - expect: The menu closes after each choice
    - expect: Choosing the page already in front keeps the same path and shows no error

#### 1.3. Agent submenu opens overview, all-agents list and an agent section

**File:** `e2e/navigation.spec.ts`

**Steps:**
  1. Open "Gehe zu" > Agenten > Alle Agenten
    - expect: Field shows /PREFIX/agents/all
  2. Open "Gehe zu" > Agenten > Scriptwriter > Anweisungen
    - expect: Field shows /PREFIX/agents/scriptwriter/instructions
  3. Open "Gehe zu" > Agenten > Scriptwriter, inspect the sections
    - expect: Übersicht, Anweisungen, Skills, Laufzeit, Secrets, Werkzeuge, Kanäle, Rechte, API-Schlüssel, Versionen are listed

#### 1.4. Keyboard use of the Gehe zu menu

**File:** `e2e/navigation.spec.ts`

**Steps:**
  1. Focus menuitem "Gehe zu", press Enter, press ArrowDown twice, check the focused entry, press Enter
    - expect: The focused entry after two ArrowDown presses is Aufgaben (observed)
    - expect: The field shows /PREFIX/issues
  2. Focus "Gehe zu", press Enter, press ArrowRight, then Escape
    - expect: ArrowRight moves to the next menu (Neu)
    - expect: Escape closes the menu without navigating; the field is unchanged

### 2. Address field

**Seed:** `e2e/seed.spec.ts`

#### 2.1. Typing a path navigates Paperclip

**File:** `e2e/navigation.spec.ts`

**Steps:**
  1. Click the field, replace the text with /PREFIX/costs, press Enter
    - expect: No command list is shown while the text starts with / (or http(s)://)
    - expect: The field shows /PREFIX/costs and loses focus
  2. Type PREFIX/issues without leading slash and press Enter
    - expect: A slash is prepended; the field shows /PREFIX/issues
  3. Type /PREFIX/nonexistent and press Enter
    - expect: The field shows /PREFIX/nonexistent (Paperclip shows its own Not Found page; the shell shows no error toast - observed)

#### 2.2. Typing words finds menu commands; Enter and arrows run them

**File:** `e2e/navigation.spec.ts`

**Steps:**
  1. Click the field without typing and read listbox "Befehle"
    - expect: Non-submenu entries are listed with their menu as group: Dashboard ... Firmen verwalten … (Gehe zu), Neue Aufgabe …, Neuer Agent …, Suchen … (Neu), Neue Firma … (Studio) ...
    - expect: Agent submenu entries are not listed before typing
  2. Type kost
    - expect: Exactly one option, Kosten with group Gehe zu
  3. Press ArrowDown, then Enter
    - expect: Field shows /PREFIX/costs and the list closes
  4. Type agent
    - expect: Deep entries appear as "Agenten › Alle Agenten", "Agenten › Research Lead › Übersicht" ... (list is capped, 12 shown)
  5. Type SCRIPT (upper case) then clear and type xyzzy
    - expect: Matching is case-insensitive and finds Scriptwriter entries
    - expect: xyzzy shows "Keine Treffer"
  6. Press Escape while the list is open
    - expect: The field loses focus, the list closes, the field shows the current path again

### 3. Paperclip side

**Seed:** `e2e/seed-paperclip.spec.ts`

#### 3.1. Paperclip shows the page the menu promised

**File:** `e2e/navigation-paperclip.spec.ts`

**Steps:**
  1. With the paperclip fixture open each path from the menu: /PREFIX/dashboard, inbox, issues, goals, agents, approvals, costs, company/settings, companies, agents/scriptwriter/instructions
    - expect: Paperclip's UI is English. Observed: URL after load and h1/h2 and document title: dashboard -> /PREFIX/dashboard, heading Dashboard; inbox -> /PREFIX/inbox/mine, Inbox; issues -> /PREFIX/issues, Tasks; goals -> /PREFIX/goals, Goals; agents -> /PREFIX/agents/all, Agents; approvals -> /PREFIX/approvals/pending, Approvals; costs -> /PREFIX/costs, Costs; company/settings -> /PREFIX/company/settings, headings General, Deployment and auth; companies -> /PREFIX/companies, Organizations; agent instructions -> heading Scriptwriter and Instructions
    - expect: Document title has the form "<Page> • <company name> • Paperclip"
    - expect: The shell's field is expected to show the redirected path (inbox/mine, agents/all, approvals/pending)
  2. Open /PREFIX/nonexistent
    - expect: Heading Not Found, text Page not found: a path typed in the shell field can end here

## Observed while planning

- A path Paperclip does not know, typed into "Adresse in Paperclip", gives no hint in the shell: Paperclip shows its
  own "Not Found" page and the field keeps the typed path.
- The menu opens a moment after Enter on "Gehe zu"; a test has to wait for its entries before it presses arrows.
