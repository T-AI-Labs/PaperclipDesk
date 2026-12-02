import type { Menu, MenuEntry } from '@/lib/client'
import { hostText } from './host-texts'

/// Everything a menu variant may depend on.
export interface MenuContext {
  language: string
  connected: boolean
  companies: { id: string; name: string; current: boolean }[]
  /// The agents of the company in front.
  agents: { name: string; urlKey: string }[]
  remotes: { id: string; name: string; host: string; open: boolean }[]
  localOpen: boolean
}

export interface MenuVariant {
  label: string
  menus: (context: MenuContext) => Menu[]
  connection: (context: MenuContext) => MenuEntry[]
}

const item = (id: string, label: string, enabled = true): MenuEntry => ({ kind: 'item', id, label, enabled, checked: null })
const check = (id: string, label: string, checked: boolean): MenuEntry => ({ kind: 'item', id, label, enabled: true, checked })
const separator: MenuEntry = { kind: 'separator' }

/// The entries every variant builds its menus from, in the host's texts.
function parts({ language, connected, companies, agents }: MenuContext) {
  const text = (german: string) => hostText(language, german)
  const label = (german: string): MenuEntry => ({ kind: 'label', label: text(german) })
  const page = (path: string, german: string) => item(`paperclip.page.${path}`, text(german), connected)
  const inFront = companies.some((known) => known.current)
  const intoCurrent = (id: string, german: string) => item(id, text(german), inFront)
  const agent = ({ name, urlKey }: MenuContext['agents'][number]): MenuEntry => {
    const section = (path: string, german: string) => page(`agents/${urlKey}/${path}`, german)
    return {
      kind: 'submenu',
      label: name,
      entries: [section('overview', 'Übersicht'), section('instructions', 'Anweisungen'), section('skills', 'Skills'), separator, section('runtime', 'Laufzeit'), section('secrets', 'Secrets'), section('tools', 'Werkzeuge'), section('channels', 'Kanäle'), separator, section('permissions', 'Rechte'), section('api-keys', 'API-Schlüssel'), section('revisions', 'Versionen')],
    }
  }
  const agentsEntry: MenuEntry = agents.length > 0 ? { kind: 'submenu', label: text('Agenten'), entries: [page('agents', 'Alle Agenten'), separator, ...agents.map(agent)] } : page('agents', 'Agenten')
  return {
    text,
    label,
    page,
    newIssue: [item('paperclip.new_issue', text('Neue Aufgabe …'), connected), page('agents/new', 'Neuer Agent …')],
    search: item('paperclip.search', text('Suchen …'), connected),
    companyList: companies.length > 0 ? [...companies.map((company) => check(`company.${company.id}`, company.name, company.current)), separator] : [],
    manage: [page('companies', 'Firmen verwalten …'), page('company/settings', 'Firmeneinstellungen')],
    build: [item('shell.wizard', text('Neue Firma …')), item('shell.templates', text('Neue Firma aus Vorlage …'))],
    overview: [intoCurrent('shell.team', 'Team-Übersicht'), intoCurrent('shell.skill_matrix', 'Skill-Matrix'), intoCurrent('shell.company_check', 'Firmencheck'), intoCurrent('shell.company_review', 'Mit Claude bewerten …')],
    load: [intoCurrent('shell.merge', 'Vorlage …'), intoCurrent('shell.add_agents', 'Agent aus dem Katalog …'), intoCurrent('shell.find_agent', 'Agent für eine Aufgabe finden …'), intoCurrent('shell.add_skills', 'Skills hinzufügen …'), intoCurrent('shell.add_instructions', 'Anweisungen …'), intoCurrent('shell.compose', 'Mit Claude zusammenstellen …')],
    work: [label('Arbeit'), page('dashboard', 'Dashboard'), page('inbox', 'Posteingang'), page('issues', 'Aufgaben'), page('goals', 'Ziele')],
    team: [label('Team'), agentsEntry, page('approvals', 'Genehmigungen'), page('costs', 'Kosten')],
    help: [
      item('help.docs', text('Paperclip-Dokumentation')),
      item('help.report_issue', text('Problem melden …')),
      separator,
      { kind: 'submenu', label: text('Fehlersuche'), entries: [item('help.logs', text('Protokoll')), item('help.data_folder', text('Datenordner öffnen')), item('view.devtools', text('Entwicklertools'))] },
      separator,
      item('help.about', text('Über PaperclipDesk')),
    ] satisfies MenuEntry[],
  }
}

const connection = ({ language, remotes, localOpen }: MenuContext): MenuEntry[] => [
  check('connection.local', hostText(language, 'Lokal'), localOpen),
  ...remotes.map((remote) => check(`connection.recent.${remote.id}`, hostText(language, '{} (Remote: {})', remote.name, remote.host), remote.open)),
  separator,
  item('shell.connections', hostText(language, 'Remotes bearbeiten …')),
  item('connection.chooser', hostText(language, 'Remote-Verbindungen verwalten …')),
]

/// What src-tauri/src/menu.rs builds today; a variant to decide on gets a copy of it below and changes what it is about.
const current: MenuVariant = {
  label: 'Aktuell (menu.rs)',
  menus: (context) => {
    const p = parts(context)
    return [
      { label: p.text('Firma'), entries: [...p.companyList, ...p.manage, separator, ...p.build] },
      { label: p.text('Neu'), entries: [...p.newIssue, separator, p.search] },
      { label: p.text('Gehe zu'), entries: [...p.work, ...p.team] },
      { label: p.text('Desk'), entries: [p.label('Firma im Blick'), ...p.overview, p.label('In diese Firma laden'), ...p.load] },
      { label: p.text('Hilfe'), entries: p.help },
    ]
  },
  connection,
}

/// The menu bars to compare, by the id the playground's URL names them with.
export const MENU_VARIANTS: Record<string, MenuVariant> = { current }
