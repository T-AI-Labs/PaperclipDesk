import type { Roster, RosterAgent } from '@/lib/client'
import { t } from '@/i18n'
import { NO_AI } from './agent-models'
import { levels } from './hierarchy'

export type Severity = 'error' | 'warning' | 'hint'

/// One thing the check found, with the agents or skills it is about.
export interface Finding {
  key: string
  severity: Severity
  title: string
  why: string
  agents: RosterAgent[]
  skills: string[]
  /// Whether the skill matrix is where it is fixed.
  inMatrix?: boolean
}

const SPAN = 8
const DEPTH = 4
const COST_SHARE = 0.6
/// Below this a month's cost says nothing about where the money goes.
const COST_FLOOR_CENTS = 500

const ORDER: Record<Severity, number> = { error: 0, warning: 1, hint: 2 }

/// Follows the line of bosses up; an agent that meets itself on the way sits in a loop.
function inLoop(agent: RosterAgent, byId: Map<string, RosterAgent>): boolean {
  const seen = new Set<string>()
  for (let boss = agent.reportsTo; boss && byId.has(boss); boss = byId.get(boss)?.reportsTo ?? null) {
    if (boss === agent.id) return true
    if (seen.has(boss)) return false
    seen.add(boss)
  }
  return false
}

/// What can be told about a company from its agents alone, without running any of them: its structure, its skills, its instructions and how its agents are doing.
export function checkCompany(roster: Roster): Finding[] {
  const { agents } = roster
  const byId = new Map(agents.map((agent) => [agent.id, agent]))
  const thinking = agents.filter((agent) => agent.adapterType !== NO_AI)
  const findings: Finding[] = []
  const add = (finding: Omit<Finding, 'skills'> & { skills?: string[] }) => {
    if (finding.agents.length > 0 || (finding.skills?.length ?? 0) > 0) findings.push({ skills: [], ...finding })
  }

  add({ key: 'loop', severity: 'error', title: t('Berichtslinien im Kreis'), why: t('Diese Agenten berichten über Umwege an sich selbst; was sie nach oben geben, kommt nirgends an.'), agents: agents.filter((agent) => inLoop(agent, byId)) })
  add({ key: 'missing-boss', severity: 'warning', title: t('Vorgesetzter fehlt'), why: t('Diese Agenten berichten an einen Agenten, den es nicht mehr gibt.'), agents: agents.filter((agent) => agent.reportsTo !== null && !byId.has(agent.reportsTo)) })
  const tops = agents.filter((agent) => agent.reportsTo === null)
  if (tops.length > 1) add({ key: 'tops', severity: 'warning', title: t('Mehrere Agenten an der Spitze'), why: t('Meist führt einer die Firma und verteilt die Arbeit; sonst bleibt offen, wer entscheidet.'), agents: tops })
  add({
    key: 'span',
    severity: 'hint',
    title: t('Viele direkte Unterstellte'),
    why: t('Wer mehr als {count} Agenten direkt führt, verteilt die Arbeit unübersichtlich; eine Ebene dazwischen hilft.', { count: SPAN }),
    agents: agents.filter((boss) => agents.filter((agent) => agent.reportsTo === boss.id).length > SPAN),
  })
  const depth = levels(agents.map((agent) => ({ slug: agent.id, reportsTo: agent.reportsTo })))
  if (depth > DEPTH) findings.push({ key: 'depth', severity: 'hint', title: t('Tiefe Hierarchie'), why: t('{count} Ebenen: Aufgaben brauchen lange, bis sie dort ankommen, wo gearbeitet wird.', { count: depth }), agents: [], skills: [] })

  add({ key: 'error', severity: 'error', title: t('Fehlerhaft'), why: t('Diese Agenten arbeiten nicht, bis der Fehler behoben ist.'), agents: agents.filter((agent) => agent.status === 'error') })
  add({ key: 'approval', severity: 'warning', title: t('Wartet auf Freigabe'), why: t('Diese Agenten arbeiten erst, wenn jemand sie freigibt.'), agents: agents.filter((agent) => agent.status === 'pending_approval') })
  add({ key: 'paused', severity: 'hint', title: t('Pausiert'), why: t('Diese Agenten nehmen keine Arbeit an.'), agents: agents.filter((agent) => agent.status === 'paused') })
  add({ key: 'never-ran', severity: 'hint', title: t('Noch nie gelaufen'), why: t('Diese Agenten hatten noch keinen einzigen Lauf.'), agents: agents.filter((agent) => agent.lastHeartbeatAt === null && agent.status !== 'paused' && agent.status !== 'error') })

  add({ key: 'no-instructions', severity: 'warning', title: t('Ohne Anweisungen'), why: t('Ein Agent ohne Anweisungen weiß nicht, wie er arbeiten soll.'), agents: thinking.filter((agent) => agent.instructions?.length === 0) })
  add({ key: 'no-capabilities', severity: 'hint', title: t('Ohne beschriebene Fähigkeiten'), why: t('Die anderen Agenten sehen dann nicht, wofür diese zuständig sind.'), agents: thinking.filter((agent) => !agent.capabilities?.trim()) })
  const titles = new Map<string, RosterAgent[]>()
  for (const agent of agents) {
    const title = agent.title?.trim().toLocaleLowerCase()
    if (title) titles.set(title, [...(titles.get(title) ?? []), agent])
  }
  for (const [title, same] of titles) {
    if (same.length > 1) add({ key: `title-${title}`, severity: 'hint', title: t('Dieselbe Rolle mehrfach: {role}', { role: same[0].title! }), why: t('Prüfe, ob sich die Aufgaben dieser Agenten überschneiden.'), agents: same })
  }

  add({ key: 'no-skills', severity: 'hint', title: t('Ohne Skills'), why: t('Diese Agenten könnten Skills bekommen, haben aber keine.'), agents: thinking.filter((agent) => agent.skillsSupported && agent.skills !== null && agent.skills.every((skill) => agent.lockedSkills.includes(skill))), inMatrix: true })
  const used = new Set(agents.flatMap((agent) => agent.skills ?? []))
  if (agents.some((agent) => agent.skillsSupported && agent.skills !== null)) add({ key: 'unused-skills', severity: 'hint', title: t('Skills, die niemand hat'), why: t('Die Firma hat diese Skills, aber kein Agent nutzt sie.'), agents: [], skills: roster.skills.filter((skill) => !used.has(skill.key)).map((skill) => skill.name), inMatrix: true })

  const total = agents.reduce((sum, agent) => sum + agent.spentMonthlyCents, 0)
  const costly = total >= COST_FLOOR_CENTS ? agents.find((agent) => agent.spentMonthlyCents / total > COST_SHARE) : undefined
  if (costly && agents.length > 1) add({ key: 'cost', severity: 'hint', title: t('Ein Agent trägt die meisten Kosten'), why: t('{share} % der Kosten dieses Monats; prüfe, ob ein günstigeres Modell für seine Arbeit reicht.', { share: Math.round((costly.spentMonthlyCents / total) * 100) }), agents: [costly] })

  return findings.sort((a, b) => ORDER[a.severity] - ORDER[b.severity])
}
