import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, CircleAlert, LoaderCircle, Scale, Sparkles } from 'lucide-react'

import DataTable from '@/components/data-table'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { type Snapshot, type Team, askAssistant, companyInFront, errorMessage } from '@/lib/client'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import CompanyPicker from './CompanyPicker'
import NeedsPaperclip from './NeedsPaperclip'
import TemplateDetails from './TemplateDetails'
import { type Candidate, type Comparison, type Shortlist, candidates, comparePrompt, comparePromptSize, instructionsOf, isCollection, parseComparison, parseShortlist, searchPrompt, searchPromptSize } from './agent-finder'
import { useCollections } from './collections'
import { language } from './wizard/assistant'

const TEXTAREA = 'w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm font-normal outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

/// More columns than this no longer fit side by side.
const MOST = 4

const kilobytes = (characters: number) => Math.max(1, Math.round(characters / 1000))
const stars = (count: number) => new Intl.NumberFormat(document.documentElement.lang, { notation: 'compact', maximumFractionDigits: 1 }).format(count)
const day = (date: string) => new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date))
const words = (text: string) => text.split(/\s+/).filter(Boolean).length

function Failure({ text }: { text: string }) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertDescription className="break-words">{text}</AlertDescription>
    </Alert>
  )
}

interface Taking {
  /// Agents that are in the draft or company already.
  taken: ReadonlySet<string>
  takeLabel: string
  takenLabel: string
  onTake: (candidate: Candidate) => void
}

/// Finds the agents for a task, with Claude where the user turned the assistant on, and puts up to four of them side by side.
export function AgentFinder({ assistant, ...taking }: { assistant: boolean } & Taking) {
  const collections = useCollections()
  const pool = useMemo(() => candidates(collections), [collections])
  const byKey = useMemo(() => new Map(pool.map((candidate) => [candidate.key, candidate])), [pool])
  const [task, setTask] = useState('')
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shortlist, setShortlist] = useState<Shortlist | null>(null)
  const [picks, setPicks] = useState<string[]>([])
  const [comparing, setComparing] = useState(false)
  // By the task and the agents it was made for, so a changed choice does not show an old verdict.
  const [comparison, setComparison] = useState<{ about: string; result: Comparison } | null>(null)

  const picked = useMemo(() => picks.flatMap((key) => byKey.get(key) ?? []), [picks, byKey])
  const full = picks.length >= MOST
  const toggle = (key: string) => setPicks((known) => (known.includes(key) ? known.filter((other) => other !== key) : known.length < MOST ? [...known, key] : known))

  async function search() {
    setSearching(true)
    setError(null)
    try {
      const asked = pool
      const next = parseShortlist(await askAssistant(searchPrompt(task, asked, language())), asked)
      if (next === null) throw new Error(t('Die Antwort des Assistenten war unverständlich. Bitte noch einmal versuchen.'))
      setShortlist(next)
      setPicks(next.candidates.slice(0, 3).map((found) => found.key))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSearching(false)
    }
  }

  const about = `${task}\n${picks.join('\n')}`

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t('Welche Aufgabe soll der Agent übernehmen?')}
        <textarea rows={2} value={task} disabled={searching} onChange={(event) => setTask(event.target.value)} placeholder={t('Zum Beispiel: Pull Requests auf Sicherheitslücken prüfen und Funde erklären')} className={TEXTAREA} />
      </label>

      {comparing ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <Button size="sm" variant="ghost" className="self-start" onClick={() => setComparing(false)}>
            <ArrowLeft /> {t('Zurück zur Auswahl')}
          </Button>
          <Compare key={picks.join('\n')} picked={picked} task={task} assistant={assistant} shortlist={shortlist} comparison={comparison?.about === about ? comparison.result : null} onComparison={(result) => setComparison({ about, result })} {...taking} />
        </div>
      ) : (
        <>
          {assistant ? (
            <div className="flex flex-col gap-2 rounded-md border p-3 text-sm">
              <span className="font-medium">{t('Das bekommt Claude')}</span>
              <ul className="flex list-disc flex-col gap-0.5 pl-5 text-xs text-muted-foreground">
                <li>{t('deine Aufgabe')}</li>
                <li>{t('Namen und Kurzbeschreibungen von {count} Agenten, etwa {size} kB', { count: pool.length, size: kilobytes(searchPromptSize(pool)) })}</li>
              </ul>
              <p className="text-xs text-muted-foreground">{t('Claude Code läuft ohne Werkzeuge und zählt gegen dein Abo.')}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" disabled={searching || !task.trim()} onClick={() => void search()}>
                  {searching ? <LoaderCircle className="animate-spin" /> : <Sparkles />} {t('Mit Claude suchen')}
                </Button>
                {searching && <span className="text-xs text-muted-foreground">{t('Claude denkt nach, das dauert bis zu einer Minute …')}</span>}
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{t('Mit dem KI-Assistenten sucht Claude die passenden Agenten und vergleicht sie. Einschalten im Zahnrad unter App → KI-Assistent.')}</p>
          )}

          {error && <Failure text={error} />}

          {shortlist && (
            <section className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t('Vorschläge von Claude')}</span>
              {shortlist.candidates.length === 0 && <p className="text-sm text-muted-foreground">{t('Claude fand keinen passenden Agenten.')}</p>}
              {shortlist.candidates.map((found) => {
                const candidate = byKey.get(found.key)
                if (!candidate) return null
                const checked = picks.includes(found.key)
                return (
                  <label key={found.key} className="flex items-start gap-2 rounded-md border p-2 text-sm">
                    <input type="checkbox" className="mt-1 size-4 accent-primary" checked={checked} disabled={!checked && full} onChange={() => toggle(found.key)} aria-label={candidate.agent.name} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{candidate.agent.name}</span>
                        <Badge variant="secondary">{t('{fit} % passend', { fit: found.fit })}</Badge>
                        <span className="text-xs text-muted-foreground">{candidate.origin.name}</span>
                        {taking.taken.has(found.key) && <span className="flex items-center gap-1 text-xs text-primary"><Check aria-hidden className="size-3" /> {taking.takenLabel}</span>}
                      </span>
                      {found.why && <span className="text-xs text-muted-foreground">{found.why}</span>}
                    </span>
                  </label>
                )
              })}
              {shortlist.missing && <p className="text-xs text-muted-foreground">{t('Das deckt keiner ab: {missing}', { missing: shortlist.missing })}</p>}
            </section>
          )}

          <section className="flex min-h-0 flex-col gap-2">
            <span className="text-sm font-medium">{t('Alle Agenten')}</span>
            <DataTable
              rows={pool}
              rowKey={(candidate) => candidate.key}
              text={(candidate) => candidate.text}
              searchLabel={t('{count} Agenten aus Vorlagen und Sammlungen durchsuchen …', { count: pool.length })}
              onRowClick={(candidate) => toggle(candidate.key)}
              columns={[
                {
                  id: 'pick',
                  header: '',
                  className: 'w-8',
                  cell: (candidate) => {
                    const checked = picks.includes(candidate.key)
                    return <input type="checkbox" aria-label={candidate.agent.name} checked={checked} disabled={!checked && full} onChange={() => toggle(candidate.key)} onClick={(event) => event.stopPropagation()} className="size-4 accent-primary" />
                  },
                },
                { id: 'name', header: t('Name'), sort: (candidate) => candidate.agent.name, className: 'font-medium', cell: (candidate) => candidate.agent.name },
                { id: 'summary', header: t('Beschreibung'), cell: (candidate) => <span className="line-clamp-2 text-xs text-muted-foreground">{candidate.summary || '–'}</span> },
                { id: 'origin', header: t('Herkunft'), sort: (candidate) => candidate.origin.name, className: 'text-xs', cell: (candidate) => candidate.origin.name },
                { id: 'stars', header: t('Sterne'), sort: (candidate) => candidate.stars, descFirst: true, align: 'end', cell: (candidate) => stars(candidate.stars) },
              ]}
              filters={[
                { id: 'origin', label: t('Herkunft'), options: [...new Set(pool.map((candidate) => candidate.origin))].map((origin) => ({ id: origin.id, label: origin.name, test: (candidate: Candidate) => candidate.origin === origin })) },
                {
                  id: 'picked',
                  label: t('Vergleich'),
                  options: [{ id: 'in', label: t('Zum Vergleich ausgewählt'), test: (candidate) => picks.includes(candidate.key) }],
                },
              ]}
              className="max-h-[50vh]"
            />
          </section>

          <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t bg-background py-2 text-sm">
            <span className="flex-1">{t('{count} von höchstens {most} zum Vergleich ausgewählt', { count: picks.length, most: MOST })}</span>
            {picks.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setPicks([])}>
                {t('Keine')}
              </Button>
            )}
            <Button size="sm" disabled={picks.length === 0} onClick={() => setComparing(true)}>
              <Scale /> {t('Vergleichen')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2 text-xs">
      <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

/// The picked agents side by side: where each comes from, what it brings, its instructions, and Claude's view on the task.
function Compare({ picked, task, assistant, shortlist, comparison, onComparison, taken, takeLabel, takenLabel, onTake }: { picked: Candidate[]; task: string; assistant: boolean; shortlist: Shortlist | null; comparison: Comparison | null; onComparison: (result: Comparison) => void } & Taking) {
  const [texts, setTexts] = useState<Map<string, string | null> | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [thinking, setThinking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stale = false
    instructionsOf(picked)
      .then((next) => !stale && setTexts(next))
      .catch((e: unknown) => !stale && setLoadError(errorMessage(e)))
    return () => {
      stale = true
    }
  }, [picked])

  async function ask() {
    if (!texts) return
    setThinking(true)
    setError(null)
    try {
      const next = parseComparison(await askAssistant(comparePrompt(task, picked, texts, language())), picked)
      if (next === null) throw new Error(t('Die Antwort des Assistenten war unverständlich. Bitte noch einmal versuchen.'))
      onComparison(next)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setThinking(false)
    }
  }

  const best = comparison?.best ? picked.find((candidate) => candidate.key === comparison.best) : undefined

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      {loadError && <Failure text={loadError} />}
      {assistant && texts && (
        <div className="flex flex-col gap-2 rounded-md border p-3 text-sm">
          <span className="font-medium">{t('Das bekommt Claude')}</span>
          <ul className="flex list-disc flex-col gap-0.5 pl-5 text-xs text-muted-foreground">
            <li>{t('deine Aufgabe')}</li>
            <li>{t('die Anweisungen dieser {count} Agenten, etwa {size} kB', { count: picked.length, size: kilobytes(comparePromptSize(texts)) })}</li>
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={thinking || !task.trim()} onClick={() => void ask()}>
              {thinking ? <LoaderCircle className="animate-spin" /> : <Sparkles />} {t('Mit Claude vergleichen')}
            </Button>
            {!task.trim() && <span className="text-xs text-muted-foreground">{t('Dafür oben die Aufgabe beschreiben.')}</span>}
            {thinking && <span className="text-xs text-muted-foreground">{t('Claude denkt nach, das dauert bis zu einer Minute …')}</span>}
          </div>
        </div>
      )}
      {error && <Failure text={error} />}
      {comparison && (
        <Alert>
          <Sparkles />
          <AlertDescription className="flex flex-col gap-1">
            <span className="font-medium text-foreground">{best ? t('Claude empfiehlt {agent}', { agent: best.agent.name }) : t('Claudes Einschätzung')}</span>
            {comparison.verdict && <span>{comparison.verdict}</span>}
          </AlertDescription>
        </Alert>
      )}

      <div className="overflow-x-auto pb-2">
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${picked.length}, minmax(18rem, 1fr))` }}>
          {picked.map((candidate) => {
            const text = texts?.get(candidate.key)
            const assessment = comparison?.agents[candidate.key]
            const found = shortlist?.candidates.find((known) => known.key === candidate.key)
            const isTaken = taken.has(candidate.key)
            return (
              <section key={candidate.key} aria-label={candidate.agent.name} className={cn('flex min-w-0 flex-col gap-3 rounded-md border p-3', comparison?.best === candidate.key && 'border-primary')}>
                <div className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{candidate.agent.name}</span>
                    {comparison?.best === candidate.key && <Badge>{t('Empfehlung')}</Badge>}
                  </span>
                  {candidate.summary && <span className="text-xs text-muted-foreground">{candidate.summary}</span>}
                </div>
                <dl className="flex flex-col gap-1">
                  <Fact label={t('Herkunft')}>{candidate.origin.name}</Fact>
                  {candidate.group && <Fact label={t('Gruppe')}>{candidate.group}</Fact>}
                  <Fact label={t('Lizenz')}>{candidate.license ?? '–'}</Fact>
                  <Fact label={t('Sterne')}>{stars(candidate.stars)}</Fact>
                  <Fact label={t('Stand')}>{day(candidate.updated)}</Fact>
                  <Fact label={t('Skills')}>{candidate.agent.skills.join(', ') || '–'}</Fact>
                  {candidate.agent.adapterType && <Fact label={t('KI')}>{[candidate.agent.adapterType, candidate.agent.model].filter(Boolean).join(' · ')}</Fact>}
                  <Fact label={t('Anweisungen')}>{text === undefined ? <LoaderCircle className="size-3 animate-spin" /> : text === null ? t('keine') : t('{count} Wörter', { count: words(text) })}</Fact>
                </dl>
                {assessment ? (
                  <div className="flex flex-col gap-1 text-xs">
                    <span className="font-medium">{t('Eignung laut Claude: {fit} %', { fit: assessment.fit })}</span>
                    {assessment.strengths.length > 0 && (
                      <>
                        <span className="mt-1 font-medium">{t('Stärken')}</span>
                        <ul className="flex list-disc flex-col gap-0.5 pl-4">
                        {assessment.strengths.map((strength) => (
                          <li key={strength}>{strength}</li>
                        ))}
                        </ul>
                      </>
                    )}
                    {assessment.weaknesses.length > 0 && (
                      <>
                        <span className="mt-1 font-medium">{t('Schwächen')}</span>
                        <ul className="flex list-disc flex-col gap-0.5 pl-4 text-muted-foreground">
                          {assessment.weaknesses.map((weakness) => (
                            <li key={weakness}>{weakness}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                ) : (
                  found && (
                    <div className="flex flex-col gap-0.5 text-xs">
                      <span className="font-medium">{t('Eignung laut Suche: {fit} %', { fit: found.fit })}</span>
                      {found.why && <span className="text-muted-foreground">{found.why}</span>}
                    </div>
                  )
                )}
                <Button size="sm" variant={comparison?.best === candidate.key ? 'default' : 'outline'} disabled={isTaken} onClick={() => onTake(candidate)}>
                  {isTaken ? (
                    <>
                      <Check /> {takenLabel}
                    </>
                  ) : (
                    takeLabel
                  )}
                </Button>
                <details open className="flex min-h-0 flex-col gap-1 text-xs">
                  <summary className="cursor-pointer font-medium">{t('Anweisungen')}</summary>
                  {text ? <pre className="mt-1 max-h-96 overflow-auto rounded bg-muted/40 p-2 font-mono text-[11px] whitespace-pre-wrap">{text}</pre> : text === null && <p className="text-muted-foreground">{t('Diese Vorlage bringt für den Agenten keine Anweisungen mit.')}</p>}
                </details>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/// Takes the chosen agent into the company in front the way the catalog does, with the agent picked already.
function InFront({ snapshot, assistant, onDone }: { snapshot: Snapshot; assistant: boolean; onDone: () => void }) {
  const [team, setTeam] = useState<Team | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [chosen, setChosen] = useState<Candidate | null>(null)

  useEffect(() => {
    let stale = false
    companyInFront()
      .then((next) => !stale && setTeam(next))
      .catch((e: unknown) => !stale && setError(errorMessage(e)))
    return () => {
      stale = true
    }
  }, [])

  if (error) return <Failure text={error} />
  if (team === undefined) return <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
  if (team === null) return <p className="text-sm text-muted-foreground">{t('Paperclip zeigt gerade keine Firma.')}</p>
  return (
    <>
      {/* The finder stays mounted behind the import, so the task, Claude's answer and the choice are there on the way back. */}
      <div className={cn('flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto', chosen && 'hidden')}>
        <div className="flex justify-end">
          <CompanyPicker companies={snapshot.companies} />
        </div>
        <AgentFinder assistant={assistant} taken={new Set()} takeLabel={t('Zu {company} hinzufügen', { company: team.name })} takenLabel="" onTake={setChosen} />
      </div>
      {chosen && (
        <TemplateDetails
          key={chosen.key}
          mode={isCollection(chosen.origin) ? 'add-agents' : 'merge'}
          team={team}
          picked={isCollection(chosen.origin) ? { kind: 'collection', collection: chosen.origin } : { kind: 'catalog', template: chosen.origin }}
          initialPicks={[chosen.agent.slug]}
          snapshot={snapshot}
          icon={null}
          summary={null}
          onBack={() => setChosen(null)}
          onDone={onDone}
        />
      )}
    </>
  )
}

/// Finds the agent for a task and adds it to the company in front.
export default function FindAgent({ snapshot, assistant, onDone }: { snapshot: Snapshot; assistant: boolean; onDone: () => void }) {
  const company = snapshot.companies.find((known) => known.current)?.id ?? null
  return <NeedsPaperclip snapshot={snapshot}>{company ? <InFront key={company} snapshot={snapshot} assistant={assistant} onDone={onDone} /> : <p className="text-sm text-muted-foreground">{t('Paperclip zeigt gerade keine Firma.')}</p>}</NeedsPaperclip>
}
