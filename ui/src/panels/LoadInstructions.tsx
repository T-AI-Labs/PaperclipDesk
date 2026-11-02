import { useEffect, useMemo, useState } from 'react'
import { load } from 'js-yaml'
import { ArrowLeft, CircleAlert, LoaderCircle } from 'lucide-react'

import DataTable, { type Column } from '@/components/data-table'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type Roster, type RosterAgent, type Snapshot, agentInstructionFile, companyTemplateFiles, errorMessage, setAgentCapabilities, setAgentInstructionFile, teamOverview } from '@/lib/client'
import { toast } from '@/lib/notifications'
import { t } from '@/i18n'
import CompanyPicker from './CompanyPicker'
import InstructionsCompare from './InstructionsCompare'
import NeedsPaperclip from './NeedsPaperclip'
import { TEMPLATES } from './catalog'
import { collectionFiles, useCollections } from './collections'
import { OWN_TEMPLATES } from './own'

interface SourceAgent {
  key: string
  slug: string
  name: string
  title: string | null
  source: string
  files: () => Promise<Record<string, unknown>>
}

/// A file of the template's agent; `path` is where it lies in the agent's folder there.
interface Incoming {
  path: string
  text: string
}

/// An agent file as a package has it: its settings at the top, then what becomes the agent's instructions.
function splitAgentFile(text: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (!match) return { body: text, capabilities: null }
  const settings = load(match[1]) as { capabilities?: unknown } | null
  return { body: text.slice(match[0].length).trimStart(), capabilities: typeof settings?.capabilities === 'string' ? settings.capabilities : null }
}

const MAIN_FILE = 'AGENTS.md'

function Loader({ snapshot, onDone }: { snapshot: Snapshot; onDone: () => void }) {
  const collections = useCollections()
  const [roster, setRoster] = useState<Roster | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [picked, setPicked] = useState<{ source: SourceAgent; files: Incoming[]; capabilities: string | null } | null>(null)
  // What the user left out, and which file the comparison shows, by the path in the template.
  const [leftOut, setLeftOut] = useState<Set<string>>(new Set())
  const [shown, setShown] = useState(MAIN_FILE)
  // By agent: the text of the one picked before must not stand beside the next one's.
  const [current, setCurrent] = useState<{ agent: string; texts: Record<string, string> } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const company = snapshot.companies.find((known) => known.current)?.id ?? null

  useEffect(() => {
    let stale = false
    teamOverview()
      .then((next) => {
        if (stale) return
        setRoster(next)
        setTarget(next?.agents.find((agent) => agent.instructions !== null)?.id ?? null)
      })
      .catch((e: unknown) => !stale && setError(errorMessage(e)))
    return () => {
      stale = true
    }
  }, [company])

  const agent: RosterAgent | undefined = roster?.agents.find((known) => known.id === target)
  const entry = agent?.entryFile ?? 'AGENTS.md'
  // The template's main file becomes the agent's main file, whatever it is called; the others keep their names.
  const targetOf = (path: string) => (path === MAIN_FILE ? entry : path)
  const incoming = picked?.files.filter((file) => file.path === MAIN_FILE || file.path !== entry) ?? []
  const has = (path: string) => agent?.instructions?.includes(path) ?? false

  useEffect(() => {
    if (!picked || !agent) return
    let stale = false
    const existing = agent.instructions ?? []
    const paths = picked.files.map((file) => (file.path === MAIN_FILE ? entry : file.path)).filter((path) => existing.includes(path))
    Promise.all(paths.map(async (path) => [path, await agentInstructionFile(agent.id, path)] as const))
      .then((read) => !stale && setCurrent({ agent: agent.id, texts: Object.fromEntries(read) }))
      .catch((e: unknown) => !stale && setError(errorMessage(e)))
    return () => {
      stale = true
    }
  }, [picked, agent, entry])

  const rows = useMemo<SourceAgent[]>(
    () => [
      ...TEMPLATES.flatMap((template) => template.agents.map((source) => ({ key: `${template.id}/${source.slug}`, slug: source.slug, name: source.name, title: source.title, source: template.name, files: () => companyTemplateFiles({ catalog: template.id }) }))),
      ...OWN_TEMPLATES.flatMap((template) => template.agents.map((source) => ({ key: `${template.id}/${source.slug}`, slug: source.slug, name: source.name, title: source.title, source: template.name, files: () => Promise.resolve(template.files) }))),
      ...collections.flatMap((collection) => collection.agents.map((source) => ({ key: `${collection.id}/${source.slug}`, slug: source.slug, name: source.name, title: source.title, source: collection.name, files: () => collectionFiles(collection, [source.slug], []) }))),
    ],
    [collections],
  )

  const columns: Column<SourceAgent>[] = [
    { id: 'name', header: t('Agent'), sort: (row) => row.name, cell: (row) => <span className="font-medium">{row.name}</span> },
    { id: 'title', header: t('Rolle'), sort: (row) => row.title, cell: (row) => <span className="text-muted-foreground">{row.title}</span> },
    { id: 'source', header: t('Vorlage'), sort: (row) => row.source, cell: (row) => row.source },
  ]

  async function pick(source: SourceAgent) {
    setBusy(true)
    setError(null)
    try {
      const folder = `agents/${source.slug}/`
      const files = await source.files()
      const main = files[folder + MAIN_FILE]
      if (typeof main !== 'string') throw new Error(t('Diese Vorlage bringt für den Agenten keine Anweisungen mit.'))
      const { body, capabilities } = splitAgentFile(main)
      const others = Object.entries(files).flatMap(([path, file]) => (path.startsWith(folder) && path !== folder + MAIN_FILE && path.endsWith('.md') && typeof file === 'string' ? [{ path: path.slice(folder.length), text: file }] : []))
      setLeftOut(new Set())
      setShown(MAIN_FILE)
      setPicked({ source, files: [{ path: MAIN_FILE, text: body }, ...others], capabilities })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function replace() {
    if (!picked || !agent) return
    setBusy(true)
    setError(null)
    const chosen = incoming.filter((file) => !leftOut.has(file.path))
    let done = 0
    try {
      for (const file of chosen) {
        await setAgentInstructionFile(agent.id, targetOf(file.path), file.text)
        done += 1
      }
      if (picked.capabilities) await setAgentCapabilities(agent.id, picked.capabilities)
      toast.success(t('Anweisungen von {agent} ersetzt.', { agent: agent.name }))
      onDone()
    } catch (e) {
      // What was written stays written, and the user must know how far it got.
      setError(t('{done} von {count} Dateien übernommen: {error}', { done, count: chosen.length, error: errorMessage(e) }))
    } finally {
      setBusy(false)
    }
  }

  if (!roster && !error) return <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
  const targets = roster?.agents.filter((known) => known.instructions !== null) ?? []
  const loaded = current?.agent === agent?.id
  const shownFile = incoming.find((file) => file.path === shown) ?? incoming[0]
  const chosen = incoming.filter((file) => !leftOut.has(file.path))
  const replaced = chosen.map((file) => targetOf(file.path)).filter(has)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          {t('Anweisungen ersetzen für')}
          <Select value={target ?? ''} disabled={busy} onValueChange={(next) => setTarget(next)}>
            <SelectTrigger size="sm" className="h-8 w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {targets.map((known) => (
                <SelectItem key={known.id} value={known.id}>
                  {known.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {busy && <LoaderCircle className="size-4 animate-spin text-muted-foreground" />}
        </label>
        <CompanyPicker companies={snapshot.companies} />
      </div>

      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription className="break-words">{error}</AlertDescription>
        </Alert>
      )}

      {targets.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('Diese Firma hat noch keine Agenten.')}</p>
      ) : picked && agent ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          {incoming.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {incoming.map((file) => (
                <span key={file.path} className={`flex items-center gap-2 rounded-md border px-2 py-1 ${file.path === shownFile?.path ? 'border-primary' : ''}`}>
                  <input
                    type="checkbox"
                    aria-label={t('{file} übernehmen', { file: targetOf(file.path) })}
                    checked={!leftOut.has(file.path)}
                    disabled={busy}
                    onChange={() =>
                      setLeftOut((known) => {
                        const next = new Set(known)
                        if (!next.delete(file.path)) next.add(file.path)
                        return next
                      })
                    }
                  />
                  <button type="button" className="font-mono text-xs" onClick={() => setShown(file.path)}>
                    {targetOf(file.path)}
                  </button>
                  {!has(targetOf(file.path)) && <Badge variant="secondary">{t('Neue Datei')}</Badge>}
                </span>
              ))}
            </div>
          )}
          {loaded && shownFile ? <InstructionsCompare before={current?.texts[targetOf(shownFile.path)] ?? null} after={shownFile.text} label={picked.source.source} /> : <LoaderCircle className="size-4 animate-spin text-muted-foreground" />}
          {picked.capabilities && <InstructionsCompare before={agent.capabilities} after={picked.capabilities} label={t('Fähigkeiten aus {source}', { source: picked.source.source })} />}
          {replaced.length > 0 && <p className="text-xs text-muted-foreground">{t('Das ersetzt bei {agent}: {files}. Der bisherige Text lässt sich hier nicht wiederherstellen.', { agent: agent.name, files: replaced.join(', ') })}</p>}
          <div className="flex gap-2">
            <Button size="sm" disabled={busy || !loaded || chosen.length === 0} onClick={() => void replace()}>
              {t('Anweisungen ersetzen')}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setPicked(null)}>
              <ArrowLeft /> {t('Zurück')}
            </Button>
          </div>
        </div>
      ) : (
        <DataTable rows={rows} rowKey={(row) => row.key} columns={columns} text={(row) => `${row.name} ${row.title ?? ''} ${row.source}`.toLowerCase()} searchLabel={t('Agenten in Vorlagen durchsuchen')} initialSort={{ column: 'name', desc: false }} onRowClick={(row) => !busy && void pick(row)} />
      )}
    </>
  )
}

/// Replaces the instructions of an agent of the company in front with those of an agent from a template.
export default function LoadInstructions({ snapshot, onDone }: { snapshot: Snapshot; onDone: () => void }) {
  const company = snapshot.companies.find((known) => known.current)?.id ?? null
  return <NeedsPaperclip snapshot={snapshot}>{company ? <Loader key={company} snapshot={snapshot} onDone={onDone} /> : <p className="text-sm text-muted-foreground">{t('Paperclip zeigt gerade keine Firma.')}</p>}</NeedsPaperclip>
}
