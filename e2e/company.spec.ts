import type { Page } from '@playwright/test'
import { type Company, TEMPLATE_AGENTS, api, createCompany, expect, test } from './app'

interface Agent {
  id: string
  name: string
  status: string
  adapterType: string
  adapterConfig?: { model?: string }
}

interface AgentSkills {
  supported: boolean
  desiredSkills: string[]
  entries?: { key: string; readOnly?: boolean }[]
}

const agentsOf = async (paperclip: Page, company: string) => (await api<Agent[]>(paperclip, `/api/companies/${company}/agents`)).filter((agent) => agent.status !== 'terminated')

// Every company of the template has the same agents, so a page still showing the one before would look right.
async function openTeam(shell: Page, company: Company, view: 'Team' | 'Skill-Matrix') {
  await shell.getByRole('menuitem', { name: 'Studio', exact: true }).click()
  await shell.getByRole('menuitem', { name: view === 'Team' ? 'Team-Übersicht' : 'Skill-Matrix', exact: true }).click()
  await expect(shell.getByRole('combobox', { name: 'Firma' })).toHaveText(company.name)
}

test('starts the local server and shows Paperclip', async ({ paperclip, shell }) => {
  await expect(paperclip).toHaveURL(/^http:\/\/(localhost|127\.0\.0\.1):\d+\//)
  await expect(shell.getByRole('menuitem', { name: 'Lokal' })).toBeVisible()
})

test('creates a company from a template of its own', async ({ app, paperclip, shell }) => {
  const name = `E2E Studio ${Date.now()}`
  const company = await createCompany(app, paperclip, name)
  expect(await agentsOf(paperclip, company)).toHaveLength(TEMPLATE_AGENTS)

  // Over Paperclip the shell is only the menu bar, so the toast is read back from the bell.
  await shell.getByRole('menuitem', { name: /^Benachrichtigungen/ }).click()
  await expect(shell.getByText(`Firma „${name}“ angelegt.`)).toBeVisible()
  await shell.keyboard.press('Escape')
})

test('lists every agent of the company in the team overview', async ({ company, paperclip, shell }) => {
  const agents = await agentsOf(paperclip, company.id)
  await openTeam(shell, company, 'Team')
  for (const agent of agents) await expect(shell.getByText(agent.name, { exact: true }).first()).toBeVisible()
})

test('changes the model of an agent in the team overview', async ({ company, paperclip, shell }) => {
  const [agent] = await agentsOf(paperclip, company.id)
  const models = await api<{ id: string; label: string }[]>(paperclip, `/api/companies/${company.id}/adapters/${agent.adapterType}/models`)
  const other = models.find((model) => model.id !== agent.adapterConfig?.model)
  test.skip(!other, `Paperclip lists no other model for ${agent.adapterType}.`)

  await openTeam(shell, company, 'Team')
  await shell.getByLabel(`Modell von ${agent.name}`).click()
  await shell.getByRole('option', { name: other!.label, exact: true }).click()
  await expect.poll(async () => (await agentsOf(paperclip, company.id)).find((known) => known.id === agent.id)?.adapterConfig?.model).toBe(other!.id)
})

test('gives a skill in the skill matrix and takes it away', async ({ company, paperclip, shell }) => {
  const skills = await api<{ key: string; name?: string; slug?: string }[]>(paperclip, `/api/companies/${company.id}/skills`)
  const held = async (agent: Agent) => (await api<AgentSkills>(paperclip, `/api/agents/${agent.id}/skills`)).desiredSkills
  let pick: { agent: Agent; skill: (typeof skills)[number] } | undefined
  for (const agent of await agentsOf(paperclip, company.id)) {
    const own = await api<AgentSkills>(paperclip, `/api/agents/${agent.id}/skills`)
    const locked = new Set((own.entries ?? []).filter((entry) => entry.readOnly).map((entry) => entry.key))
    const skill = own.supported ? skills.find((skill) => !own.desiredSkills.includes(skill.key) && !locked.has(skill.key)) : undefined
    if (skill) {
      pick = { agent, skill }
      break
    }
  }
  test.skip(!pick, 'No agent of the company can take another skill.')
  const { agent, skill } = pick!

  await openTeam(shell, company, 'Skill-Matrix')
  const box = shell.getByLabel(`${skill.name ?? skill.slug ?? skill.key} bei ${agent.name}`, { exact: true })
  await box.click()
  await expect.poll(() => held(agent)).toContain(skill.key)
  await box.click()
  await expect.poll(() => held(agent)).not.toContain(skill.key)
})

test('searches the team overview', async ({ company, shell }) => {
  await openTeam(shell, company, 'Team')
  const rows = shell.getByRole('table').getByRole('rowgroup').nth(1).getByRole('row')
  const search = shell.getByRole('textbox', { name: 'Agenten durchsuchen' })
  await expect(rows).toHaveCount(TEMPLATE_AGENTS)

  await search.fill('lead')
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toContainText('Lead')
  await expect(rows.nth(1)).toContainText('Lead')
  await search.fill('zzzz')
  await expect(shell.getByText('Keine Treffer')).toBeVisible()
  await search.fill('')
  await expect(rows).toHaveCount(TEMPLATE_AGENTS)
})

test("opens an agent's instructions in Paperclip from the team overview", async ({ company, paperclip, shell }) => {
  await openTeam(shell, company, 'Team')
  await shell.getByRole('row', { name: /^Scriptwriter Scriptwriter / }).getByRole('cell').first().click()
  await shell.getByRole('dialog').getByRole('button', { name: 'In Paperclip öffnen' }).click()

  await expect(paperclip).toHaveURL(/\/agents\/scriptwriter\/instructions$/)
  await expect(paperclip.getByRole('heading', { name: 'Instructions' }).first()).toBeVisible()
  await expect(shell.getByRole('region', { name: 'Team-Übersicht' })).toBeHidden()
})
