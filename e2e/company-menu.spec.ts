import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Page } from '@playwright/test'
import { TEMPLATE_AGENTS, api, createCompany, expect, test } from './app'

// Paperclip Studio's own template only: nothing is read from GitHub, so these run offline.

interface Agent {
  id: string
  name: string
  status: string
}

const agentsOf = async (paperclip: Page, company: string) => (await api<Agent[]>(paperclip, `/api/companies/${company}/agents`)).filter((agent) => agent.status !== 'terminated')

const prefixOf = async (paperclip: Page, company: string) => (await api<{ id: string; issuePrefix: string }[]>(paperclip, '/api/companies')).find((known) => known.id === company)!.issuePrefix

async function loadIntoCompany(shell: Page, entry: string) {
  await shell.getByRole('menuitem', { name: 'Studio', exact: true }).click()
  await shell.getByRole('menuitem', { name: entry, exact: true }).click()
}

test('switches the company from the menu Firma', async ({ app, company, paperclip, shell }) => {
  const other = { name: `E2E Other ${Date.now()}`, id: '' }
  other.id = await createCompany(app, paperclip, other.name)
  await expect(paperclip).toHaveURL(new RegExp(`/${await prefixOf(paperclip, other.id)}/`))

  await shell.getByRole('menuitem', { name: 'Firma', exact: true }).click()
  await expect(shell.getByRole('menuitemcheckbox', { name: other.name })).toBeChecked()
  await shell.getByRole('menuitemcheckbox', { name: company.name }).click()

  await expect(paperclip).toHaveURL(new RegExp(`/${await prefixOf(paperclip, company.id)}/`))
  await shell.getByRole('menuitem', { name: 'Firma', exact: true }).click()
  await expect(shell.getByRole('menuitemcheckbox', { name: company.name })).toBeChecked()
  await expect(shell.getByRole('menuitemcheckbox', { name: other.name })).not.toBeChecked()
  await shell.keyboard.press('Escape')
})

test('takes the agents of a template into the company in front', async ({ company, paperclip, shell }) => {
  await loadIntoCompany(shell, 'Vorlage …')
  await shell.getByPlaceholder('Vorlage, Agent oder Skill suchen …').fill('AI Review Studio')
  await shell.getByText('AI Review Studio', { exact: true }).click()
  await shell.getByRole('button', { name: `In ${company.name} übernehmen` }).click()

  // Without a choice the merge takes every agent but the template's top, the Showrunner, below the company's own.
  await expect.poll(async () => (await agentsOf(paperclip, company.id)).length, { timeout: 120_000 }).toBe(2 * TEMPLATE_AGENTS - 1)
  await expect(shell.getByRole('region', { name: 'Vorlage übernehmen' })).toBeHidden({ timeout: 120_000 })
})

test("replaces an agent's instructions with those of a template agent", async ({ company, paperclip, shell }) => {
  const source = readFileSync(resolve(__dirname, '..', 'templates', 'youtube-channel', 'agents', 'growth-lead', 'AGENTS.md'), 'utf8')
  const firstLine = source.split('---')[2].trim().split(/\r?\n/)[0]
  const scriptwriter = (await agentsOf(paperclip, company.id)).find((agent) => agent.name === 'Scriptwriter')!

  await loadIntoCompany(shell, 'Anweisungen …')
  await shell.getByRole('combobox', { name: /^Anweisungen ersetzen für/ }).click()
  await shell.getByRole('option', { name: 'Scriptwriter', exact: true }).click()
  await shell.getByRole('textbox', { name: 'Agenten in Vorlagen durchsuchen' }).fill('growth lead')
  await shell.getByRole('row').filter({ hasText: 'AI Review Studio' }).filter({ hasText: 'Growth Lead' }).click()
  await shell.getByRole('button', { name: 'Anweisungen ersetzen' }).click()

  const instructions = async () => (await api<{ content: string }>(paperclip, `/api/agents/${scriptwriter.id}/instructions-bundle/file?path=AGENTS.md`)).content
  await expect.poll(instructions).toContain(firstLine)
  expect(await instructions()).not.toContain('reportsTo:')
  await expect(shell.getByRole('region', { name: 'Anweisungen laden' })).toBeHidden()
})
