import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Bot, Building2, CircleDollarSign, Gavel, Inbox, LayoutDashboard, ListTodo, Plus, Search, Target } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  type Agent,
  type AgentStatus,
  type Approval,
  type Company,
  type Decision,
  type IssueStatus,
  type Priority,
  addComment,
  attention,
  createIssue,
  current,
  decide,
  hire,
  navigate,
  openDialog,
  selectCompany,
  setIssueStatus,
  togglePaused,
  updateCompany,
  usePaperclip,
} from './paperclip'

const PAGES = [
  { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: 'inbox', label: 'Inbox', icon: Inbox },
  { path: 'issues', label: 'Issues', icon: ListTodo },
  { path: 'goals', label: 'Goals', icon: Target },
  { path: 'agents', label: 'Agents', icon: Bot },
  { path: 'approvals', label: 'Approvals', icon: Gavel },
  { path: 'costs', label: 'Costs', icon: CircleDollarSign },
]

const STATUSES: IssueStatus[] = ['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done']
const PRIORITIES: Priority[] = ['critical', 'high', 'medium', 'low']
const MODELS = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5']

const STATUS_TONE: Record<IssueStatus, string> = {
  backlog: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300',
  todo: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  in_progress: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  in_review: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  blocked: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  done: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
}

const AGENT_DOT: Record<AgentStatus, string> = { running: 'bg-emerald-500', idle: 'bg-neutral-400', paused: 'bg-amber-500', error: 'bg-red-500' }

const DECISION_TONE: Record<Approval['status'], string> = {
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  approved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  revision_requested: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
}

const TYPE_LABEL: Record<Approval['type'], string> = { hire_agent: 'Hire', approve_ceo_strategy: 'CEO strategy', request_board_approval: 'Board request', budget_override_required: 'Budget' }

const card = 'rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900'
const field = 'h-8 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none focus:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100'
const button = 'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium disabled:opacity-40'
const primary = `${button} bg-neutral-900 text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300`
const secondary = `${button} border border-neutral-300 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800`
const link = 'text-left hover:underline'

const words = (value: string) => value.replace(/_/g, ' ')
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`

function since(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h ago`
  return `${Math.round(minutes / 60 / 24)}d ago`
}

const nameOf = (company: Company, id: string | null) => (id === null ? 'Unassigned' : (company.agents.find((known) => known.id === id)?.name ?? id))

function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={cn('inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium', tone)}>{children}</span>
}

function Avatar({ name }: { name: string }) {
  return <span className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-200 text-[10px] font-semibold text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">{name.slice(0, 2).toUpperCase()}</span>
}

function Header({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {back && (
        <button type="button" className={secondary} onClick={() => navigate(back)}>
          <ArrowLeft className="size-4" />
        </button>
      )}
      <h1 className="flex-1 truncate text-lg font-semibold text-neutral-900 dark:text-neutral-100">{title}</h1>
      {children}
    </div>
  )
}

function Sidebar({ company, page }: { company: Company; page: string }) {
  const counts: Record<string, number> = {
    inbox: attention()?.total ?? 0,
    approvals: company.approvals.filter((approval) => approval.status === 'pending').length,
    issues: company.issues.filter((issue) => issue.status !== 'done').length,
  }
  return (
    <nav className="flex w-56 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-neutral-200 p-3 text-sm dark:border-neutral-800">
      <button type="button" onClick={() => navigate('/companies')} className="mb-2 flex items-center gap-2 rounded-md px-1 py-1 text-left font-medium text-neutral-900 hover:bg-neutral-200/60 dark:text-neutral-100 dark:hover:bg-neutral-800">
        <span className="grid size-6 place-items-center rounded bg-neutral-800 text-[10px] text-white dark:bg-neutral-200 dark:text-neutral-900">{company.prefix}</span>
        <span className="truncate">{company.name}</span>
      </button>
      <div className="mb-2 flex gap-1.5">
        <button type="button" className={cn(primary, 'h-7 flex-1 justify-center text-xs')} onClick={() => openDialog('new-issue')}>
          <Plus className="size-3.5" /> New issue
        </button>
        <button type="button" aria-label="Search" className={cn(secondary, 'h-7 px-2')} onClick={() => openDialog('search')}>
          <Search className="size-3.5" />
        </button>
      </div>
      {PAGES.map(({ path, label, icon: Icon }) => (
        <button
          key={path}
          type="button"
          onClick={() => navigate(path)}
          className={cn('flex items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-neutral-200/60 dark:hover:bg-neutral-800', page === path && 'bg-neutral-200/70 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100')}
        >
          <Icon className="size-4" />
          <span className="flex-1">{label}</span>
          {counts[path] > 0 && <span className="text-[11px] tabular-nums text-neutral-500">{counts[path]}</span>}
        </button>
      ))}
      <div className="mt-4 mb-1 px-2 text-[11px] uppercase tracking-wide text-neutral-400">Agents</div>
      {company.agents.slice(0, 12).map((known) => (
        <div key={known.id} className="flex items-center gap-2 px-2 py-1 text-xs">
          <span className={cn('size-1.5 rounded-full', AGENT_DOT[known.status])} />
          <span className="truncate">{known.name}</span>
        </div>
      ))}
    </nav>
  )
}

function Dashboard({ company }: { company: Company }) {
  const running = company.agents.filter((known) => known.status === 'running').length
  const open = company.issues.filter((issue) => issue.status !== 'done').length
  const pending = company.approvals.filter((approval) => approval.status === 'pending').length
  const spent = company.agents.reduce((sum, known) => sum + known.spentCents, 0)
  const tiles = [
    { label: 'Agents running', value: `${running} / ${company.agents.length}`, path: 'agents' },
    { label: 'Open issues', value: String(open), path: 'issues' },
    { label: 'Pending approvals', value: String(pending), path: 'approvals' },
    { label: 'Spend this month', value: dollars(spent), path: 'costs' },
  ]
  const review = company.issues.filter((issue) => issue.status === 'in_review' || issue.status === 'blocked')
  return (
    <>
      <Header title="Dashboard" />
      <div className="grid grid-cols-4 gap-4">
        {tiles.map((tile) => (
          <button key={tile.label} type="button" onClick={() => navigate(tile.path)} className={cn(card, 'flex flex-col gap-1 p-4 text-left hover:border-neutral-400')}>
            <span className="text-xs text-neutral-500">{tile.label}</span>
            <span className="text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{tile.value}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <section className={cn(card, 'flex flex-col gap-2 p-4')}>
          <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">Needs a look</h2>
          {review.length === 0 && <p className="text-sm">Nothing in review or blocked.</p>}
          {review.map((issue) => (
            <button key={issue.key} type="button" onClick={() => navigate(`issues/${issue.key}`)} className="flex items-center gap-2 text-left text-sm hover:underline">
              <span className="font-mono text-xs text-neutral-400">{issue.key}</span>
              <span className="flex-1 truncate">{issue.title}</span>
              <Pill tone={STATUS_TONE[issue.status]}>{words(issue.status)}</Pill>
            </button>
          ))}
        </section>
        <section className={cn(card, 'flex flex-col gap-2 p-4')}>
          <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">Recent activity</h2>
          {company.activity.slice(0, 8).map((entry, index) => (
            <div key={index} className="flex gap-2 text-sm">
              <span className="w-16 shrink-0 text-xs text-neutral-400">{since(entry.at)}</span>
              <span>{entry.text}</span>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}

function InboxPage() {
  const items = attention()?.items ?? []
  return (
    <>
      <Header title="Inbox" />
      <div className={cn(card, 'divide-y divide-neutral-200 dark:divide-neutral-800')}>
        {items.length === 0 && <p className="p-4 text-sm">Inbox zero. Nothing waits for the board.</p>}
        {items.map((item) => (
          <button key={item.id} type="button" onClick={() => item.href && navigate(item.href)} className="flex w-full items-center gap-3 p-3 text-left text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
            <Pill tone={item.kind === 'approval' ? DECISION_TONE.pending : STATUS_TONE.blocked}>{item.kind}</Pill>
            <span className="flex-1 truncate text-neutral-900 dark:text-neutral-100">{item.title}</span>
            <span className="text-xs text-neutral-500">{item.why}</span>
            <span className="w-16 text-right text-xs text-neutral-400">{item.at && since(item.at)}</span>
          </button>
        ))}
      </div>
    </>
  )
}

function Issues({ company }: { company: Company }) {
  const [filter, setFilter] = useState<IssueStatus | 'open' | 'all'>('open')
  const shown = company.issues.filter((issue) => filter === 'all' || (filter === 'open' ? issue.status !== 'done' : issue.status === filter))
  return (
    <>
      <Header title="Issues">
        <button type="button" className={primary} onClick={() => openDialog('new-issue')}>
          <Plus className="size-4" /> New issue
        </button>
      </Header>
      <div className="flex flex-wrap gap-1.5">
        {(['open', 'all', ...STATUSES] as const).map((option) => (
          <button key={option} type="button" onClick={() => setFilter(option)} className={cn('rounded-full border px-2.5 py-0.5 text-xs', filter === option ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900' : 'border-neutral-300 dark:border-neutral-700')}>
            {words(option)}
          </button>
        ))}
      </div>
      <div className={cn(card, 'divide-y divide-neutral-200 dark:divide-neutral-800')}>
        {shown.length === 0 && <p className="p-4 text-sm">No issues here.</p>}
        {shown.map((issue) => (
          <button key={issue.key} type="button" onClick={() => navigate(`issues/${issue.key}`)} className="flex w-full items-center gap-3 p-3 text-left text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
            <span className="w-16 font-mono text-xs text-neutral-400">{issue.key}</span>
            <span className="flex-1 truncate text-neutral-900 dark:text-neutral-100">{issue.title}</span>
            <span className="w-14 text-xs text-neutral-500">{issue.priority}</span>
            <span className="w-24 truncate text-xs">{nameOf(company, issue.assignee)}</span>
            <Pill tone={STATUS_TONE[issue.status]}>{words(issue.status)}</Pill>
            <span className="w-16 text-right text-xs text-neutral-400">{since(issue.updatedAt)}</span>
          </button>
        ))}
      </div>
    </>
  )
}

function IssueDetail({ company, issueKey }: { company: Company; issueKey: string }) {
  const [comment, setComment] = useState('')
  const issue = company.issues.find((known) => known.key === issueKey)
  if (!issue) return <NotFound />
  const approvals = company.approvals.filter((approval) => approval.issue === issue.key)
  const goal = company.goals.find((known) => known.id === issue.goal)
  return (
    <>
      <Header title={`${issue.key} · ${issue.title}`} back="issues" />
      <div className="grid grid-cols-[1fr_16rem] gap-4">
        <div className="flex flex-col gap-4">
          <section className={cn(card, 'p-4 text-sm whitespace-pre-wrap')}>{issue.description || 'No description.'}</section>
          {approvals.map((approval) => (
            <button key={approval.id} type="button" onClick={() => navigate(`approvals/${approval.id}`)} className={cn(card, 'flex items-center gap-2 p-3 text-left text-sm hover:border-neutral-400')}>
              <Gavel className="size-4" />
              <span className="flex-1">{approval.title}</span>
              <Pill tone={DECISION_TONE[approval.status]}>{words(approval.status)}</Pill>
            </button>
          ))}
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">Comments</h2>
            {issue.comments.map((entry, index) => (
              <div key={index} className="flex gap-2.5">
                <Avatar name={entry.author === 'Board' ? 'Board' : nameOf(company, entry.author)} />
                <div className={cn(card, 'flex-1 p-3 text-sm')}>
                  <div className="mb-1 flex gap-2 text-xs">
                    <span className="font-medium text-neutral-900 dark:text-neutral-100">{entry.author === 'Board' ? 'Board' : nameOf(company, entry.author)}</span>
                    <span className="text-neutral-400">{since(entry.at)}</span>
                  </div>
                  {entry.body}
                </div>
              </div>
            ))}
            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                addComment(issue.key, comment.trim())
                setComment('')
              }}
            >
              <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={3} placeholder="Write a comment as the board …" className={cn(field, 'h-auto py-1.5')} />
              <button type="submit" disabled={!comment.trim()} className={cn(primary, 'self-end')}>
                Comment
              </button>
            </form>
          </section>
        </div>
        <aside className={cn(card, 'flex h-fit flex-col gap-3 p-4 text-sm')}>
          <label className="flex flex-col gap-1 text-xs text-neutral-500">
            Status
            <select className={field} value={issue.status} onChange={(event) => setIssueStatus(issue.key, event.target.value as IssueStatus)}>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {words(status)}
                </option>
              ))}
            </select>
          </label>
          <Row label="Assignee">{nameOf(company, issue.assignee)}</Row>
          <Row label="Priority">{issue.priority}</Row>
          <Row label="Goal">{goal ? <button type="button" className={link} onClick={() => navigate('goals')}>{goal.title}</button> : '—'}</Row>
          <Row label="Updated">{since(issue.updatedAt)}</Row>
        </aside>
      </div>
    </>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-neutral-500">{label}</span>
      <span className="text-neutral-900 dark:text-neutral-100">{children}</span>
    </div>
  )
}

function Goals({ company }: { company: Company }) {
  return (
    <>
      <Header title="Goals" />
      <div className="flex flex-col gap-3">
        {company.goals.map((goal) => {
          const issues = company.issues.filter((issue) => issue.goal === goal.id)
          return (
            <section key={goal.id} className={cn(card, 'flex flex-col gap-2 p-4')}>
              <div className="flex items-center gap-3">
                <Target className="size-4" />
                <span className="flex-1 font-medium text-neutral-900 dark:text-neutral-100">{goal.title}</span>
                <span className="text-xs">{nameOf(company, goal.owner)}</span>
                <span className="w-10 text-right text-xs tabular-nums">{goal.progress} %</span>
              </div>
              <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800">
                <div className="h-full rounded-full bg-neutral-800 dark:bg-neutral-200" style={{ width: `${goal.progress}%` }} />
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {issues.map((issue) => (
                  <button key={issue.key} type="button" className={link} onClick={() => navigate(`issues/${issue.key}`)}>
                    {issue.key}
                  </button>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}

/// The agents as Paperclip's org chart lists them: every agent below its boss.
function ordered(agents: Agent[]) {
  const out: { agent: Agent; depth: number }[] = []
  const visit = (boss: string | null, depth: number) => {
    for (const known of agents.filter((candidate) => candidate.reportsTo === boss)) {
      out.push({ agent: known, depth })
      visit(known.id, depth + 1)
    }
  }
  visit(null, 0)
  const placed = new Set(out.map((entry) => entry.agent.id))
  return [...out, ...agents.filter((known) => !placed.has(known.id)).map((known) => ({ agent: known, depth: 0 }))]
}

function Agents({ company }: { company: Company }) {
  return (
    <>
      <Header title="Agents">
        <button type="button" className={primary} onClick={() => navigate('agents/new')}>
          <Plus className="size-4" /> New agent
        </button>
      </Header>
      <div className={cn(card, 'divide-y divide-neutral-200 dark:divide-neutral-800')}>
        {ordered(company.agents).map(({ agent: known, depth }) => (
          <div key={known.id} className="flex items-center gap-3 p-3 text-sm">
            <span style={{ width: depth * 20 }} />
            <Avatar name={known.name} />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium text-neutral-900 dark:text-neutral-100">{known.name}</span>
              <span className="truncate text-xs">{known.title ?? '—'}</span>
            </div>
            <span className="w-36 truncate font-mono text-xs">{known.model ?? known.adapter}</span>
            <span className="flex w-20 items-center gap-1.5 text-xs">
              <span className={cn('size-1.5 rounded-full', AGENT_DOT[known.status])} />
              {known.status}
            </span>
            <button type="button" className={cn(secondary, 'h-7 w-20 justify-center text-xs')} onClick={() => togglePaused(known.id)}>
              {known.status === 'paused' ? 'Resume' : 'Pause'}
            </button>
          </div>
        ))}
      </div>
    </>
  )
}

function NewAgent({ company }: { company: Company }) {
  const [draft, setDraft] = useState<{ name: string; title: string; reportsTo: string | null; model: string | null }>({ name: '', title: '', reportsTo: company.agents[0]?.id ?? null, model: MODELS[1] })
  return (
    <>
      <Header title="New agent" back="agents" />
      <form
        className={cn(card, 'flex max-w-lg flex-col gap-3 p-4 text-sm')}
        onSubmit={(event) => {
          event.preventDefault()
          hire(draft)
        }}
      >
        <label className="flex flex-col gap-1">
          Name
          <input className={field} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          Title
          <input className={field} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          Reports to
          <select className={field} value={draft.reportsTo ?? ''} onChange={(event) => setDraft({ ...draft, reportsTo: event.target.value || null })}>
            <option value="">Nobody</option>
            {company.agents.map((known) => (
              <option key={known.id} value={known.id}>
                {known.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Adapter: claude_local, model
          <select className={field} value={draft.model ?? ''} onChange={(event) => setDraft({ ...draft, model: event.target.value })}>
            {MODELS.map((model) => (
              <option key={model}>{model}</option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={!draft.name.trim()} className={cn(primary, 'self-end')}>
          Hire
        </button>
      </form>
    </>
  )
}

function Approvals({ company }: { company: Company }) {
  const [all, setAll] = useState(false)
  const shown = company.approvals.filter((approval) => all || approval.status === 'pending')
  return (
    <>
      <Header title="Approvals">
        <button type="button" className={secondary} onClick={() => setAll(!all)}>
          {all ? 'Pending only' : 'Show decided'}
        </button>
      </Header>
      <div className="flex flex-col gap-3">
        {shown.length === 0 && <p className={cn(card, 'p-4 text-sm')}>Nothing waits for the board.</p>}
        {shown.map((approval) => (
          <button key={approval.id} type="button" onClick={() => navigate(`approvals/${approval.id}`)} className={cn(card, 'flex flex-col gap-1.5 p-4 text-left hover:border-neutral-400')}>
            <div className="flex items-center gap-2">
              <Pill tone="bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">{TYPE_LABEL[approval.type]}</Pill>
              <span className="flex-1 truncate font-medium text-neutral-900 dark:text-neutral-100">{approval.title}</span>
              <Pill tone={DECISION_TONE[approval.status]}>{words(approval.status)}</Pill>
            </div>
            <p className="line-clamp-2 text-sm">{approval.summary}</p>
            <span className="text-xs text-neutral-400">
              {nameOf(company, approval.requestedBy)} · {since(approval.at)}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

function ApprovalDetail({ company, id }: { company: Company; id: string }) {
  const [note, setNote] = useState('')
  const approval = company.approvals.find((known) => known.id === id)
  if (!approval) return <NotFound />
  const pick = (decision: Decision) => {
    decide(approval.id, decision, note)
    setNote('')
  }
  return (
    <>
      <Header title={approval.title} back="approvals">
        <Pill tone={DECISION_TONE[approval.status]}>{words(approval.status)}</Pill>
      </Header>
      <div className="grid grid-cols-[1fr_16rem] gap-4">
        <div className="flex flex-col gap-4 text-sm">
          <section className={cn(card, 'flex flex-col gap-1 p-4')}>
            <h2 className="text-xs text-neutral-500">Why</h2>
            <p className="text-neutral-900 dark:text-neutral-100">{approval.summary}</p>
          </section>
          <section className={cn(card, 'flex flex-col gap-1 p-4')}>
            <h2 className="text-xs text-neutral-500">Recommended action</h2>
            <p className="text-neutral-900 dark:text-neutral-100">{approval.recommendedAction}</p>
          </section>
          {approval.risks.length > 0 && (
            <section className={cn(card, 'flex flex-col gap-1 p-4')}>
              <h2 className="text-xs text-neutral-500">Risks</h2>
              <ul className="list-disc pl-4">
                {approval.risks.map((risk) => (
                  <li key={risk}>{risk}</li>
                ))}
              </ul>
            </section>
          )}
          {approval.status === 'pending' ? (
            <section className={cn(card, 'flex flex-col gap-2 p-4')}>
              <h2 className="text-xs text-neutral-500">Decision of the board</h2>
              <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} placeholder="A note for the agent — needed to ask for a revision" className={cn(field, 'h-auto py-1.5')} />
              <div className="flex justify-end gap-2">
                <button type="button" className={secondary} onClick={() => pick('rejected')}>
                  Reject
                </button>
                <button type="button" className={secondary} disabled={!note.trim()} onClick={() => pick('revision_requested')}>
                  Request revision
                </button>
                <button type="button" className={primary} onClick={() => pick('approved')}>
                  Approve
                </button>
              </div>
            </section>
          ) : (
            approval.decisionNote && (
              <section className={cn(card, 'flex flex-col gap-1 p-4')}>
                <h2 className="text-xs text-neutral-500">Note of the board</h2>
                <p>{approval.decisionNote}</p>
              </section>
            )
          )}
        </div>
        <aside className={cn(card, 'flex h-fit flex-col gap-3 p-4 text-sm')}>
          <Row label="Type">{TYPE_LABEL[approval.type]}</Row>
          <Row label="Requested by">{nameOf(company, approval.requestedBy)}</Row>
          <Row label="Requested">{since(approval.at)}</Row>
          {approval.issue && (
            <Row label="Issue">
              <button type="button" className={link} onClick={() => navigate(`issues/${approval.issue}`)}>
                {approval.issue}
              </button>
            </Row>
          )}
        </aside>
      </div>
    </>
  )
}

function Costs({ company }: { company: Company }) {
  const total = company.agents.reduce((sum, known) => sum + known.spentCents, 0)
  const budget = company.agents.reduce((sum, known) => sum + known.budgetCents, 0)
  return (
    <>
      <Header title="Costs" />
      <div className={cn(card, 'p-4 text-sm')}>
        <span className="text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{dollars(total)}</span> of {dollars(budget)} this month
      </div>
      <div className={cn(card, 'divide-y divide-neutral-200 dark:divide-neutral-800')}>
        {company.agents.map((known) => {
          const share = known.budgetCents > 0 ? Math.min(100, Math.round((known.spentCents / known.budgetCents) * 100)) : 0
          return (
            <div key={known.id} className="flex items-center gap-3 p-3 text-sm">
              <span className="w-40 truncate text-neutral-900 dark:text-neutral-100">{known.name}</span>
              <div className="h-1.5 flex-1 rounded-full bg-neutral-200 dark:bg-neutral-800">
                <div className={cn('h-full rounded-full', share >= 80 ? 'bg-red-500' : 'bg-neutral-800 dark:bg-neutral-200')} style={{ width: `${share}%` }} />
              </div>
              <span className="w-40 text-right text-xs tabular-nums">
                {dollars(known.spentCents)} / {dollars(known.budgetCents)}
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Companies({ companies, current: inFront }: { companies: Company[]; current: string | null }) {
  return (
    <>
      <Header title="Companies" />
      <div className="grid grid-cols-3 gap-4">
        {companies.map((company) => (
          <button key={company.id} type="button" onClick={() => selectCompany(company.id)} className={cn(card, 'flex flex-col gap-2 p-4 text-left hover:border-neutral-400', company.id === inFront && 'border-neutral-900 dark:border-neutral-100')}>
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded bg-neutral-800 text-[10px] text-white dark:bg-neutral-200 dark:text-neutral-900">{company.prefix}</span>
              <span className="truncate font-medium text-neutral-900 dark:text-neutral-100">{company.name}</span>
            </div>
            <p className="line-clamp-2 text-sm">{company.description || 'No description.'}</p>
            <span className="text-xs text-neutral-400">
              {company.agents.length} agents · {company.issues.filter((issue) => issue.status !== 'done').length} open issues
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

function CompanySettings({ company }: { company: Company }) {
  const [draft, setDraft] = useState({ name: company.name, description: company.description })
  return (
    <>
      <Header title="Company settings" />
      <form
        className={cn(card, 'flex max-w-lg flex-col gap-3 p-4 text-sm')}
        onSubmit={(event) => {
          event.preventDefault()
          updateCompany(draft)
        }}
      >
        <label className="flex flex-col gap-1">
          Name
          <input className={field} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          Description
          <textarea rows={3} className={cn(field, 'h-auto py-1.5')} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
        </label>
        <Row label="Issue prefix">{company.prefix}</Row>
        <button type="submit" disabled={!draft.name.trim()} className={cn(primary, 'self-end')}>
          Save
        </button>
      </form>
    </>
  )
}

function NotFound() {
  return (
    <>
      <Header title="Not found" back="dashboard" />
      <p className="text-sm">This page does not exist in the stand-in.</p>
    </>
  )
}

function Modal({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === 'Escape' && openDialog(null)
    window.addEventListener('keydown', close)
    // A menu of the bar that opened the dialog hands the focus back to its trigger once it has closed.
    const focus = window.setTimeout(() => box.current?.querySelector<HTMLElement>('input, textarea')?.focus(), 250)
    return () => {
      window.removeEventListener('keydown', close)
      window.clearTimeout(focus)
    }
  }, [])
  return (
    <div className="absolute inset-0 z-10 flex items-start justify-center bg-black/30 pt-24" onMouseDown={(event) => event.target === event.currentTarget && openDialog(null)}>
      <div ref={box} className={cn(card, 'w-[32rem] p-4 shadow-xl')}>
        {children}
      </div>
    </div>
  )
}

function NewIssue({ company }: { company: Company }) {
  const [draft, setDraft] = useState<{ title: string; description: string; assignee: string | null; priority: Priority }>({ title: '', description: '', assignee: company.agents[0]?.id ?? null, priority: 'medium' })
  return (
    <Modal>
      <form
        className="flex flex-col gap-3 text-sm"
        onSubmit={(event) => {
          event.preventDefault()
          createIssue({ ...draft, title: draft.title.trim() })
        }}
      >
        <h2 className="font-medium text-neutral-900 dark:text-neutral-100">New issue in {company.name}</h2>
        <input autoFocus placeholder="Title" className={field} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        <textarea rows={4} placeholder="Description" className={cn(field, 'h-auto py-1.5')} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
        <div className="flex gap-2">
          <select className={field} value={draft.assignee ?? ''} onChange={(event) => setDraft({ ...draft, assignee: event.target.value || null })}>
            <option value="">Unassigned</option>
            {company.agents.map((known) => (
              <option key={known.id} value={known.id}>
                {known.name}
              </option>
            ))}
          </select>
          <select className={field} value={draft.priority} onChange={(event) => setDraft({ ...draft, priority: event.target.value as Priority })}>
            {PRIORITIES.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className={secondary} onClick={() => openDialog(null)}>
            Cancel
          </button>
          <button type="submit" disabled={!draft.title.trim()} className={primary}>
            Create issue
          </button>
        </div>
      </form>
    </Modal>
  )
}

function SearchDialog({ company, companies }: { company: Company; companies: Company[] }) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const hits = [
    ...PAGES.map((page) => ({ key: `page-${page.path}`, kind: 'Page', label: page.label, go: () => navigate(page.path) })),
    ...company.issues.map((issue) => ({ key: issue.key, kind: issue.key, label: issue.title, go: () => navigate(`issues/${issue.key}`) })),
    ...company.agents.map((known) => ({ key: `agent-${known.id}`, kind: 'Agent', label: `${known.name} · ${known.title ?? ''}`, go: () => navigate('agents') })),
    ...companies.map((known) => ({ key: `company-${known.id}`, kind: 'Company', label: known.name, go: () => selectCompany(known.id) })),
  ].filter((hit) => !needle || `${hit.kind} ${hit.label}`.toLowerCase().includes(needle))
  return (
    <Modal>
      <input autoFocus placeholder="Search pages, issues, agents …" className={field} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && hits[0]?.go()} />
      <div className="mt-2 flex max-h-80 flex-col overflow-y-auto text-sm">
        {hits.slice(0, 30).map((hit) => (
          <button key={hit.key} type="button" onClick={hit.go} className="flex items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <span className="w-16 shrink-0 font-mono text-xs text-neutral-400">{hit.kind}</span>
            <span className="truncate">{hit.label}</span>
          </button>
        ))}
      </div>
    </Modal>
  )
}

function Page({ company, companies, path }: { company: Company; companies: Company[]; path: string }) {
  const [section, detail] = path.split('/')
  if (section === 'dashboard') return <Dashboard company={company} />
  if (section === 'inbox') return <InboxPage />
  if (section === 'issues') return detail ? <IssueDetail key={detail} company={company} issueKey={detail} /> : <Issues company={company} />
  if (section === 'goals') return <Goals company={company} />
  if (section === 'agents') return detail === 'new' ? <NewAgent company={company} /> : <Agents company={company} />
  if (section === 'approvals') return detail ? <ApprovalDetail key={detail} company={company} id={detail} /> : <Approvals company={company} />
  if (section === 'costs') return <Costs company={company} />
  if (section === 'companies') return <Companies companies={companies} current={company.id} />
  if (path === 'company/settings') return <CompanySettings key={company.id} company={company} />
  return <NotFound />
}

/// Where the app shows Paperclip's own page, below the menu bar: a clickable stand-in with companies, issues and approvals,
/// so a path through the app can be followed to its end. It is not Paperclip; its pages only sketch what Paperclip shows.
export default function PaperclipStandIn() {
  const state = usePaperclip()
  const company = current(state)
  return (
    <div className="paperclip-stand-in fixed inset-x-0 top-8 bottom-0 flex bg-neutral-50 text-neutral-500 dark:bg-neutral-950 dark:text-neutral-400">
      {company ? (
        <>
          <Sidebar company={company} page={state.path.split('/')[0]} />
          <main className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
            <Page company={company} companies={state.companies} path={state.path} />
          </main>
          {state.dialog === 'new-issue' && <NewIssue company={company} />}
          {state.dialog === 'search' && <SearchDialog company={company} companies={state.companies} />}
        </>
      ) : (
        <div className="m-auto flex flex-col items-center gap-2 text-sm">
          <Building2 className="size-6" />
          No company yet. Create one from the company menu.
        </div>
      )}
    </div>
  )
}
