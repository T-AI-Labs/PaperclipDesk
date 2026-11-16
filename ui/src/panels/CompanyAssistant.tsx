import { useEffect, useState } from 'react'
import { Check, CircleAlert, LoaderCircle, Sparkles } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { type AdapterOption, type Roster, type RosterAgent, type Snapshot, adapterOptions, addToCompany, agentInstructionFile, askAssistant, companyTemplateFiles, errorMessage, setAgentCapabilities, setAgentInstructionFile, setAgentModel, setAgentSkill, teamOverview } from '@/lib/client'
import { t } from '@/i18n'
import CompanyPicker from './CompanyPicker'
import { FindingCard } from './CompanyCheck'
import InstructionsCompare from './InstructionsCompare'
import NeedsPaperclip from './NeedsPaperclip'
import { type Advice, type Suggestion, parse, prompt } from './company-assistant'
import { checkCompany } from './company-check'
import { language } from './wizard/assistant'
import { companyFile } from './wizard/compose'

const TEXTAREA = 'w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

type Outcome = { done: true } | { done: false; error: string }

/// A catalog skill goes to Paperclip as a package of its own, with the file of its company around it.
async function loadCatalogSkill(suggestion: Extract<Suggestion, { kind: 'catalog-skill' }>, roster: Roster, company: string) {
  const files = await companyTemplateFiles({ catalog: suggestion.template })
  const folder = `skills/${suggestion.slug}/`
  const skill = Object.fromEntries(Object.entries(files).filter(([path]) => path.startsWith(folder)))
  await addToCompany({ inline: { ...skill, 'COMPANY.md': companyFile(company, '', []) } }, { company: roster.company, agents: [], tops: [], boss: null, skillHolders: suggestion.agents }, {}, [], {})
}

function apply(suggestion: Suggestion, roster: Roster, company: string, agent: RosterAgent | undefined): Promise<unknown> {
  switch (suggestion.kind) {
    case 'skill':
      return setAgentSkill(suggestion.agent, suggestion.skill, suggestion.on)
    case 'catalog-skill':
      return loadCatalogSkill(suggestion, roster, company)
    case 'model':
      return setAgentModel(suggestion.agent, suggestion.model)
    case 'capabilities':
      return setAgentCapabilities(suggestion.agent, suggestion.text)
    case 'instructions':
      return setAgentInstructionFile(suggestion.agent, agent?.entryFile ?? 'AGENTS.md', suggestion.content)
  }
}

function title(suggestion: Suggestion, roster: Roster) {
  const name = (id: string) => roster.agents.find((agent) => agent.id === id)?.name ?? id
  const skill = (key: string) => key.split('/').pop() ?? key
  switch (suggestion.kind) {
    case 'skill':
      return t(suggestion.on ? '{agent} bekommt {skill}' : '{agent} gibt {skill} ab', { agent: name(suggestion.agent), skill: skill(suggestion.skill) })
    case 'catalog-skill':
      return t('{skill} aus dem Katalog laden, für: {agents}', { skill: suggestion.slug, agents: suggestion.agents.map(name).join(', ') || '–' })
    case 'model':
      return t('{agent} läuft mit {model}', { agent: name(suggestion.agent), model: suggestion.model })
    case 'capabilities':
      return t('Neue Fähigkeiten für {agent}', { agent: name(suggestion.agent) })
    case 'instructions':
      return t('Neue Anweisungen für {agent}', { agent: name(suggestion.agent) })
  }
}

/// Lets Claude propose changes to the company in front, toward what the user wants or, as a `review`, wherever it sees the company fall short. Nothing leaves before the user has seen what goes out, and nothing changes before they accepted it.
function Composer({ snapshot, company, review }: { snapshot: Snapshot; company: string; review: boolean }) {
  const [roster, setRoster] = useState<Roster | null>(null)
  const [options, setOptions] = useState<AdapterOption[]>([])
  const [files, setFiles] = useState<Record<string, string> | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [wish, setWish] = useState('')
  const [withInstructions, setWithInstructions] = useState(true)
  const [thinking, setThinking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [advice, setAdvice] = useState<Advice | null>(null)
  const [accepted, setAccepted] = useState<Set<number>>(new Set())
  const [outcomes, setOutcomes] = useState<Record<number, Outcome>>({})
  const [applying, setApplying] = useState(false)
  // After an accepted change the next question must see the company as it is now.
  const [round, setRound] = useState(0)

  useEffect(() => {
    let stale = false
    Promise.all([teamOverview(), adapterOptions()])
      .then(async ([next, adapters]) => {
        if (stale || !next) return
        const texts = await Promise.all(next.agents.map(async (agent) => [agent.id, agent.entryFile && agent.instructions?.includes(agent.entryFile) ? await agentInstructionFile(agent.id, agent.entryFile).catch(() => null) : null] as const))
        if (stale) return
        setRoster(next)
        setOptions(adapters)
        setFiles(Object.fromEntries(texts.filter((entry): entry is readonly [string, string] => entry[1] !== null)))
      })
      .catch((e: unknown) => !stale && setLoadError(errorMessage(e)))
    return () => {
      stale = true
    }
  }, [company, round])

  if (loadError) {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertDescription className="break-words">{loadError}</AlertDescription>
      </Alert>
    )
  }
  if (!roster || !files) return <LoaderCircle className="size-4 animate-spin text-muted-foreground" />

  const ready = roster
  const kilobytes = Math.max(1, Math.round(Object.values(files).reduce((sum, file) => sum + file.length, 0) / 1000))
  const name = snapshot.companies.find((known) => known.current)?.name ?? ''

  async function ask() {
    setThinking(true)
    setError(null)
    setAdvice(null)
    setOutcomes({})
    try {
      const sent = withInstructions ? files : null
      const next = parse(await askAssistant(prompt(review ? { review: checkCompany(ready) } : { wish }, ready, options, sent, language())), ready, options, sent)
      if (next === null) throw new Error(t('Die Antwort des Assistenten war unverständlich. Bitte noch einmal versuchen.'))
      setAdvice(next)
      setAccepted(new Set())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setThinking(false)
    }
  }

  async function applyAccepted(suggestions: Suggestion[]) {
    setApplying(true)
    for (const [index, suggestion] of suggestions.entries()) {
      if (!accepted.has(index) || outcomes[index]?.done) continue
      const outcome: Outcome = await apply(suggestion, ready, name, ready.agents.find((agent) => 'agent' in suggestion && agent.id === suggestion.agent)).then(
        (): Outcome => ({ done: true }),
        (e: unknown): Outcome => ({ done: false, error: errorMessage(e) }),
      )
      setOutcomes((known) => ({ ...known, [index]: outcome }))
    }
    setApplying(false)
    setRound((count) => count + 1)
  }

  const open = advice?.suggestions.filter((_, index) => accepted.has(index) && !outcomes[index]?.done).length ?? 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      <div className="flex justify-end">
        <CompanyPicker companies={snapshot.companies} />
      </div>
      {review ? (
        <p className="text-sm">{t('Claude liest {company} als Ganzes und sagt, wo die Firma hakt und was sie besser oder günstiger macht.', { company: name })}</p>
      ) : (
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t('Was soll {company} danach können?', { company: name })}
          <textarea rows={3} value={wish} disabled={thinking} onChange={(event) => setWish(event.target.value)} placeholder={t('Zum Beispiel: Releases mit Changelog ausliefern und jede Änderung testen lassen')} className={`${TEXTAREA} font-normal`} />
        </label>
      )}

      <div className="flex flex-col gap-2 rounded-md border p-3 text-sm">
        <span className="font-medium">{t('Das bekommt Claude')}</span>
        <ul className="flex list-disc flex-col gap-0.5 pl-5 text-xs text-muted-foreground">
          {review ? (
            <>
              <li>{t('Namen, Rollen, Berichtslinien, Modelle, Skills, Fähigkeiten, Status und Kosten von {count} Agenten', { count: ready.agents.length })}</li>
              <li>{t('die Befunde des Firmenchecks')}</li>
            </>
          ) : (
            <>
              <li>{t('deine Beschreibung')}</li>
              <li>{t('Namen, Rollen, Modelle, Skills und Fähigkeiten von {count} Agenten', { count: ready.agents.length })}</li>
            </>
          )}
          <li>{t('die {count} Skills der Firma und den Vorlagenkatalog', { count: ready.skills.length })}</li>
        </ul>
        <div className="flex items-center gap-2">
          <Switch id="assistant-instructions" checked={withInstructions} disabled={thinking} onCheckedChange={setWithInstructions} />
          <Label htmlFor="assistant-instructions" className="text-xs font-normal">
            {t('Auch die Anweisungen der Agenten, etwa {size} kB', { size: kilobytes })}
          </Label>
        </div>
        <p className="text-xs text-muted-foreground">{withInstructions ? t('Claude Code läuft ohne Werkzeuge und zählt gegen dein Abo.') : t('Ohne die Anweisungen kann Claude keine neuen vorschlagen. Claude Code läuft ohne Werkzeuge und zählt gegen dein Abo.')}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={thinking || applying || (!review && !wish.trim())} onClick={() => void ask()}>
          {thinking ? <LoaderCircle className="animate-spin" /> : <Sparkles />} {review ? t('Bewerten lassen') : t('An Claude senden')}
        </Button>
        {thinking && <span className="text-xs text-muted-foreground">{t('Claude denkt nach, das dauert bis zu einer Minute …')}</span>}
      </div>

      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription className="break-words">{error}</AlertDescription>
        </Alert>
      )}

      {advice && (
        <div className="flex flex-col gap-2">
          {advice.verdict && (
            <div className="flex flex-col gap-1 rounded-md bg-muted/40 p-3 text-sm">
              <span className="font-medium">{t('Urteil von Claude')}</span>
              <p className="whitespace-pre-wrap">{advice.verdict}</p>
            </div>
          )}
          {advice.findings.map((finding) => (
            <FindingCard key={finding.key} finding={finding} />
          ))}
          {review && <h3 className="mt-2 text-sm font-medium">{t('Vorschläge')}</h3>}
          {advice.suggestions.length === 0 &&<p className="text-sm text-muted-foreground">{t('Claude schlägt keine Änderung vor.')}</p>}
          {advice.suggestions.map((suggestion, index) => {
            const outcome = outcomes[index]
            const agent = 'agent' in suggestion ? ready.agents.find((known) => known.id === suggestion.agent) : undefined
            return (
              <div key={index} className="flex flex-col gap-2 rounded-md border p-3">
                <label className="flex items-start gap-2 text-sm">
                  {outcome?.done ? (
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
                  ) : (
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={accepted.has(index)}
                      disabled={applying}
                      onChange={() =>
                        setAccepted((known) => {
                          const next = new Set(known)
                          if (!next.delete(index)) next.add(index)
                          return next
                        })
                      }
                    />
                  )}
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium">{title(suggestion, ready)}</span>
                    {suggestion.why && <span className="text-xs text-muted-foreground">{suggestion.why}</span>}
                  </span>
                </label>
                {!outcome?.done && suggestion.kind === 'capabilities' && <InstructionsCompare before={agent?.capabilities ?? null} after={suggestion.text} label={t('Vorschlag von Claude')} />}
                {!outcome?.done && suggestion.kind === 'instructions' && (
                  <>
                    <InstructionsCompare before={files[suggestion.agent] ?? null} after={suggestion.content} label={t('Vorschlag von Claude')} />
                    <p className="text-xs text-muted-foreground">{t('Das ersetzt die Datei {file} von {agent}. Der bisherige Text lässt sich hier nicht wiederherstellen.', { file: agent?.entryFile ?? 'AGENTS.md', agent: agent?.name ?? '' })}</p>
                  </>
                )}
                {outcome && !outcome.done && <p className="text-xs break-words text-destructive">{outcome.error}</p>}
              </div>
            )
          })}
          {advice.notes.length > 0 && (
            <div className="flex flex-col gap-1 rounded-md bg-muted/40 p-3 text-xs">
              <span className="font-medium">{t('Außerdem rät Claude')}</span>
              {advice.notes.map((note) => (
                <span key={note} className="text-muted-foreground">
                  {note}
                </span>
              ))}
            </div>
          )}
          {advice.suggestions.length > 0 && (
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={applying || open === 0} onClick={() => void applyAccepted(advice.suggestions)}>
                {applying && <LoaderCircle className="animate-spin" />} {t('{count} Vorschläge übernehmen', { count: open })}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function CompanyAssistant({ snapshot, enabled, review = false }: { snapshot: Snapshot; enabled: boolean; review?: boolean }) {
  const company = snapshot.companies.find((known) => known.current)?.id ?? null
  return (
    <NeedsPaperclip snapshot={snapshot}>
      {!enabled ? (
        <p className="text-sm text-muted-foreground">{t('Dafür braucht es den KI-Assistenten. Einschalten im Zahnrad unter App → KI-Assistent.')}</p>
      ) : company ? (
        <Composer key={`${company} ${review}`} snapshot={snapshot} company={company} review={review} />
      ) : (
        <p className="text-sm text-muted-foreground">{t('Paperclip zeigt gerade keine Firma.')}</p>
      )}
    </NeedsPaperclip>
  )
}
