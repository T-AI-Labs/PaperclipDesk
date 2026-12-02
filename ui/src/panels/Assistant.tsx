import { useEffect, useState } from 'react'
import { ExternalLink, KeyRound, LoaderCircle, Sparkles } from 'lucide-react'
import { toast } from '@/lib/notifications'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type AssistantSource, type PageProps, assistantSources, errorMessage, openProjectLink, setAssistantKey } from '@/lib/client'
import { type Message, t } from '@/i18n'

const failed = (e: unknown) => toast.error(errorMessage(e))

/// The CLIs bring the user's own sign-in, so they are named by what pays for them.
const CLI_LABELS: Record<string, Message> = { claude_code: 'Claude-Abo über Claude Code', codex_cli: 'ChatGPT-Abo oder OpenAI-Konto über die Codex CLI', gemini_cli: 'Google-Konto über die Gemini CLI' }
const CLI_HINTS: Record<string, Message> = { claude_code: 'Zählt gegen dein Claude-Abo.', codex_cli: 'Zählt gegen dein ChatGPT-Abo oder dein OpenAI-Guthaben.', gemini_cli: 'Mit einem Google-Konto gibt es ein kostenloses Kontingent.' }

const label = (source: AssistantSource) => (source.needsKey ? source.label : t(CLI_LABELS[source.id] ?? 'Claude-Abo über Claude Code'))

function hint(source: AssistantSource) {
  if (!source.needsKey) return source.ready ? t(CLI_HINTS[source.id] ?? 'Zählt gegen dein Claude-Abo.') : t('{name} ist nicht installiert.', { name: source.label })
  return source.freeKey ? t('Kostenloser API-Schlüssel') : t('Mit eigenem API-Schlüssel, nach Verbrauch bezahlt')
}

function KeyForm({ source, onStored }: { source: AssistantSource; onStored: () => void }) {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)

  function store(next: string) {
    setBusy(true)
    setAssistantKey(source.id, next)
      .then(() => {
        setKey('')
        toast.success(next ? t('Schlüssel gespeichert.') : t('Schlüssel entfernt.'))
        onStored()
      })
      .catch(failed)
      .finally(() => setBusy(false))
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="assistant-key">{t('API-Schlüssel für {provider}', { provider: source.label })}</Label>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (key.trim()) store(key.trim())
        }}
      >
        <Input id="assistant-key" type="password" autoComplete="off" value={key} placeholder={source.ready ? '••••••••' : ''} onChange={(event) => setKey(event.target.value)} className="font-mono" />
        <Button type="submit" size="sm" disabled={busy || !key.trim()}>
          {busy ? <LoaderCircle className="animate-spin" /> : <KeyRound />} {t('Speichern')}
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="link" size="sm" className="px-0" onClick={() => void openProjectLink({ assistant_key: source.id }).catch(failed)}>
          <ExternalLink /> {source.freeKey ? t('Kostenlosen Schlüssel bei {provider} holen', { provider: source.label }) : t('Schlüssel bei {provider} erstellen', { provider: source.label })}
        </Button>
        {source.ready && (
          <Button variant="ghost" size="sm" className="ml-auto" disabled={busy} onClick={() => store('')}>
            {t('Schlüssel entfernen')}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{t('Windows bewahrt den Schlüssel in der Anmeldeinformationsverwaltung auf; die App zeigt ihn nicht wieder an.')}</p>
      {source.id === 'google' && <p className="text-xs text-muted-foreground">{t('Im kostenlosen Tarif darf Google nutzen, was du sendest, um seine Produkte zu verbessern; beim Zusammenstellen und Bewerten gehören die Anweisungen deiner Agenten dazu.')}</p>}
    </div>
  )
}

/// Where the assistant's answers come from: off, the user's Claude Code, or a provider with a key of the user's own.
export default function Assistant({ settings, saving, save }: PageProps) {
  const [sources, setSources] = useState<AssistantSource[] | null>(null)
  const load = () => void assistantSources().then(setSources).catch(failed)
  useEffect(load, [])

  if (!sources) return <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
  const current = sources.find((source) => source.id === settings.assistant)
  const model = current?.models.some((known) => known.id === settings.assistant_model) ? settings.assistant_model : current?.defaultModel

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" /> {t('Woher die Antworten kommen')}
        </CardTitle>
        <CardDescription>{t('Hilft in den Assistenten mit Fragen und Vorschlägen. Die App gibt der KI deine Beschreibung, deine Antworten und den Vorlagenkatalog, beim Zusammenstellen und Bewerten auch, was sie dir vor dem Senden aus der Firma zeigt.')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div role="radiogroup" aria-label={t('KI-Assistent')} className="flex flex-col divide-y rounded-lg border">
          {[null, ...sources].map((source) => (
            <label key={source?.id ?? 'off'} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 has-disabled:cursor-default has-disabled:opacity-50">
              <input
                type="radio"
                name="assistant-source"
                className="size-4 accent-primary"
                checked={settings.assistant === (source?.id ?? 'off')}
                disabled={saving || (source !== null && !source.needsKey && !source.ready)}
                onChange={() => void save({ ...settings, assistant: source?.id ?? 'off', assistant_model: '' }, '')}
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm">{source ? label(source) : t('Aus')}</span>
                {source && <span className="text-xs text-muted-foreground">{hint(source)}</span>}
              </span>
              {source?.needsKey && !source.ready && <Badge variant="outline">{t('Schlüssel fehlt')}</Badge>}
            </label>
          ))}
        </div>

        {current && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="assistant-model">{t('Modell')}</Label>
            <Select value={model} disabled={saving} onValueChange={(next) => void save({ ...settings, assistant_model: next }, '')}>
              <SelectTrigger id="assistant-model" className="w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {current.models.map((known) => (
                  <SelectItem key={known.id} value={known.id}>
                    {known.free ? `${known.label} · ${t('kostenlos')}` : known.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {current?.needsKey && <KeyForm key={current.id} source={current} onStored={load} />}
      </CardContent>
    </Card>
  )
}
