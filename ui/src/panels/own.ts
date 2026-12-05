import { load } from 'js-yaml'

import type { TemplateAgent, TemplateInput, TemplateSkill } from '@/lib/client'
import type { TemplateCategory, TemplateTeam } from './catalog'

/// A company package of Paperclip Studio's own, from the repository's `templates` folder; the app carries all of its files.
export interface OwnTemplate {
  id: string
  name: string
  description: string
  category: TemplateCategory
  goals: string[]
  inputs: TemplateInput[]
  agents: TemplateAgent[]
  teams: TemplateTeam[]
  skills: TemplateSkill[]
  files: Record<string, string>
}

const CATEGORIES: Record<string, TemplateCategory> = { 'youtube-channel': 'media' }

// A pattern starting with a dot matches the dotfile, which the first one leaves out.
const FILES = import.meta.glob<string>(['../../../templates/*/**/*', '../../../templates/*/.paperclip.yaml'], { query: '?raw', import: 'default', eager: true })

type Fields = Record<string, unknown>

const fields = (value: unknown): Fields => (value && typeof value === 'object' ? (value as Fields) : {})
const text = (value: unknown) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : null)
const list = (value: unknown) => (Array.isArray(value) ? value : [])
const frontMatter = (markdown = '') => fields(load(/^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown)?.[1] ?? ''))
/// `../../agents/cto/AGENTS.md` and `cto` both name the agent `cto`.
const agentSlug = (reference: unknown) => (typeof reference === 'string' ? (/agents\/([^/]+)\/AGENTS\.md$/.exec(reference)?.[1] ?? reference) : null)

function ownTemplate(id: string, files: Record<string, string>): OwnTemplate {
  const config = fields(load(files['.paperclip.yaml'] ?? ''))
  const settings = fields(config.agents)
  const inFolder = (folder: string, file: string) => Object.keys(files).filter((path) => new RegExp(`^${folder}/[^/]+/${file}$`).test(path)).sort()
  const slugOf = (path: string) => path.split('/')[1]

  const agents = inFolder('agents', 'AGENTS.md').map((path): TemplateAgent => {
    const agent = frontMatter(files[path])
    const adapter = fields(fields(settings[slugOf(path)]).adapter)
    return { slug: slugOf(path), name: text(agent.name) ?? slugOf(path), title: text(agent.title), reportsTo: agentSlug(agent.reportsTo), skills: list(agent.skills).map(String), adapterType: text(adapter.type), model: text(fields(adapter.config).model) }
  })
  const teams = inFolder('teams', 'TEAM.md').map((path): TemplateTeam => {
    const team = frontMatter(files[path])
    return { slug: slugOf(path), name: text(team.name) ?? slugOf(path), description: text(team.description), manager: agentSlug(team.manager), members: list(team.includes).map(agentSlug).filter((slug) => slug !== null) }
  })
  const skills = inFolder('skills', 'SKILL.md').map((path): TemplateSkill => {
    const skill = frontMatter(files[path])
    return { slug: slugOf(path), name: text(skill.name) ?? slugOf(path), description: text(skill.description) }
  })

  const inputs = new Map<string, boolean>()
  for (const agent of Object.values(settings)) {
    for (const [key, input] of Object.entries(fields(fields(fields(agent).inputs).env))) inputs.set(key, (inputs.get(key) ?? false) || fields(input).requirement === 'required')
  }
  const company = frontMatter(files['COMPANY.md'])
  return {
    id,
    name: text(company.name) ?? id,
    description: text(company.description) ?? '',
    category: CATEGORIES[id] ?? 'business',
    goals: list(company.goals).map(text).filter((goal) => goal !== null),
    inputs: [...inputs].map(([key, required]) => ({ key, required })).sort((a, b) => a.key.localeCompare(b.key)),
    agents,
    teams,
    skills,
    files,
  }
}

function byTemplate() {
  const templates = new Map<string, Record<string, string>>()
  for (const [path, content] of Object.entries(FILES)) {
    const [id, ...rest] = path.replace(/^(\.\.\/)+templates\//, '').split('/')
    templates.set(id, { ...templates.get(id), [rest.join('/')]: content })
  }
  return templates
}

export const OWN_TEMPLATES: OwnTemplate[] = [...byTemplate()].filter(([, files]) => 'COMPANY.md' in files).map(([id, files]) => ownTemplate(id, files))
