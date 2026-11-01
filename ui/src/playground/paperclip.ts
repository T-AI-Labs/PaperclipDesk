import { useSyncExternalStore } from 'react'
import { load } from 'js-yaml'

import type { Addition, Attention, PackageFile, Team, TemplateAgent, TemplatePreview, TemplateSource } from '@/lib/client'
import { TEMPLATES } from '@/panels/catalog'

export type AgentStatus = 'running' | 'idle' | 'paused' | 'error'
export type IssueStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'blocked' | 'done'
export type Priority = 'critical' | 'high' | 'medium' | 'low'
export type ApprovalType = 'hire_agent' | 'approve_ceo_strategy' | 'request_board_approval' | 'budget_override_required'
export type Decision = 'approved' | 'rejected' | 'revision_requested'

export interface Agent {
  id: string
  name: string
  title: string | null
  reportsTo: string | null
  status: AgentStatus
  adapter: string
  model: string | null
  spentCents: number
  budgetCents: number
}

export interface Comment {
  author: string
  body: string
  at: string
}

export interface Issue {
  key: string
  title: string
  description: string
  status: IssueStatus
  priority: Priority
  assignee: string | null
  goal: string | null
  updatedAt: string
  comments: Comment[]
}

export interface Goal {
  id: string
  title: string
  owner: string | null
  progress: number
}

export interface Approval {
  id: string
  type: ApprovalType
  title: string
  summary: string
  recommendedAction: string
  risks: string[]
  requestedBy: string
  issue: string | null
  status: 'pending' | Decision
  decisionNote: string | null
  at: string
  /// The agent a `hire_agent` approval brings in once approved.
  hire?: Omit<Agent, 'id' | 'status' | 'spentCents'>
}

export interface Company {
  id: string
  prefix: string
  name: string
  description: string
  agents: Agent[]
  issues: Issue[]
  goals: Goal[]
  approvals: Approval[]
  activity: { at: string; text: string }[]
}

export type Dialog = 'new-issue' | 'search'

interface State {
  companies: Company[]
  current: string | null
  /// The page of the company in front, without its prefix: `issues`, `issues/PDS-14`, `approvals/…`.
  path: string
  dialog: Dialog | null
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const BOARD = 'Board'

const agent = (id: string, name: string, title: string, reportsTo: string | null, status: AgentStatus, model: string, spent: number, budget: number): Agent => ({
  id,
  name,
  title,
  reportsTo,
  status,
  adapter: 'claude_local',
  model,
  spentCents: spent,
  budgetCents: budget,
})

/// The company the review of the click dummy runs in: what the board sees once the CEO brings the result back.
function studio(): Company {
  return {
    id: 'studio',
    prefix: 'PDS',
    name: 'PaperclipDesk Studio',
    description: 'Builds the next version of PaperclipDesk, the Windows client for Paperclip.',
    agents: [
      agent('ada', 'Ada', 'CEO', null, 'running', 'claude-opus-5-5', 4120, 15000),
      agent('linus', 'Linus', 'CTO', 'ada', 'idle', 'claude-opus-5-5', 3380, 10000),
      agent('mira', 'Mira', 'Design Lead', 'ada', 'running', 'claude-sonnet-5-5', 2210, 8000),
      agent('kai', 'Kai', 'Engineer', 'linus', 'running', 'claude-sonnet-5-5', 5870, 8000),
      agent('noor', 'Noor', 'QA Engineer', 'linus', 'idle', 'claude-haiku-5-5', 640, 4000),
    ],
    goals: [
      { id: 'g1', title: 'Ship the next version of PaperclipDesk', owner: 'ada', progress: 45 },
      { id: 'g2', title: 'A click dummy the board can decide on', owner: 'mira', progress: 90 },
      { id: 'g3', title: 'Every import verified against a real Paperclip', owner: 'noor', progress: 30 },
    ],
    issues: [
      {
        key: 'PDS-14',
        title: 'Review the click dummy of the shell',
        description: 'Walk through every path of the playground — connect, wizard, templates, menus, bell — and agree on what goes into the next version.',
        status: 'in_review',
        priority: 'high',
        assignee: 'ada',
        goal: 'g2',
        updatedAt: ago(25),
        comments: [
          { author: 'mira', body: 'The menu bar reads well. "Neu" and "Gehe zu" should swap: people look for pages before they create things.', at: ago(190) },
          { author: 'linus', body: 'Swapping costs nothing in menu.rs. The wizard needs one more step for the GitHub token, see PDS-16.', at: ago(150) },
          { author: 'noor', body: 'Found two dead ends: the bell has no way back to the dashboard, and an empty company shows no first step.', at: ago(110) },
          { author: 'ada', body: 'Summary for the board is in the approval "Adopt the reviewed menu structure". Waiting for the decision before Kai starts.', at: ago(25) },
        ],
      },
      { key: 'PDS-15', title: 'Make the Paperclip stand-in clickable', description: 'Pages, issues and approvals behind the menu bar, so the review can follow a whole path.', status: 'done', priority: 'medium', assignee: 'kai', goal: 'g2', updatedAt: ago(300), comments: [] },
      { key: 'PDS-16', title: 'Wizard: pass the GitHub CLI token on import', description: 'The template page takes GH_TOKEN from `gh auth token`; the wizard does not yet.', status: 'todo', priority: 'medium', assignee: 'kai', goal: 'g1', updatedAt: ago(140), comments: [] },
      {
        key: 'PDS-17',
        title: 'Measure the server download in a release build',
        description: 'The app downloads the server package far slower than curl on the same line.',
        status: 'blocked',
        priority: 'high',
        assignee: 'linus',
        goal: 'g1',
        updatedAt: ago(2900),
        comments: [{ author: 'linus', body: 'Blocked: needs a signed release build, which only the board can start.', at: ago(2900) }],
      },
      { key: 'PDS-18', title: 'Show error toasts while Paperclip is in front', description: 'Today errors only reach the bell while Paperclip is the main view.', status: 'backlog', priority: 'low', assignee: 'mira', goal: 'g1', updatedAt: ago(4000), comments: [] },
      { key: 'PDS-19', title: 'Verify a real import of the YouTube template', description: 'Check that Paperclip takes over the three teams.', status: 'in_progress', priority: 'medium', assignee: 'noor', goal: 'g3', updatedAt: ago(60), comments: [] },
    ],
    approvals: [
      {
        id: 'a1',
        type: 'approve_ceo_strategy',
        title: 'Adopt the reviewed menu structure',
        summary: 'Design, engineering and QA walked through the click dummy. The menu bar stays, "Gehe zu" moves before "Neu", the bell gets a link to the dashboard and an empty company shows the wizard as its first step.',
        recommendedAction: 'Approve the three changes; Kai builds them in one branch off next, Noor verifies them in the playground before the merge.',
        risks: ['Users of the current version look for "Neu" in its old place.', 'The empty-company step needs a new text in all eleven languages.'],
        requestedBy: 'ada',
        issue: 'PDS-14',
        status: 'pending',
        decisionNote: null,
        at: ago(25),
      },
      {
        id: 'a2',
        type: 'hire_agent',
        title: 'Hire a technical writer',
        summary: 'Release notes and the eleven translations take Kai a day per version. A writer on Sonnet takes them over.',
        recommendedAction: 'Hire "Sam, Technical Writer", reporting to Mira, with a monthly budget of $30.',
        risks: ['Translations still need a native speaker to check them.'],
        requestedBy: 'ada',
        issue: null,
        status: 'pending',
        decisionNote: null,
        at: ago(400),
        hire: { name: 'Sam', title: 'Technical Writer', reportsTo: 'mira', adapter: 'claude_local', model: 'claude-sonnet-5-5', budgetCents: 3000 },
      },
      {
        id: 'a3',
        type: 'budget_override_required',
        title: 'Raise Kai\'s budget to $80',
        summary: 'Kai reached 70 % of the monthly budget with two weeks left.',
        recommendedAction: 'Raise the monthly budget from $50 to $80.',
        risks: [],
        requestedBy: 'linus',
        issue: null,
        status: 'approved',
        decisionNote: 'Fine for this month.',
        at: ago(5000),
      },
    ],
    activity: [
      { at: ago(25), text: 'Ada asked the board to approve "Adopt the reviewed menu structure"' },
      { at: ago(60), text: 'Noor started PDS-19' },
      { at: ago(110), text: 'Noor commented on PDS-14' },
      { at: ago(300), text: 'Kai finished PDS-15' },
    ],
  }
}

const ISSUE_TEMPLATES = ['Plan the first week', 'Write the working agreement of the team', 'Collect the open questions for the board']

/// A company as Paperclip shows it right after an import: every agent idle, the CEO with a first task.
function companyFrom(preview: TemplatePreview, name: string, taken: readonly Company[]): Company {
  const prefix = prefixFor(name, taken)
  const agents = preview.agents.map((known, index) => ({
    id: known.slug,
    name: known.name,
    title: known.title,
    reportsTo: known.reportsTo,
    status: (index === 0 ? 'running' : 'idle') as AgentStatus,
    adapter: known.adapterType ?? 'claude_local',
    model: known.model ?? null,
    spentCents: 0,
    budgetCents: 5000,
  }))
  const ceo = agents.find((known) => known.reportsTo === null) ?? agents[0]
  return {
    id: `${prefix.toLowerCase()}-${Date.now()}`,
    prefix,
    name,
    description: preview.description ?? '',
    agents,
    goals: [{ id: 'g1', title: preview.description ? preview.description.split(/[.—]/)[0] : `Get ${name} running`, owner: ceo?.id ?? null, progress: 0 }],
    issues: ceo ? ISSUE_TEMPLATES.map((title, index) => ({ key: `${prefix}-${index + 1}`, title, description: '', status: index === 0 ? 'in_progress' : 'todo', priority: 'medium', assignee: ceo.id, goal: 'g1', updatedAt: ago(index), comments: [] })) : [],
    approvals: [],
    activity: [{ at: ago(0), text: `${name} was imported with ${agents.length} agents` }],
  }
}

/// Paperclip's issue prefix: the initials of the name, three letters, not taken by another company.
function prefixFor(name: string, taken: readonly Company[]) {
  const letters = name.toUpperCase().replace(/[^A-Z ]/g, '')
  const words = letters.split(/\s+/).filter(Boolean)
  const base = (words.length >= 3 ? words.map((word) => word[0]).join('') : letters.replace(/\s/g, '')).slice(0, 3).padEnd(3, 'X')
  let prefix = base
  for (let n = 2; taken.some((company) => company.prefix === prefix); n += 1) prefix = `${base.slice(0, 2)}${n}`
  return prefix
}

function catalogPreview(id: string): TemplatePreview {
  const template = TEMPLATES.find((known) => known.id === id)
  return { name: template?.name ?? id, description: template?.description ?? null, agents: template?.agents ?? [], skills: template?.skills ?? [], inputs: template?.inputs ?? [], warnings: [], errors: [] }
}

type Fields = Record<string, unknown>
const frontMatter = (file: PackageFile | undefined): Fields => {
  if (typeof file !== 'string') return {}
  try {
    const fields = load(/^---\r?\n([\s\S]*?)\r?\n---/.exec(file)?.[1] ?? '')
    return fields && typeof fields === 'object' ? (fields as Fields) : {}
  } catch {
    return {}
  }
}
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/// Reads a package the way Paperclip's preview does, from the front matter of its `COMPANY.md`, agents and skills.
function inlinePreview(files: Record<string, PackageFile>): TemplatePreview {
  const company = frontMatter(files['COMPANY.md'])
  const inFolder = (folder: string, file: string) => Object.keys(files).filter((path) => new RegExp(`^${folder}/[^/]+/${file}$`).test(path)).sort()
  const agents = inFolder('agents', 'AGENTS.md').map((path): TemplateAgent => {
    const fields = frontMatter(files[path])
    const slug = path.split('/')[1]
    const reportsTo = text(fields.reportsTo)
    return { slug, name: text(fields.name) ?? slug, title: text(fields.title), reportsTo: reportsTo && /agents\/([^/]+)\//.exec(reportsTo)?.[1] || reportsTo, skills: Array.isArray(fields.skills) ? fields.skills.map(String) : [] }
  })
  const skills = inFolder('skills', 'SKILL.md').map((path) => {
    const fields = frontMatter(files[path])
    return { slug: path.split('/')[1], name: text(fields.name) ?? path.split('/')[1], description: text(fields.description) }
  })
  return { name: text(company.name), description: text(company.description), agents, skills, inputs: [], warnings: [], errors: agents.length === 0 && !files['COMPANY.md'] ? ['The package has no COMPANY.md.'] : [] }
}

export function preview(source: TemplateSource): TemplatePreview {
  if ('catalog' in source) return catalogPreview(source.catalog)
  if ('inline' in source) return inlinePreview(source.inline)
  const name = source.github.replace(/^https:\/\/github\.com\//, '').split('/').slice(0, 2).join('/')
  return { name, description: `A company package found on GitHub: ${name}.`, agents: [{ slug: 'ceo', name: 'CEO', title: 'Chief Executive Officer', reportsTo: null, skills: [] }], skills: [], inputs: [], warnings: [], errors: [] }
}

/// The files of a catalog template as the wizard reads them, built from the snapshot instead of fetched.
export function templateFiles(id: string): Record<string, PackageFile> {
  const template = TEMPLATES.find((known) => known.id === id)
  if (!template) return {}
  const lines = (fields: Fields) => Object.entries(fields).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n')
  const files: Record<string, PackageFile> = {}
  for (const known of template.agents) files[`agents/${known.slug}/AGENTS.md`] = `---\n${lines({ name: known.name, title: known.title, reportsTo: known.reportsTo, skills: known.skills })}\n---\n\nYou are the ${known.title ?? known.name} of ${template.name}.\n`
  for (const skill of template.skills) files[`skills/${skill.slug}/SKILL.md`] = `---\n${lines({ name: skill.name, description: skill.description })}\n---\n\n${skill.description ?? ''}\n`
  return files
}

let state: State = (() => {
  const seeded = [studio()]
  for (const id of ['aeon-intelligence', 'superpowers']) {
    const template = catalogPreview(id)
    seeded.push(companyFrom(template, template.name ?? id, seeded))
  }
  return { companies: seeded, current: seeded[0].id, path: 'dashboard', dialog: null }
})()

const listeners = new Set<() => void>()

function set(change: (current: State) => Partial<State>) {
  state = { ...state, ...change(state) }
  listeners.forEach((listener) => listener())
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const usePaperclip = () => useSyncExternalStore(subscribe, () => state)

export const current = (from: State = state) => from.companies.find((company) => company.id === from.current) ?? null

function changeCompany(change: (company: Company) => Partial<Company>) {
  set((now) => ({ companies: now.companies.map((company) => (company.id === now.current ? { ...company, ...change(company) } : company)) }))
}

const logged = (company: Company, text: string) => [{ at: ago(0), text }, ...company.activity]

/// Opens a path of Paperclip: `/PDS/issues`, `issues/PDS-14` on the company in front, or `/companies`.
export function navigate(path: string) {
  const [first = '', ...rest] = path.replace(/^\/+|\/+$/g, '').split('/')
  const company = state.companies.find((known) => known.prefix.toLowerCase() === first.toLowerCase())
  const page = (company ? rest : [first, ...rest]).filter(Boolean).join('/') || 'dashboard'
  set(() => ({ current: company?.id ?? state.current, path: page, dialog: null }))
}

export const selectCompany = (id: string) => set(() => ({ current: id, path: 'dashboard', dialog: null }))
export const openDialog = (dialog: Dialog | null) => set(() => ({ dialog }))

/// The path the address bar shows, prefix included.
export function addressOf() {
  const company = current()
  return company && state.path !== 'companies' ? `/${company.prefix}/${state.path}` : `/${state.path}`
}

export function createIssue(draft: { title: string; description: string; assignee: string | null; priority: Priority }) {
  const company = current()
  if (!company) return
  const number = Math.max(0, ...company.issues.map((issue) => Number(issue.key.split('-')[1]) || 0)) + 1
  const key = `${company.prefix}-${number}`
  changeCompany((now) => ({
    issues: [{ key, ...draft, status: 'todo', goal: null, updatedAt: ago(0), comments: [] }, ...now.issues],
    activity: logged(now, `The board created ${key}`),
  }))
  navigate(`issues/${key}`)
}

export function setIssueStatus(key: string, status: IssueStatus) {
  changeCompany((now) => ({ issues: now.issues.map((issue) => (issue.key === key ? { ...issue, status, updatedAt: ago(0) } : issue)), activity: logged(now, `The board moved ${key} to ${status.replace('_', ' ')}`) }))
}

export function addComment(key: string, body: string, author = BOARD) {
  changeCompany((now) => ({ issues: now.issues.map((issue) => (issue.key === key ? { ...issue, updatedAt: ago(0), comments: [...issue.comments, { author, body, at: ago(0) }] } : issue)) }))
}

const REPLIES: Record<Decision, (note: string) => { body: string; status: IssueStatus }> = {
  approved: (note) => ({ body: `The board approved${note ? `: "${note}"` : ''}. Handing the work to the team now.`, status: 'done' }),
  revision_requested: (note) => ({ body: `The board asks for a revision: "${note}". Reworking the proposal.`, status: 'in_progress' }),
  rejected: (note) => ({ body: `The board rejected the proposal${note ? `: "${note}"` : ''}. Stopping here.`, status: 'blocked' }),
}

/// The board's decision; the requester wakes up, answers on the issue and, for a hire, the new agent joins.
export function decide(id: string, decision: Decision, note: string) {
  const company = current()
  const approval = company?.approvals.find((known) => known.id === id)
  if (!company || !approval) return
  const reply = REPLIES[decision](note.trim())
  const hired: Agent[] = decision === 'approved' && approval.hire ? [{ ...approval.hire, id: approval.hire.name.toLowerCase(), status: 'idle', spentCents: 0 }] : []
  changeCompany((now) => ({
    approvals: now.approvals.map((known) => (known.id === id ? { ...known, status: decision, decisionNote: note.trim() || null } : known)),
    agents: [...now.agents, ...hired],
    issues: now.issues.map((issue) =>
      issue.key === approval.issue ? { ...issue, status: reply.status, updatedAt: ago(0), comments: [...issue.comments, { author: approval.requestedBy, body: reply.body, at: ago(0) }] } : issue,
    ),
    activity: logged(now, `The board ${decision.replace('_', ' ')} "${approval.title}"`),
  }))
}

export function hire(draft: { name: string; title: string; reportsTo: string | null; model: string | null }) {
  const id = `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now() % 1000}`
  changeCompany((now) => ({
    agents: [...now.agents, { id, ...draft, status: 'idle', adapter: 'claude_local', spentCents: 0, budgetCents: 5000 }],
    activity: logged(now, `The board hired ${draft.name}`),
  }))
  navigate('agents')
}

export function togglePaused(id: string) {
  changeCompany((now) => ({ agents: now.agents.map((known) => (known.id === id ? { ...known, status: known.status === 'paused' ? 'idle' : 'paused' } : known)) }))
}

export function updateCompany(change: { name: string; description: string }) {
  changeCompany((now) => ({ ...change, activity: logged(now, 'The board changed the company settings') }))
}

export function importCompany(source: TemplateSource, name: string) {
  const read = preview(source)
  const company = companyFrom(read, name.trim() || read.name || 'New company', state.companies)
  set((now) => ({ companies: [...now.companies, company], current: company.id, path: 'dashboard', dialog: null }))
}

/// What `add_to_company` does: the picked agents join, those whose boss stayed in the package under `boss`.
export function addToCompany(source: TemplateSource, addition: Addition) {
  const read = preview(source)
  const picked = read.agents.filter((known) => addition.agents.includes(known.slug))
  set((now) => ({
    current: addition.company,
    path: picked.length > 0 ? 'agents' : 'dashboard',
    companies: now.companies.map((company) => {
      if (company.id !== addition.company) return company
      const joined: Agent[] = picked.map((known) => ({
        id: company.agents.some((taken) => taken.id === known.slug) ? `${known.slug}-2` : known.slug,
        name: known.name,
        title: known.title,
        reportsTo: addition.tops.includes(known.slug) ? addition.boss : known.reportsTo,
        status: 'idle',
        adapter: known.adapterType ?? 'claude_local',
        model: known.model ?? null,
        spentCents: 0,
        budgetCents: 5000,
      }))
      const skills = addition.skillHolders.length > 0 ? `${read.skills.length} skills for ${addition.skillHolders.length} agents` : ''
      return { ...company, agents: [...company.agents, ...joined], activity: logged(company, joined.length > 0 ? `${joined.length} agents joined from ${read.name ?? 'a template'}` : `The board added ${skills}`) }
    }),
  }))
}

export function team(): Team | null {
  const company = current()
  return company && { id: company.id, name: company.name, agents: company.agents.map(({ id, name, title, reportsTo }) => ({ id, name, title, reportsTo })) }
}

export const menuCompanies = () => state.companies.map((company) => ({ id: company.id, name: company.name, current: company.id === state.current }))

/// Paperclip's inbox of the company in front: pending approvals first, then blocked issues.
export function attention(): Attention | null {
  const company = current()
  if (!company) return null
  const approvals = company.approvals
    .filter((approval) => approval.status === 'pending')
    .map((approval) => ({ id: approval.id, kind: 'approval', title: approval.title, why: `${company.agents.find((known) => known.id === approval.requestedBy)?.name ?? approval.requestedBy} asks for approval`, severity: 'high' as const, at: approval.at, href: `/${company.prefix}/approvals/${approval.id}` }))
  const blocked = company.issues
    .filter((issue) => issue.status === 'blocked')
    .map((issue) => ({ id: issue.key, kind: 'issue', title: issue.title, why: 'Blocked', severity: 'medium' as const, at: issue.updatedAt, href: `/${company.prefix}/issues/${issue.key}` }))
  const items = [...approvals, ...blocked]
  return { company: company.name, total: items.length, items }
}
