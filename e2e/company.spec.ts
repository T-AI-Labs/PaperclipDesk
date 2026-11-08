import type { Page } from '@playwright/test'
import { expect, test } from './app'

interface Company {
  id: string
  name: string
}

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

const COMPANY = `E2E Studio ${Date.now()}`
let companyId = ''

/// Paperclip's own API, asked from its page so it runs with that page's session.
const api = <T>(paperclip: Page, path: string) => paperclip.evaluate((path) => fetch(path).then((response) => response.json()), path) as Promise<T>
const agentsOf = async (paperclip: Page) => (await api<Agent[]>(paperclip, `/api/companies/${companyId}/agents`)).filter((agent) => agent.status !== 'terminated')

test.describe.configure({ mode: 'serial' })

test('starts the local server and shows Paperclip', async ({ app, shell }) => {
  await shell.getByRole('button', { name: 'Lokal starten' }).click()
  await expect.poll(() => app.hasConnection(), { timeout: 120_000 }).toBe(true)
  const paperclip = await app.paperclip()
  await expect(paperclip).toHaveURL(/^http:\/\/(localhost|127\.0\.0\.1):\d+\//)
  await expect(shell.getByRole('menuitem', { name: 'Lokal' })).toBeVisible()
})

test('creates a company from a template of its own', async ({ app, shell }) => {
  await shell.getByRole('menuitem', { name: 'Desk' }).click()
  await shell.getByRole('menuitem', { name: 'Neue Firma aus Vorlage …' }).click()
  await shell.getByPlaceholder('Vorlage, Agent oder Skill suchen …').fill('AI Review Studio')
  await shell.getByText('AI Review Studio', { exact: true }).click()
  await shell.getByLabel('Name der neuen Firma').fill(COMPANY)
  await shell.getByRole('button', { name: 'Als neue Firma importieren' }).click()

  const paperclip = await app.paperclip()
  const company = async () => (await api<Company[]>(paperclip, '/api/companies')).find((company) => company.name === COMPANY)
  await expect.poll(company, { timeout: 120_000 }).toBeDefined()
  companyId = (await company())!.id
  // Paperclip imports in the background and names the company before its agents are in.
  await expect.poll(async () => (await agentsOf(paperclip)).length, { timeout: 120_000 }).toBe(9)

  // Over Paperclip the shell is only the menu bar, so the toast is read back from the bell.
  await shell.getByRole('menuitem', { name: /^Benachrichtigungen/ }).click()
  await expect(shell.getByText(`Firma „${COMPANY}“ angelegt.`)).toBeVisible()
  await shell.keyboard.press('Escape')
})

test('lists every agent of the company in the team overview', async ({ app, shell }) => {
  const agents = await agentsOf(await app.paperclip())
  await shell.getByRole('button', { name: 'Team', exact: true }).click()
  await expect(shell.getByText(COMPANY)).toBeVisible()
  for (const agent of agents) await expect(shell.getByText(agent.name, { exact: true }).first()).toBeVisible()
})

test('changes the model of an agent in the team overview', async ({ app, shell }) => {
  const paperclip = await app.paperclip()
  const [agent] = await agentsOf(paperclip)
  const models = await api<{ id: string; label: string }[]>(paperclip, `/api/companies/${companyId}/adapters/${agent.adapterType}/models`)
  const other = models.find((model) => model.id !== agent.adapterConfig?.model)
  test.skip(!other, `Paperclip lists no other model for ${agent.adapterType}.`)

  await shell.getByLabel(`Modell von ${agent.name}`).click()
  await shell.getByRole('option', { name: other!.label, exact: true }).click()
  await expect.poll(async () => (await agentsOf(paperclip)).find((known) => known.id === agent.id)?.adapterConfig?.model).toBe(other!.id)
})

test('gives a skill in the skill matrix and takes it away', async ({ app, shell }) => {
  const paperclip = await app.paperclip()
  const skills = await api<{ key: string; name?: string; slug?: string }[]>(paperclip, `/api/companies/${companyId}/skills`)
  const held = async (agent: Agent) => (await api<AgentSkills>(paperclip, `/api/agents/${agent.id}/skills`)).desiredSkills
  let pick: { agent: Agent; skill: (typeof skills)[number] } | undefined
  for (const agent of await agentsOf(paperclip)) {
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

  await shell.getByRole('button', { name: 'Skill-Matrix', exact: true }).click()
  const box = shell.getByLabel(`${skill.name ?? skill.slug ?? skill.key} bei ${agent.name}`, { exact: true })
  await box.click()
  await expect.poll(() => held(agent)).toContain(skill.key)
  await box.click()
  await expect.poll(() => held(agent)).not.toContain(skill.key)
})
