import type { Menu, MenuEntry, MenuPin } from '@/lib/client'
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
  pins: (context: MenuContext) => MenuPin[]
}

const item = (id: string, label: string, enabled = true): MenuEntry => ({ kind: 'item', id, label, enabled, checked: null })
const check = (id: string, label: string, checked: boolean): MenuEntry => ({ kind: 'item', id, label, enabled: true, checked })
const separator: MenuEntry = { kind: 'separator' }

/// What src-tauri/src/menu.rs builds today; a variant to decide on gets a copy of it below and changes what it is about.
const current: MenuVariant = {
  label: 'Aktuell (menu.rs)',
  menus: ({ language, connected, companies, agents }) => {
    const text = (german: string) => hostText(language, german)
    const page = (path: string, label: string) => item(`paperclip.page.${path}`, text(label), connected)
    const inFront = companies.find((known) => known.current)
    const create: MenuEntry[] = [item('paperclip.new_issue', text('Neue Aufgabe …'), connected), page('agents/new', 'Neuer Agent …'), separator, item('paperclip.search', text('Suchen …'), connected)]
    const desk: MenuEntry[] = [
      { kind: 'label', label: text('Firma aufbauen') },
      item('shell.wizard', text('Neue Firma …')),
      item('shell.templates', text('Neue Firma aus Vorlage …')),
      { kind: 'label', label: text('Firma im Blick') },
      item('shell.team', text('Team-Übersicht'), inFront !== undefined),
      item('shell.skill_matrix', text('Skill-Matrix'), inFront !== undefined),
      item('shell.company_check', text('Firmencheck'), inFront !== undefined),
      item('shell.company_review', text('Mit Claude bewerten …'), inFront !== undefined),
      { kind: 'label', label: text('In diese Firma laden') },
      item('shell.merge', text('Vorlage …'), inFront !== undefined),
      item('shell.add_agents', text('Agent aus dem Katalog …'), inFront !== undefined),
      item('shell.find_agent', text('Agent für eine Aufgabe finden …'), inFront !== undefined),
      item('shell.add_skills', text('Skills hinzufügen …'), inFront !== undefined),
      item('shell.add_instructions', text('Anweisungen …'), inFront !== undefined),
      item('shell.compose', text('Mit Claude zusammenstellen …'), inFront !== undefined),
    ]
    const agent = ({ name, urlKey }: MenuContext['agents'][number]): MenuEntry => {
      const section = (path: string, label: string) => page(`agents/${urlKey}/${path}`, label)
      return {
        kind: 'submenu',
        label: name,
        entries: [
          section('overview', 'Übersicht'),
          section('instructions', 'Anweisungen'),
          section('skills', 'Skills'),
          separator,
          section('runtime', 'Laufzeit'),
          section('secrets', 'Secrets'),
          section('tools', 'Werkzeuge'),
          section('channels', 'Kanäle'),
          separator,
          section('permissions', 'Rechte'),
          section('api-keys', 'API-Schlüssel'),
          section('revisions', 'Versionen'),
        ],
      }
    }
    const go: MenuEntry[] = [
      { kind: 'label', label: text('Arbeit') },
      page('dashboard', 'Dashboard'),
      page('inbox', 'Posteingang'),
      page('issues', 'Aufgaben'),
      page('goals', 'Ziele'),
      { kind: 'label', label: text('Team') },
      agents.length > 0 ? { kind: 'submenu', label: text('Agenten'), entries: [page('agents', 'Alle Agenten'), separator, ...agents.map(agent)] } : page('agents', 'Agenten'),
      page('approvals', 'Genehmigungen'),
      page('costs', 'Kosten'),
      { kind: 'label', label: text('Firma') },
      page('company/settings', 'Firmeneinstellungen'),
      page('companies', 'Firmen verwalten …'),
    ]
    const help: MenuEntry[] = [
      item('help.docs', text('Paperclip-Dokumentation')),
      item('help.report_issue', text('Problem melden …')),
      separator,
      { kind: 'submenu', label: text('Fehlersuche'), entries: [item('help.logs', text('Protokoll')), item('help.data_folder', text('Datenordner öffnen')), item('view.devtools', text('Entwicklertools'))] },
      separator,
      item('help.about', text('Über PaperclipDesk')),
    ]
    return [
      { label: text('Gehe zu'), entries: go },
      { label: text('Neu'), entries: create },
      { label: text('Desk'), entries: desk },
      { label: text('Hilfe'), entries: help },
    ]
  },
  pins: ({ language, companies }) => {
    const enabled = companies.some((known) => known.current)
    return [
      { id: 'shell.team', label: hostText(language, 'Team'), enabled },
      { id: 'shell.skill_matrix', label: hostText(language, 'Skill-Matrix'), enabled },
    ]
  },
  connection: ({ language, remotes, localOpen }) => [
    check('connection.local', hostText(language, 'Lokal'), localOpen),
    ...remotes.map((remote) => check(`connection.recent.${remote.id}`, hostText(language, '{} (Remote: {})', remote.name, remote.host), remote.open)),
    separator,
    item('shell.connections', hostText(language, 'Remotes bearbeiten …')),
    item('connection.chooser', hostText(language, 'Remote-Verbindungen verwalten …')),
  ],
}

/// The menu bars to compare, by the id the playground's URL names them with.
export const MENU_VARIANTS: Record<string, MenuVariant> = { current }
