import type { Panel } from '@/shell/SettingsMenu'

/// Entries and shortcuts that open a panel of the shell; the host names them, the shell handles them.
export const SHELL_PANELS: Record<string, Panel> = {
  'shell.updates': 'updates',
  'shell.connections': 'remotes',
  'shell.templates': 'templates',
  'shell.merge': 'merge',
  'shell.add_agents': 'add-agents',
  'shell.find_agent': 'find-agent',
  'shell.add_skills': 'add-skills',
  'shell.wizard': 'wizard',
  'shell.team': 'team',
  'shell.skill_matrix': 'skill-matrix',
  'shell.company_check': 'company-check',
  'shell.add_instructions': 'add-instructions',
  'shell.compose': 'compose',
  'shell.company_review': 'company-review',
  'shell.server': 'server',
  'shell.shortcuts': 'shortcuts',
  'shell.about': 'about',
}
