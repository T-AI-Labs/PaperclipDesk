import { type ReactNode, useState } from 'react'
import { Check, LoaderCircle, Search } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { type RosterAgent, type RosterSkill, errorMessage, setAgentSkill } from '@/lib/client'
import { toast } from '@/lib/notifications'
import { t } from '@/i18n'

/// A row per agent and a column per skill of the company; a cell gives the skill to the agent or takes it away.
export default function SkillMatrix({ agents, skills, controls, onChanged, onOpen }: { agents: RosterAgent[]; skills: RosterSkill[]; controls: ReactNode; onChanged: (agent: string, skills: string[]) => void; onOpen: (agent: RosterAgent) => void }) {
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState<string | null>(null)

  // A skill an agent still names may be gone from the company's list; it must stay visible to be taken away.
  const known = new Set(skills.map((skill) => skill.key))
  const stale = [...new Set(agents.flatMap((agent) => agent.skills ?? []))].filter((key) => !known.has(key)).map((key) => ({ key, name: key.split('/').pop() ?? key }))
  const words = query.trim().toLowerCase()
  const columns = [...skills, ...stale].filter((skill) => `${skill.name} ${skill.key}`.toLowerCase().includes(words))

  async function toggle(agent: RosterAgent, skill: RosterSkill, on: boolean) {
    setSaving(`${agent.id} ${skill.key}`)
    try {
      const now = await setAgentSkill(agent.id, skill.key, on)
      onChanged(agent.id, now)
      // Paperclip answers without an error when it keeps a skill of its own, e.g. the one every agent has.
      if (now.includes(skill.key) !== on) toast.error(t('Paperclip legt diesen Skill bei {agent} selbst fest.', { agent: agent.name }))
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(null)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t('Skills durchsuchen')} placeholder={t('Skills durchsuchen')} className="pl-8" />
        </div>
        {controls}
      </div>
      {columns.length === 0 ? (
        <p className="text-sm text-muted-foreground">{words ? t('Keine Treffer') : t('Diese Firma hat noch keine Skills.')}</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto rounded-md border">
          <table className="border-separate border-spacing-0 text-xs">
            <thead>
              <tr>
                <th scope="col" className="sticky top-0 left-0 z-20 min-w-44 border-r border-b bg-muted px-3 py-2 text-left align-bottom font-medium">
                  {t('Agent')}
                </th>
                {columns.map((skill) => (
                  <th key={skill.key} scope="col" title={skill.key} className="sticky top-0 z-10 h-44 min-w-10 border-b bg-muted px-1 py-2 align-bottom font-medium">
                    <span className="mx-auto block max-h-40 rotate-180 truncate [writing-mode:vertical-rl]">{skill.name}</span>
                    <span className="mt-1 block text-center font-normal text-muted-foreground">{agents.filter((agent) => agent.skills?.includes(skill.key)).length}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {agents.map((agent) => (
                <tr key={agent.id}>
                  <th scope="row" className="sticky left-0 z-10 border-r border-b bg-background p-0 text-left font-normal">
                    <button type="button" onClick={() => onOpen(agent)} className="flex w-full flex-col px-3 py-1.5 text-left hover:bg-muted">
                      <span className="font-medium">{agent.name}</span>
                      <span className="text-muted-foreground">{agent.title ?? agent.role}</span>
                    </button>
                  </th>
                  {columns.map((skill) => {
                    const on = agent.skills?.includes(skill.key) ?? false
                    const busy = saving === `${agent.id} ${skill.key}`
                    const locked = agent.lockedSkills.includes(skill.key)
                    const label = t('{skill} bei {agent}', { skill: skill.name, agent: agent.name })
                    return (
                      <td key={skill.key} className="border-b p-0.5 text-center">
                        <button
                          type="button"
                          aria-pressed={on}
                          aria-label={label}
                          title={!agent.skillsSupported ? t('Dieser Adapter verwaltet keine Skills.') : locked ? t('Paperclip legt diesen Skill bei {agent} selbst fest.', { agent: agent.name }) : label}
                          disabled={!agent.skillsSupported || locked || saving !== null}
                          onClick={() => void toggle(agent, skill, !on)}
                          className={`grid size-8 place-items-center rounded-md border disabled:opacity-40 ${on ? 'border-primary/50 bg-primary/15 text-primary' : 'border-transparent hover:bg-muted'}`}
                        >
                          {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : on && <Check className="size-3.5" />}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
