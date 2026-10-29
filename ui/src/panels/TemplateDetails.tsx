import { useEffect, useState } from 'react'
import { ArrowLeft, CircleAlert, ExternalLink, KeyRound, LoaderCircle } from 'lucide-react'

import DataTable, { type Column } from '@/components/data-table'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type FoundTemplate, type PackageFile, type ProjectLink, type Snapshot, type Team, type TemplateAgent, type TemplateInput, type TemplateSkill, type TemplateSource, addToCompany, errorMessage, githubCliSignedIn, importCompanyTemplate, openProjectLink, previewCompanyTemplate } from '@/lib/client'
import { toast } from '@/lib/notifications'
import { t } from '@/i18n'
import { TEMPLATES, type Template, type TemplateTeam } from './catalog'
import { type ClipmartTemplate, clipmartFindings, clipmartPackage, clipmartSkills } from './clipmart'
import { type Collection, collectionFiles } from './collections'
import { type AgentModels, choiceLabel, useAgentModels } from './agent-models'
import AgentModelTable from './AgentModels'
import NeedsPaperclip from './NeedsPaperclip'
import OrgChart from './OrgChart'
import type { OwnTemplate } from './own'
import type { Mode } from './Templates'
import { EMPTY_DRAFT, addAgent, compose, companyFile } from './wizard/compose'

/// A template the user opened: one of the catalog, of Clipmart or of the app's own, a package the GitHub search found, one read
/// from a file or folder, or a collection of agents and skills, which is no company of its own.
export type Picked =
  | { kind: 'catalog'; template: Template }
  | { kind: 'clipmart'; template: ClipmartTemplate }
  | { kind: 'own'; template: OwnTemplate }
  | { kind: 'github'; found: FoundTemplate }
  | { kind: 'package'; name: string; files: Record<string, PackageFile> }
  | { kind: 'collection'; collection: Collection }

type Known = Extract<Picked, { kind: 'catalog' | 'clipmart' | 'own' | 'collection' }>
type Importable = Exclude<Picked, { kind: 'collection' }>

/// Whether the app knows what the template holds without asking Paperclip.
const inSnapshot = (picked: Picked): picked is Known => picked.kind === 'catalog' || picked.kind === 'clipmart' || picked.kind === 'own' || picked.kind === 'collection'

/// What the details show, the same for both kinds once a found package was read.
interface Contents {
  name: string
  description: string
  goals: string[]
  agents: TemplateAgent[]
  skills: TemplateSkill[]
  teams: TemplateTeam[]
  inputs: TemplateInput[]
  errors: string[]
}

const openLink = (link: ProjectLink) => void openProjectLink(link).catch((e: unknown) => toast.error(errorMessage(e)))
/// The environment inputs a GitHub token fills; the GitHub CLI has one when the user is signed in there.
const GITHUB_TOKENS = ['GH_TOKEN', 'GITHUB_TOKEN']

function sourceOf(picked: Importable): TemplateSource {
  if (picked.kind === 'catalog') return { catalog: picked.template.id }
  if (picked.kind === 'clipmart') return { inline: clipmartPackage(picked.template) }
  if (picked.kind === 'own') return { inline: picked.template.files }
  return picked.kind === 'github' ? { github: picked.found.url } : { inline: picked.files }
}

/// A package from outside the snapshots is read by the Paperclip in front, which knows the format best.
function useContents(picked: Picked, connected: boolean): { contents: Contents | null; error: string | null } {
  const [read, setRead] = useState<{ contents: Contents | null; error: string | null }>({ contents: null, error: null })
  useEffect(() => {
    if (inSnapshot(picked) || !connected) return
    let current = true
    previewCompanyTemplate(sourceOf(picked))
      .then((preview) => {
        if (!current) return
        // The same variable often turns up once per agent; the form asks for it once.
        const inputs = new Map<string, boolean>()
        for (const input of preview.inputs) inputs.set(input.key, (inputs.get(input.key) ?? false) || input.required)
        setRead({ contents: { name: preview.name ?? '', description: preview.description ?? '', goals: [], agents: preview.agents, skills: preview.skills, teams: [], inputs: [...inputs].map(([key, required]) => ({ key, required })), errors: preview.errors }, error: null })
      })
      .catch((e: unknown) => current && setRead({ contents: null, error: errorMessage(e) }))
    return () => {
      current = false
    }
  }, [picked, connected])
  if (picked.kind === 'catalog' || picked.kind === 'own') {
    const { template } = picked
    return { contents: { name: template.name, description: template.description, goals: template.goals, agents: template.agents, skills: template.skills, teams: template.teams, inputs: template.inputs, errors: [] }, error: null }
  }
  if (picked.kind === 'clipmart') {
    const { template } = picked
    return { contents: { name: template.name, description: template.description, goals: template.goals, agents: template.agents, skills: clipmartSkills(template), teams: [], inputs: [], errors: [] }, error: null }
  }
  if (picked.kind === 'collection') {
    const { collection } = picked
    return { contents: { name: collection.name, description: collection.description, goals: [], agents: collection.agents, skills: collection.skills, teams: [], inputs: [], errors: [] }, error: null }
  }
  return read
}

/// What the evaluation of a Clipmart template found: what holds for all of them, then what holds for this one.
function ClipmartFindings({ template }: { template: ClipmartTemplate }) {
  const own = clipmartFindings(template).map((finding) =>
    finding.text === 'unused'
      ? t('{count} der {total} Skills nutzt kein Agent.', { count: finding.count, total: finding.total ?? 0 })
      : finding.text === 'tops'
        ? t('{count} Agenten stehen an der Spitze, ohne gemeinsame Leitung.', { count: finding.count })
        : t('Die Wissensbasis aus {count} Dateien nennt Clipmart nur; das Paket enthält sie nicht.', { count: finding.count }),
  )
  return (
    <Alert>
      <CircleAlert />
      <AlertDescription className="flex flex-col gap-1">
        <span className="font-medium text-foreground">{t('Auswertung')}</span>
        <ul className="flex list-disc flex-col gap-0.5 pl-4">
          {own.map((text) => (
            <li key={text}>{text}</li>
          ))}
          <li>{t('Die Skills sind Platzhalter: Clipmart schreibt für jeden denselben allgemeinen Text.')}</li>
          <li>{t('Die Zeitpläne der Agenten stehen nur in ihrer Anleitung; Paperclip richtet dafür keine Routine ein.')}</li>
          <li>{t('Clipmart prüft die Vorlagen nicht und zählt keine Sterne.')}</li>
          <li>{t('Die App baut das Paket wie Clipmarts Download, setzt aber das Modell jedes Agenten und verlangt keinen ANTHROPIC_API_KEY.')}</li>
        </ul>
      </AlertDescription>
    </Alert>
  )
}

/// The agent of the company those at the top of what is added report to: at first the one at the company's own top.
function useBoss(team: Team | null) {
  return useState<string | null>(team?.agents.find((agent) => agent.reportsTo === null)?.id ?? null)
}

const NOBODY = '__nobody'

function BossSelect({ team, label, value, disabled, onChange }: { team: Team; label: string; value: string | null; disabled: boolean; onChange: (boss: string | null) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <Select value={value ?? NOBODY} disabled={disabled} onValueChange={(next) => onChange(next === NOBODY ? null : next)}>
        <SelectTrigger size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NOBODY}>{t('Niemand')}</SelectItem>
          {team.agents.map((agent) => (
            <SelectItem key={agent.id} value={agent.id}>
              {agent.title ? `${agent.name} · ${agent.title}` : agent.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/// How many of the table's rows are picked, with buttons to pick all or none.
function Picks({ count, total, onAll }: { count: number; total: number; onAll: (all: boolean) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="flex-1">{t('{count} von {total} ausgewählt', { count, total })}</span>
      <Button size="sm" variant="ghost" onClick={() => onAll(true)}>
        {t('Alle')}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => onAll(false)}>
        {t('Keine')}
      </Button>
    </div>
  )
}

/// The agents whose boss stays behind: they are at the top of what is added.
const topsOf = (agents: TemplateAgent[]) => {
  const taken = new Set(agents.map((agent) => agent.slug))
  return agents.filter((agent) => agent.reportsTo === null || !taken.has(agent.reportsTo)).map((agent) => agent.slug)
}

/// Imports a template as a new company, or with `into` the picked agents of it into a company that exists.
function ImportForm({ picked, contents, into, models, onModels, onDone }: { picked: Importable; contents: Contents; into: { team: Team; agents: string[]; onAll: (all: boolean) => void } | null; models: AgentModels; onModels: () => void; onDone: () => void }) {
  const [name, setName] = useState(contents.name)
  const [boss, setBoss] = useBoss(into?.team ?? null)
  const agents = into ? contents.agents.filter((agent) => into.agents.includes(agent.slug)) : contents.agents
  const [secrets, setSecrets] = useState<Record<string, string>>({})
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [githubCli, setGithubCli] = useState(false)
  const [useGithubCli, setUseGithubCli] = useState(true)
  const githubKeys = contents.inputs.map((input) => input.key).filter((key) => GITHUB_TOKENS.includes(key))
  useEffect(() => {
    if (githubKeys.length === 0) return
    let current = true
    githubCliSignedIn()
      .then((signedIn) => current && setGithubCli(signedIn))
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [githubKeys.length])
  const fromGithubCli = githubCli && useGithubCli ? githubKeys : []
  const required = contents.inputs.filter((input) => input.required && !fromGithubCli.includes(input.key))
  const optional = contents.inputs.filter((input) => !input.required && !fromGithubCli.includes(input.key))
  const missing = required.some((input) => !secrets[input.key]?.trim())
  const used = [...new Map(agents.map((agent) => choiceLabel(models.choice(agent), models.options)).map((label, _, all) => [label, all.filter((other) => other === label).length]))]

  function start() {
    setRunning(true)
    setError(null)
    const done = into
      ? addToCompany(sourceOf(picked), { company: into.team.id, agents: into.agents, tops: topsOf(agents), boss, skillHolders: [] }, secrets, fromGithubCli, models.overrides(agents)).then(() => t('Agenten in {company} übernommen.', { company: into.team.name }))
      : importCompanyTemplate(sourceOf(picked), name, secrets, fromGithubCli, models.overrides(agents)).then(() => t('Firma „{name}“ angelegt.', { name: name.trim() || contents.name }))
    done
      .then((message) => {
        toast.success(message)
        onDone()
      })
      .catch((e: unknown) => setError(errorMessage(e)))
      .finally(() => setRunning(false))
  }

  return (
    <>
      {into ? (
        <>
          <Picks count={into.agents.length} total={contents.agents.length} onAll={into.onAll} />
          <BossSelect team={into.team} label={t('Die Spitze des Übernommenen berichtet an')} value={boss} disabled={running} onChange={setBoss} />
          <p className="text-xs text-muted-foreground">{t('Einen Namen, den die Firma schon hat, bekommt der neue Agent mit einer Nummer; Skills, die sie schon hat, behält sie.')}</p>
        </>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="template-name">{t('Name der neuen Firma')}</Label>
          <Input id="template-name" value={name} disabled={running} onChange={(event) => setName(event.target.value)} />
        </div>
      )}

      {githubCli && githubKeys.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Switch id="github-cli" checked={useGithubCli} disabled={running} onCheckedChange={setUseGithubCli} />
            <Label htmlFor="github-cli">{t('{keys} aus der GitHub CLI übernehmen', { keys: githubKeys.join(', ') })}</Label>
          </div>
          <p className="text-xs text-muted-foreground">{t('Die App holt das Token erst beim Import von der GitHub CLI; Paperclip legt daraus ein Secret an.')}</p>
        </div>
      )}

      {required.length > 0 && (
        <div className="flex flex-col gap-2">
          <Label>{t('Zugangsdaten')}</Label>
          {required.map((input) => (
            <div key={input.key} className="flex items-center gap-2">
              <KeyRound aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <Input
                type="password"
                autoComplete="off"
                aria-label={input.key}
                placeholder={input.key}
                value={secrets[input.key] ?? ''}
                disabled={running}
                onChange={(event) => setSecrets((current) => ({ ...current, [input.key]: event.target.value }))}
                className="font-mono"
              />
            </div>
          ))}
          <p className="text-xs text-muted-foreground">{t('Paperclip legt daraus ein Secret an; die App behält den Wert nicht.')}</p>
        </div>
      )}
      {optional.length > 0 && <p className="text-xs text-muted-foreground">{t('Optional, später in Paperclip unter Secrets: {keys}', { keys: optional.map((input) => input.key).join(', ') })}</p>}

      <div className="flex flex-col gap-1.5">
        <Label>{t('KI der Agenten')}</Label>
        <ul className="flex flex-col gap-0.5 text-xs">
          {used.map(([label, count]) => (
            <li key={label} className="flex justify-between gap-2">
              <span className="truncate">{label}</span>
              <span className="text-muted-foreground tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
        <Button variant="link" size="sm" className="self-start px-0" onClick={onModels}>
          {t('Pro Agent ändern')}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription className="break-words">{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col items-start gap-2">
        <Button disabled={running || missing || contents.errors.length > 0 || models.options === null || (into !== null && agents.length === 0)} onClick={start}>
          {running && <LoaderCircle className="animate-spin" />} {running ? t('Wird importiert …') : into ? t('In {company} übernehmen', { company: into.team.name }) : t('Als neue Firma importieren')}
        </Button>
        {running && <p className="text-xs text-muted-foreground">{t('Große Vorlagen brauchen einige Minuten.')}</p>}
      </div>
    </>
  )
}

function AgentTable({ agents, picks, onPick }: { agents: TemplateAgent[]; picks?: Set<string>; onPick?: (slug: string) => void }) {
  const names = new Map(agents.map((agent) => [agent.slug, agent.name]))
  const boss = (agent: TemplateAgent) => (agent.reportsTo ? (names.get(agent.reportsTo) ?? agent.reportsTo) : null)
  const bosses = [...new Set(agents.map(boss).filter((name) => name !== null))].sort((a, b) => a.localeCompare(b))
  // Single agents of a collection report to no one and bring no skills; columns of nothing but dashes say nothing.
  const withSkills = agents.some((agent) => agent.skills.length > 0)
  return (
    <DataTable
      rows={agents}
      rowKey={(agent) => agent.slug}
      text={(agent) => [agent.name, agent.title ?? '', boss(agent) ?? '', ...agent.skills].join('\n').toLocaleLowerCase()}
      searchLabel={t('Agent, Titel oder Skill suchen …')}
      onRowClick={onPick && ((agent) => onPick(agent.slug))}
      columns={[
        ...pickColumn(picks, onPick, (agent: TemplateAgent) => agent.slug, (agent) => agent.name),
        { id: 'name', header: t('Name'), sort: (agent) => agent.name, className: 'font-medium whitespace-nowrap', cell: (agent) => agent.name },
        { id: 'title', header: t('Titel'), sort: (agent) => agent.title, cell: (agent) => <span className="line-clamp-2 text-muted-foreground">{agent.title ?? '–'}</span> },
        ...(bosses.length > 0 ? [{ id: 'boss', header: t('Berichtet an'), sort: boss, cell: (agent: TemplateAgent) => boss(agent) ?? <span className="text-muted-foreground">{t('Spitze')}</span> }] : []),
        ...(withSkills ? [{ id: 'skills', header: t('Skills'), sort: (agent: TemplateAgent) => agent.skills.length, descFirst: true, align: 'end' as const, cell: (agent: TemplateAgent) => agent.skills.length }] : []),
      ]}
      filters={[
        ...(bosses.length > 0 ? [{ id: 'boss', label: t('Berichtet an'), options: [{ id: '', label: t('Spitze'), test: (agent: TemplateAgent) => boss(agent) === null }, ...bosses.map((name) => ({ id: name, label: name, test: (agent: TemplateAgent) => boss(agent) === name }))] }] : []),
        ...(withSkills
          ? [
              {
                id: 'skills',
                label: t('Skills'),
                options: [
                  { id: 'with', label: t('Mit Skills'), test: (agent: TemplateAgent) => agent.skills.length > 0 },
                  { id: 'without', label: t('Ohne Skills'), test: (agent: TemplateAgent) => agent.skills.length === 0 },
                ],
              },
            ]
          : []),
      ]}
      className="max-h-[60vh]"
    />
  )
}

/// A column of checkboxes when the table picks rows; a click on the row picks it too.
function pickColumn<Row>(picks: Set<string> | undefined, onPick: ((key: string) => void) | undefined, key: (row: Row) => string, label: (row: Row) => string): Column<Row>[] {
  if (!picks || !onPick) return []
  return [{ id: 'pick', header: '', className: 'w-8', cell: (row) => <input type="checkbox" aria-label={label(row)} checked={picks.has(key(row))} onChange={() => onPick(key(row))} onClick={(event) => event.stopPropagation()} className="size-4 accent-primary" /> }]
}

/// Adds the picked agents or skills of a collection to a company that exists. The files come from GitHub only now, each
/// checked against its checksum, and go to Paperclip as a package of their own.
function CollectionForm({ collection, kind, team, picks, onAll, models, onModels, onDone }: { collection: Collection; kind: 'agents' | 'skills'; team: Team; picks: string[]; onAll: (all: boolean) => void; models: AgentModels; onModels: () => void; onDone: () => void }) {
  const [boss, setBoss] = useBoss(team)
  const [holders, setHolders] = useState<string[]>([])
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const agents = collection.agents.filter((agent) => picks.includes(agent.slug))

  async function add() {
    if (kind === 'skills') {
      const files = await collectionFiles(collection, [], picks)
      files['COMPANY.md'] = companyFile(team.name, '', [])
      await addToCompany({ inline: files }, { company: team.id, agents: [], tops: [], boss: null, skillHolders: holders }, {}, [], {})
      return t('Skills zu {company} hinzugefügt.', { company: team.name })
    }
    const files = await collectionFiles(collection, picks, [])
    const draft = agents.reduce((next, agent) => addAgent(next, collection, agent, null), { ...EMPTY_DRAFT, name: team.name })
    const slugs = draft.agents.map((agent) => agent.slug)
    await addToCompany({ inline: compose(draft, { [collection.id]: files }, TEMPLATES, [collection]) }, { company: team.id, agents: slugs, tops: slugs, boss, skillHolders: [] }, {}, [], models.overrides(agents))
    return t('Agenten in {company} übernommen.', { company: team.name })
  }

  function start() {
    setRunning(true)
    setError(null)
    add()
      .then((message) => {
        toast.success(message)
        onDone()
      })
      .catch((e: unknown) => setError(errorMessage(e)))
      .finally(() => setRunning(false))
  }

  const total = kind === 'agents' ? collection.agents.length : collection.skills.length
  return (
    <>
      <Picks count={picks.length} total={total} onAll={onAll} />
      {kind === 'agents' ? (
        <>
          <BossSelect team={team} label={t('Berichtet an')} value={boss} disabled={running} onChange={setBoss} />
          <Button variant="link" size="sm" className="self-start px-0" onClick={onModels}>
            {t('KI der Agenten')}
          </Button>
        </>
      ) : (
        team.agents.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <Label>{t('Bekommen die Skills')}</Label>
            <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto text-sm">
              {team.agents.map((agent) => (
                <li key={agent.id}>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={holders.includes(agent.id)} disabled={running} onChange={() => setHolders((known) => (known.includes(agent.id) ? known.filter((id) => id !== agent.id) : [...known, agent.id]))} className="size-4 accent-primary" />
                    <span className="truncate">{agent.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )
      )}
      <p className="text-xs text-muted-foreground">
        {kind === 'agents' ? t('Einen Namen, den die Firma schon hat, bekommt der neue Agent mit einer Nummer; Skills, die sie schon hat, behält sie.') : t('Einen Skill, den die Firma schon hat, behält sie, wie er ist.')}{' '}
        {t('Ihre Dateien lädt die App erst beim Anlegen von GitHub, vom Stand {commit}, und prüft jede gegen ihre Prüfsumme.', { commit: collection.commit.slice(0, 7) })}
      </p>
      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription className="break-words">{error}</AlertDescription>
        </Alert>
      )}
      <Button className="self-start" disabled={running || picks.length === 0 || (kind === 'agents' && models.options === null)} onClick={start}>
        {running && <LoaderCircle className="animate-spin" />} {running ? t('Wird hinzugefügt …') : t('Zu {company} hinzufügen', { company: team.name })}
      </Button>
    </>
  )
}

function SkillTable({ skills, agents, picks, onPick }: { skills: TemplateSkill[]; agents: TemplateAgent[]; picks?: Set<string>; onPick?: (slug: string) => void }) {
  const users = (skill: TemplateSkill) => agents.filter((agent) => agent.skills.includes(skill.slug)).length
  return (
    <DataTable
      rows={skills}
      rowKey={(skill) => skill.slug}
      text={(skill) => [skill.name, skill.description ?? ''].join('\n').toLocaleLowerCase()}
      searchLabel={t('Skill suchen')}
      onRowClick={onPick && ((skill) => onPick(skill.slug))}
      columns={[
        ...pickColumn(picks, onPick, (skill: TemplateSkill) => skill.slug, (skill) => skill.name),
        { id: 'name', header: t('Skill'), sort: (skill) => skill.name, className: 'font-medium whitespace-nowrap', cell: (skill) => skill.name },
        { id: 'description', header: t('Beschreibung'), cell: (skill) => <span className="line-clamp-2 text-xs text-muted-foreground">{skill.description ?? '–'}</span> },
        { id: 'agents', header: t('Agenten'), sort: users, descFirst: true, align: 'end', cell: users },
      ]}
      filters={[
        {
          id: 'use',
          label: t('Verwendung'),
          options: [
            { id: 'used', label: t('Von Agenten genutzt'), test: (skill) => users(skill) > 0 },
            { id: 'unused', label: t('Von keinem Agenten genutzt'), test: (skill) => users(skill) === 0 },
          ],
        },
      ]}
      className="max-h-[60vh]"
    />
  )
}

function TeamTable({ teams, agents }: { teams: TemplateTeam[]; agents: TemplateAgent[] }) {
  const names = new Map(agents.map((agent) => [agent.slug, agent.name]))
  const manager = (team: TemplateTeam) => (team.manager ? (names.get(team.manager) ?? team.manager) : null)
  return (
    <DataTable
      rows={teams}
      rowKey={(team) => team.slug}
      text={(team) => [team.name, team.description ?? '', manager(team) ?? ''].join('\n').toLocaleLowerCase()}
      searchLabel={t('Team suchen')}
      columns={[
        { id: 'name', header: t('Team'), sort: (team) => team.name, className: 'font-medium', cell: (team) => team.name },
        { id: 'description', header: t('Beschreibung'), cell: (team) => <span className="line-clamp-2 text-xs text-muted-foreground">{team.description ?? '–'}</span> },
        { id: 'manager', header: t('Leitung'), sort: manager, cell: (team) => manager(team) ?? '–' },
        { id: 'members', header: t('Mitglieder'), sort: (team) => team.members.length, descFirst: true, align: 'end', cell: (team) => team.members.length },
      ]}
      className="max-h-[60vh]"
    />
  )
}

/// One template in full: its goals, its agents, hierarchy, teams and skills, and the import beside them.
export default function TemplateDetails({ mode, team, picked, snapshot, icon, summary, onBack, onDone }: { mode: Mode; team: Team | null; picked: Picked; snapshot: Snapshot; icon: React.ReactNode; summary: React.ReactNode; onBack: () => void; onDone: () => void }) {
  const { contents, error } = useContents(picked, snapshot.hasCurrentConnection)
  const models = useAgentModels(snapshot.hasCurrentConnection)
  const collection = picked.kind === 'collection' ? picked.collection : null
  const [tab, setTab] = useState(mode === 'add-skills' ? 'skills' : 'agents')
  // Taking a template into a company leaves out its top at first: the company has one already.
  const [ownPicks, setPicks] = useState<string[] | null>(null)
  const agentPicks = mode === 'merge' || mode === 'add-agents'
  const pickable = (agentPicks ? contents?.agents : contents?.skills)?.map((row) => row.slug) ?? []
  const defaults = mode === 'merge' && contents && contents.agents.length > 1 ? contents.agents.filter((agent) => agent.reportsTo !== null).map((agent) => agent.slug) : []
  const picks = ownPicks ?? defaults
  const pickSet = new Set(picks)
  const toggle = (slug: string) => setPicks(pickSet.has(slug) ? picks.filter((known) => known !== slug) : [...picks, slug])
  const pickAll = (all: boolean) => setPicks(all ? pickable : [])
  const pickedAgents = agentPicks && contents ? contents.agents.filter((agent) => pickSet.has(agent.slug)) : (contents?.agents ?? [])
  const name = inSnapshot(picked) ? (contents?.name ?? '') : picked.kind === 'github' ? picked.found.name : contents?.name || picked.name
  const description = picked.kind === 'github' ? picked.found.description : (contents?.description ?? '')

  // Caught before the app's own Escape, which would close the whole page instead of leading back to the list.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const back = (event.key === 'Escape' && !document.querySelector('[data-state=open][role=dialog], [data-radix-popper-content-wrapper]')) || (event.altKey && event.key === 'ArrowLeft')
      if (!back || event.defaultPrevented) return
      event.preventDefault()
      onBack()
    }
    const mouse = (event: MouseEvent) => {
      if (event.button !== 3) return
      event.preventDefault()
      onBack()
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('mouseup', mouse)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('mouseup', mouse)
    }
  }, [onBack])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      <div className="flex flex-wrap items-start gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft /> {collection ? t('Zurück') : t('Alle Vorlagen')}
        </Button>
        {icon}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="font-heading text-lg font-medium">{name}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
          <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">{summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {picked.kind === 'catalog' ? (
            <>
              <Button variant="outline" size="sm" onClick={() => openLink({ template: picked.template.id })}>
                <ExternalLink /> {t('Vorlage auf GitHub')}
              </Button>
              <Button variant="outline" size="sm" title={picked.template.source} onClick={() => openLink({ template_source: picked.template.source })}>
                <ExternalLink /> {t('Quell-Repo auf GitHub')}
              </Button>
            </>
          ) : picked.kind === 'clipmart' ? (
            <Button variant="outline" size="sm" onClick={() => openLink({ clipmart_template: picked.template.id })}>
              <ExternalLink /> {t('Auf clipmart.ai ansehen')}
            </Button>
          ) : (
            (picked.kind === 'github' || picked.kind === 'collection') && (
              <Button variant="outline" size="sm" title={picked.kind === 'github' ? picked.found.repository : picked.collection.id} onClick={() => openLink({ template_source: picked.kind === 'github' ? picked.found.repository : picked.collection.id })}>
                <ExternalLink /> {t('Repo auf GitHub')}
              </Button>
            )
          )}
        </div>
      </div>

      {/* Only Paperclip reads a package from outside the snapshots. */}
      {!inSnapshot(picked) && <NeedsPaperclip snapshot={snapshot} />}
      {contents === null && error === null && snapshot.hasCurrentConnection && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" /> {t('Paperclip liest die Vorlage …')}
        </p>
      )}
      {error !== null && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription className="break-words">{error}</AlertDescription>
        </Alert>
      )}
      {contents !== null && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-4">
            {contents.errors.length > 0 && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription className="break-words">{contents.errors.join(' ')}</AlertDescription>
              </Alert>
            )}
            {picked.kind === 'clipmart' && <ClipmartFindings template={picked.template} />}
            {contents.goals.length > 0 && (
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                {contents.goals.map((goal) => (
                  <li key={goal}>{goal}</li>
                ))}
              </ul>
            )}
            <Tabs value={tab} onValueChange={setTab} className="gap-3">
              <TabsList>
                {mode !== 'add-skills' && <TabsTrigger value="agents">{t('Agenten · {count}', { count: contents.agents.length })}</TabsTrigger>}
                {!collection && <TabsTrigger value="hierarchy">{t('Hierarchie')}</TabsTrigger>}
                {contents.teams.length > 0 && <TabsTrigger value="teams">{t('Teams · {count}', { count: contents.teams.length })}</TabsTrigger>}
                {mode !== 'add-agents' && <TabsTrigger value="skills">{t('Skills · {count}', { count: contents.skills.length })}</TabsTrigger>}
                {mode !== 'add-skills' && <TabsTrigger value="models">{t('KI der Agenten')}</TabsTrigger>}
              </TabsList>
              <TabsContent value="agents">
                <AgentTable agents={contents.agents} {...(agentPicks && { picks: pickSet, onPick: toggle })} />
              </TabsContent>
              <TabsContent value="hierarchy" className="rounded-md border p-3">
                <OrgChart agents={contents.agents} />
              </TabsContent>
              <TabsContent value="teams">
                <TeamTable teams={contents.teams} agents={contents.agents} />
              </TabsContent>
              <TabsContent value="skills">
                <SkillTable skills={contents.skills} agents={contents.agents} {...(mode === 'add-skills' && { picks: pickSet, onPick: toggle })} />
              </TabsContent>
              <TabsContent value="models">
                <NeedsPaperclip snapshot={snapshot}>
                  <AgentModelTable agents={pickedAgents} models={models} />
                </NeedsPaperclip>
              </TabsContent>
            </Tabs>
          </div>
          <aside className="flex flex-col gap-4 self-start rounded-md border p-4 lg:sticky lg:top-0">
            {picked.kind === 'collection' ? (
              team && (
                <>
                  <span className="font-heading text-sm font-medium">{t('Zu {company} hinzufügen', { company: team.name })}</span>
                  <NeedsPaperclip snapshot={snapshot}>
                    <CollectionForm collection={picked.collection} kind={mode === 'add-skills' ? 'skills' : 'agents'} team={team} picks={picks} onAll={pickAll} models={models} onModels={() => setTab('models')} onDone={onDone} />
                  </NeedsPaperclip>
                </>
              )
            ) : (
              <>
                <span className="font-heading text-sm font-medium">{team ? t('In {company} übernehmen', { company: team.name }) : t('Als neue Firma importieren')}</span>
                <NeedsPaperclip snapshot={snapshot}>
                  <ImportForm
                    key={picked.kind === 'catalog' || picked.kind === 'clipmart' || picked.kind === 'own' ? `${picked.kind}:${picked.template.id}` : picked.kind === 'github' ? picked.found.url : picked.name}
                    picked={picked}
                    contents={contents}
                    into={team && mode === 'merge' ? { team, agents: picks, onAll: pickAll } : null}
                    models={models}
                    onModels={() => setTab('models')}
                    onDone={onDone}
                  />
                </NeedsPaperclip>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
