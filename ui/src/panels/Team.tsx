import { useEffect, useState } from 'react'
import { CircleAlert, ExternalLink, LoaderCircle, RefreshCw } from 'lucide-react'

import DataTable, { type Column, type Filter } from '@/components/data-table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { type AdapterOption, type Roster, type RosterAgent, type Snapshot, adapterOptions, agentInstructionFile, errorMessage, menuAction, setAgentModel, teamOverview } from '@/lib/client'
import { toast } from '@/lib/notifications'
import { type Message, t } from '@/i18n'
import CompanyPicker from './CompanyPicker'
import NeedsPaperclip from './NeedsPaperclip'
import CompanyCheck from './CompanyCheck'
import SkillMatrix from './SkillMatrix'
import { adapterName } from './agent-models'

const DEFAULT_MODEL = '__default'

export type TeamView = 'team' | 'skill-matrix' | 'company-check'

const STATUS: Record<string, { label: Message; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
  active: { label: 'Aktiv', variant: 'default' },
  running: { label: 'Läuft', variant: 'default' },
  idle: { label: 'Bereit', variant: 'secondary' },
  paused: { label: 'Pausiert', variant: 'outline' },
  error: { label: 'Fehlerhaft', variant: 'destructive' },
  pending_approval: { label: 'Wartet auf Freigabe', variant: 'outline' },
}

const statusLabel = (status: string) => (STATUS[status] ? t(STATUS[status].label) : status)
/// Paperclip names a skill by its full key, e.g. paperclipai/paperclip/paperclip; the end says which one it is.
const skillName = (key: string) => key.split('/').pop() ?? key
const when = (at: string | null) => (at ? new Date(at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '–')
const dollars = (cents: number) => (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' })

function ModelSelect({ agent, options, busy, onChange }: { agent: RosterAgent; options: AdapterOption[] | null; busy: boolean; onChange: (model: string) => void }) {
  const adapter = options?.find((option) => option.type === agent.adapterType)
  // An adapter that lists no models takes none here; the model Paperclip has stays visible.
  if (!adapter || adapter.models.length === 0) return <span className="text-muted-foreground">{agent.model || t('Standard des Adapters')}</span>
  const models = adapter.models.some((model) => model.id === agent.model) || !agent.model ? adapter.models : [...adapter.models, { id: agent.model, label: agent.model }]
  return (
    <Select value={agent.model || DEFAULT_MODEL} disabled={busy} onValueChange={(model) => onChange(model === DEFAULT_MODEL ? '' : model)}>
      <SelectTrigger size="sm" aria-label={t('Modell von {agent}', { agent: agent.name })} className="h-7 w-52">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={DEFAULT_MODEL}>{t('Standard des Adapters')}</SelectItem>
        {models.map((model) => (
          <SelectItem key={model.id} value={model.id}>
            {model.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/// The files of an agent's instructions, its entry file first, one of them shown.
function Instructions({ agent }: { agent: RosterAgent }) {
  const files = [...(agent.instructions ?? [])].sort((a, b) => Number(b === agent.entryFile) - Number(a === agent.entryFile))
  const [picked, setPicked] = useState(files[0] ?? null)
  const [read, setRead] = useState<{ path: string; text: string } | null>(null)

  useEffect(() => {
    if (!picked) return
    let stale = false
    agentInstructionFile(agent.id, picked)
      .then((text) => !stale && setRead({ path: picked, text }))
      .catch((e: unknown) => !stale && toast.error(errorMessage(e)))
    return () => {
      stale = true
    }
  }, [agent.id, picked])

  if (agent.instructions === null) return <p className="text-sm text-muted-foreground">{t('Paperclip nennt das hier nicht.')}</p>
  if (!picked) return <p className="text-sm text-muted-foreground">{t('Nichts hinterlegt.')}</p>
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1">
        {files.map((file) => (
          <Button key={file} size="xs" variant={file === picked ? 'default' : 'outline'} className="font-mono" onClick={() => setPicked(file)}>
            {file}
          </Button>
        ))}
      </div>
      {read?.path === picked ? <pre className="rounded-md border bg-muted/40 p-3 font-mono text-xs break-words whitespace-pre-wrap">{read.text}</pre> : <LoaderCircle className="size-4 animate-spin text-muted-foreground" />}
    </div>
  )
}

function AgentDetails({ agent, onOpenInPaperclip }: { agent: RosterAgent; onOpenInPaperclip: (section: string) => void }) {
  const [tab, setTab] = useState('instructions')
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        <p className="text-xs text-muted-foreground">
          {adapterName(agent.adapterType)} · {agent.model || t('Standard des Adapters')}
        </p>
        <Tabs value={tab} onValueChange={setTab} className="shrink-0">
          <TabsList>
            <TabsTrigger value="instructions">{t('Anweisungen')}</TabsTrigger>
            <TabsTrigger value="skills">{t('Skills')}</TabsTrigger>
            <TabsTrigger value="capabilities">{t('Fähigkeiten')}</TabsTrigger>
          </TabsList>
          <TabsContent value="instructions" className="pt-2">
            <Instructions key={agent.id} agent={agent} />
          </TabsContent>
          <TabsContent value="skills" className="pt-2">
            {agent.skills === null ? (
              <p className="text-sm text-muted-foreground">{t('Paperclip nennt das hier nicht.')}</p>
            ) : agent.skills.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('Nichts hinterlegt.')}</p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {agent.skills.map((skill) => (
                  <Badge key={skill} variant="secondary" title={skill}>
                    {skillName(skill)}
                  </Badge>
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="capabilities" className="pt-2">
            <p className="text-sm whitespace-pre-wrap">{agent.capabilities || t('Nichts hinterlegt.')}</p>
          </TabsContent>
        </Tabs>
      </div>
      <div className="border-t p-4">
        <Button size="sm" variant="outline" onClick={() => onOpenInPaperclip(tab === 'capabilities' ? 'overview' : tab)}>
          <ExternalLink /> {t('In Paperclip öffnen')}
        </Button>
      </div>
    </div>
  )
}

/// Every agent of the company in front at a glance, read through Paperclip's page: as a list with the model changeable in place, or as a matrix of its skills.
export default function Team({ snapshot, view, onView, onReview, onDone }: { snapshot: Snapshot; view: TeamView; onView: (view: TeamView) => void; onReview: () => void; onDone: () => void }) {
  const company = snapshot.companies.find((known) => known.current)?.id ?? null
  const [roster, setRoster] = useState<Roster | null>(null)
  const [failed, setFailed] = useState<{ company: string | null; text: string } | null>(null)
  const [options, setOptions] = useState<AdapterOption[] | null>(null)
  const [round, setRound] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const [opened, setOpened] = useState<string | null>(null)

  useEffect(() => {
    if (!company) return
    let stale = false
    teamOverview()
      .then((next) => {
        if (stale) return
        setRoster(next)
        setFailed(null)
      })
      .catch((e: unknown) => !stale && setFailed({ company, text: errorMessage(e) }))
      .finally(() => !stale && setRefreshing(false))
    adapterOptions()
      .then((next) => !stale && setOptions(next))
      .catch(() => undefined)
    return () => {
      stale = true
    }
  }, [company, round])

  async function chooseModel(agent: RosterAgent, model: string) {
    setSaving(agent.id)
    try {
      await setAgentModel(agent.id, model)
      setRoster((current) => current && { ...current, agents: current.agents.map((known) => (known.id === agent.id ? { ...known, model } : known)) })
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(null)
    }
  }

  function openInPaperclip(agent: RosterAgent, section: string) {
    onDone()
    void menuAction(`paperclip.page.agents/${agent.urlKey}/${section}`)
  }

  const agents = roster?.company === company ? roster.agents : null
  const shown = agents?.find((agent) => agent.id === opened) ?? null
  const error = failed?.company === company ? failed.text : null

  const columns: Column<RosterAgent>[] = [
    {
      id: 'agent',
      header: t('Agent'),
      sort: (agent) => agent.name,
      cell: (agent) => (
        <span className="flex flex-col">
          <span className="font-medium">{agent.name}</span>
          <span className="text-muted-foreground">{agent.title ?? agent.role}</span>
        </span>
      ),
    },
    {
      id: 'model',
      header: t('Modell'),
      sort: (agent) => `${agent.adapterType} ${agent.model}`,
      cell: (agent) => (
        <div className="flex flex-col gap-1" onClick={(event) => event.stopPropagation()}>
          <span className="text-muted-foreground">{adapterName(agent.adapterType)}</span>
          <ModelSelect agent={agent} options={options} busy={saving === agent.id} onChange={(model) => void chooseModel(agent, model)} />
        </div>
      ),
    },
    {
      id: 'status',
      header: t('Status'),
      sort: (agent) => statusLabel(agent.status),
      cell: (agent) => <Badge variant={STATUS[agent.status]?.variant ?? 'outline'}>{statusLabel(agent.status)}</Badge>,
    },
    {
      id: 'skills',
      header: t('Skills'),
      sort: (agent) => agent.skills?.length ?? null,
      descFirst: true,
      cell: (agent) => (
        <span className="flex flex-wrap gap-1">
          {agent.skills === null ? '–' : agent.skills.slice(0, 3).map((skill) => (
            <Badge key={skill} variant="secondary" title={skill}>
              {skillName(skill)}
            </Badge>
          ))}
          {(agent.skills?.length ?? 0) > 3 && <Badge variant="outline">+{(agent.skills?.length ?? 0) - 3}</Badge>}
        </span>
      ),
    },
    {
      id: 'instructions',
      header: t('Anweisungen'),
      sort: (agent) => agent.instructions?.length ?? null,
      descFirst: true,
      cell: (agent) => (agent.instructions === null ? '–' : agent.instructions.length === 1 ? t('Eine Datei') : t('{count} Dateien', { count: agent.instructions.length })),
    },
    {
      id: 'last',
      header: t('Letzter Lauf'),
      sort: (agent) => agent.lastHeartbeatAt,
      descFirst: true,
      cell: (agent) => when(agent.lastHeartbeatAt),
    },
    {
      id: 'cost',
      header: t('Kosten im Monat'),
      sort: (agent) => agent.spentMonthlyCents,
      descFirst: true,
      align: 'end',
      cell: (agent) => dollars(agent.spentMonthlyCents),
    },
  ]

  const statuses = [...new Set(agents?.map((agent) => agent.status))]
  const filters: Filter<RosterAgent>[] = [{ id: 'status', label: t('Status'), column: 'status', options: statuses.map((status) => ({ id: status, label: statusLabel(status), test: (agent) => agent.status === status })) }]

  // Outside the table too: a company without agents has none, and the way back to another company must stay.
  const controls = company && (
    <>
      <ToggleGroup type="single" variant="outline" size="sm" value={view} onValueChange={(next) => (next === 'team' || next === 'skill-matrix' || next === 'company-check') && onView(next)}>
        <ToggleGroupItem value="team">{t('Liste')}</ToggleGroupItem>
        <ToggleGroupItem value="skill-matrix">{t('Skill-Matrix')}</ToggleGroupItem>
        <ToggleGroupItem value="company-check">{t('Firmencheck')}</ToggleGroupItem>
      </ToggleGroup>
      <CompanyPicker companies={snapshot.companies} />
      <Button
        size="icon-sm"
        variant="outline"
        aria-label={t('Aktualisieren')}
        title={t('Aktualisieren')}
        disabled={refreshing}
        onClick={() => {
          setRefreshing(true)
          setRound((count) => count + 1)
        }}
      >
        <RefreshCw className={refreshing ? 'animate-spin' : undefined} />
      </Button>
    </>
  )

  return (
    <NeedsPaperclip snapshot={snapshot}>
      {!company ? (
        <p className="text-sm text-muted-foreground">{t('Paperclip zeigt gerade keine Firma.')}</p>
      ) : error ? (
        <>
          <div className="flex justify-end gap-2">{controls}</div>
          <p className="flex items-start gap-2 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
        </>
      ) : agents === null ? (
        <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
      ) : agents.length === 0 ? (
        <>
          <div className="flex justify-end gap-2">{controls}</div>
          <p className="text-sm text-muted-foreground">{t('Diese Firma hat noch keine Agenten.')}</p>
        </>
      ) : view === 'company-check' && roster ? (
        <CompanyCheck roster={roster} controls={controls} onOpen={(agent) => setOpened(agent.id)} onSkillMatrix={() => onView('skill-matrix')} onReview={onReview} />
      ) : view === 'skill-matrix' ? (
        <SkillMatrix
          agents={agents}
          skills={roster?.skills ?? []}
          controls={controls}
          onOpen={(agent) => setOpened(agent.id)}
          onChanged={(agent, skills) => setRoster((current) => current && { ...current, agents: current.agents.map((known) => (known.id === agent ? { ...known, skills } : known)) })}
        />
      ) : (
        <DataTable
          rows={agents}
          rowKey={(agent) => agent.id}
          columns={columns}
          filters={filters}
          text={(agent) => [agent.name, agent.title, agent.role, agent.model, ...(agent.skills ?? [])].join(' ').toLowerCase()}
          searchLabel={t('Agenten durchsuchen')}
          initialSort={{ column: 'agent', desc: false }}
          onRowClick={(agent) => setOpened(agent.id)}
          actions={controls}
        />
      )}

      <Sheet open={shown !== null} onOpenChange={(isOpen) => !isOpen && setOpened(null)}>
        <SheetContent aria-describedby={undefined} className="gap-0 data-[side=right]:w-[min(36rem,100vw)] data-[side=right]:sm:max-w-none">
          <SheetHeader className="border-b">
            <SheetTitle>{shown?.name}</SheetTitle>
          </SheetHeader>
          {shown && <AgentDetails key={shown.id} agent={shown} onOpenInPaperclip={(section) => openInPaperclip(shown, section)} />}
        </SheetContent>
      </Sheet>
    </NeedsPaperclip>
  )
}
