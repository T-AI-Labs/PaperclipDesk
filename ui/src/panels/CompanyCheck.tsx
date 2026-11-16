import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info, Sparkles, TriangleAlert } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Roster, RosterAgent } from '@/lib/client'
import { t } from '@/i18n'
import OrgChart from './OrgChart'
import { type Finding, type Severity, checkCompany } from './company-check'

const ICON: Record<Severity, ReactNode> = {
  error: <CircleAlert className="size-4 shrink-0 text-destructive" />,
  warning: <TriangleAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />,
  hint: <Info className="size-4 shrink-0 text-muted-foreground" />,
}

/// One finding with the agents and skills it is about; without `onOpen` the agents are only named.
export function FindingCard({ finding, onOpen, onSkillMatrix }: { finding: Finding; onOpen?: (agent: RosterAgent) => void; onSkillMatrix?: () => void }) {
  return (
    <article className="flex gap-3 rounded-md border p-3">
      {ICON[finding.severity]}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h3 className="text-sm font-medium">{finding.title}</h3>
        {finding.why && <p className="text-sm text-muted-foreground">{finding.why}</p>}
        {(finding.agents.length > 0 || finding.skills.length > 0 || (finding.inMatrix && onSkillMatrix)) && (
          <div className="flex flex-wrap items-center gap-1">
            {finding.agents.map((agent) =>
              onOpen ? (
                <Button key={agent.id} size="xs" variant="outline" onClick={() => onOpen(agent)}>
                  {agent.name}
                </Button>
              ) : (
                <Badge key={agent.id} variant="outline">
                  {agent.name}
                </Badge>
              ),
            )}
            {finding.skills.map((skill) => (
              <Badge key={skill} variant="secondary">
                {skill}
              </Badge>
            ))}
            {finding.inMatrix && onSkillMatrix && (
              <Button size="xs" variant="ghost" onClick={onSkillMatrix}>
                {t('Zur Skill-Matrix')}
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

/// What the check finds in the company in front, next to who reports to whom.
export default function CompanyCheck({ roster, controls, onOpen, onSkillMatrix, onReview }: { roster: Roster; controls: ReactNode; onOpen: (agent: RosterAgent) => void; onSkillMatrix: () => void; onReview: () => void }) {
  const findings = checkCompany(roster)
  const count = (severity: Severity) => findings.filter((finding) => finding.severity === severity).length
  const summary = [
    ['error', t('Fehler')],
    ['warning', t('Warnungen')],
    ['hint', t('Hinweise')],
  ] as const

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <p className="flex items-center gap-3 text-sm text-muted-foreground">
            {summary.map(([severity, label]) => (
              <span key={severity} title={label} className="flex items-center gap-1">
                {ICON[severity]} <span className="sr-only">{label}</span>
                {count(severity)}
              </span>
            ))}
          </p>
          <Button size="sm" variant="outline" onClick={onReview}>
            <Sparkles /> {t('Mit Claude bewerten')}
          </Button>
        </div>
        <div className="flex gap-2">{controls}</div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto lg:flex-row lg:overflow-hidden">
        <section aria-label={t('Befunde')} className="flex min-w-0 flex-1 flex-col gap-2 lg:overflow-y-auto">
          {findings.length === 0 ? (
            <p className="flex items-center gap-2 rounded-md border p-4 text-sm">
              <CircleCheck className="size-4 text-primary" /> {t('Die Regeln des Checks finden an dieser Firma nichts auszusetzen.')}
            </p>
          ) : (
            findings.map((finding) => <FindingCard key={finding.key} finding={finding} onOpen={onOpen} onSkillMatrix={onSkillMatrix} />)
          )}
        </section>
        <section aria-label={t('Organigramm')} className="flex shrink-0 flex-col gap-2 rounded-md border p-3 lg:w-80 lg:overflow-y-auto">
          <h3 className="text-sm font-medium">{t('Organigramm')}</h3>
          <OrgChart agents={roster.agents.map((agent) => ({ slug: agent.id, name: agent.name, title: agent.title ?? agent.role, reportsTo: agent.reportsTo, skills: agent.skills ?? [] }))} open={3} />
        </section>
      </div>
    </>
  )
}
