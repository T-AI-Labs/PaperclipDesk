import type { Page } from '@playwright/test'
import { api, expect, test } from './app'

// Own agents only: the wizard reads nothing from GitHub then, so these run offline.

const companiesNamed = async (paperclip: Page, name: string) => (await api<{ id: string; name: string; description?: string }[]>(paperclip, '/api/companies')).filter((company) => company.name === name)

async function openWizard(shell: Page, name: string) {
  await shell.getByRole('menuitem', { name: 'Firma', exact: true }).click()
  await shell.getByRole('menuitem', { name: 'Neue Firma …', exact: true }).click()
  await shell.getByLabel('Name der neuen Firma').fill(name)
}

async function addOwnAgent(shell: Page, name: string) {
  await shell.getByLabel('Eigener Agent').fill(name)
  await shell.getByLabel('Eigener Agent').press('Enter')
}

const next = (shell: Page) => shell.getByRole('button', { name: 'Weiter', exact: true }).click()
const back = (shell: Page) => shell.getByRole('button', { name: 'Zurück', exact: true }).click()

async function discard(shell: Page) {
  await shell.getByRole('button', { name: 'Schließen' }).click()
  await shell.getByRole('alertdialog').getByRole('button', { name: 'Verwerfen' }).click()
  await expect(shell.getByLabel('Name der neuen Firma')).toBeHidden()
}

test('creates a company from own agents', async ({ paperclip, shell }) => {
  const name = `Wizard ${Date.now()}`
  await openWizard(shell, name)
  await shell.getByLabel('Worum es geht').fill('Answers customer questions.')
  await next(shell)
  await addOwnAgent(shell, 'Support-Leitung')
  await addOwnAgent(shell, 'Analyst')
  await expect(shell.getByText('Team im Entwurf · 2')).toBeVisible()
  await next(shell)
  await next(shell)
  await shell.getByRole('button', { name: 'Prüfen' }).click()
  await expect(shell.getByText('Paperclip kann die Firma so anlegen: 2 Agenten, 0 Skills.')).toBeVisible({ timeout: 60_000 })
  await shell.getByRole('button', { name: 'Firma anlegen' }).click()

  // The wizard stays open while it creates and closes once the app knows the import is done.
  await expect(shell.getByRole('button', { name: /^(Firma anlegen|Wird angelegt …)$/ })).toBeHidden({ timeout: 120_000 })
  const [company] = await companiesNamed(paperclip, name)
  expect(company?.description).toBe('Answers customer questions.')
  await expect
    .poll(async () => (await api<{ name: string }[]>(paperclip, `/api/companies/${company.id}/agents`)).map((agent) => agent.name).sort(), { timeout: 60_000 })
    .toEqual(['Analyst', 'Support-Leitung'])
})

test('keeps the draft between steps and asks for a new check after a change', async ({ paperclip, shell }) => {
  void paperclip
  const name = `Wizard ${Date.now()}`
  await openWizard(shell, name)
  await next(shell)
  await addOwnAgent(shell, 'Lead')
  await next(shell)
  await next(shell)
  await shell.getByRole('button', { name: 'Prüfen' }).click()
  await expect(shell.getByRole('button', { name: 'Firma anlegen' })).toBeVisible({ timeout: 60_000 })

  await back(shell)
  await back(shell)
  await expect(shell.getByText('Team im Entwurf · 1')).toBeVisible()
  await addOwnAgent(shell, 'Extra')
  await back(shell)
  await expect(shell.getByLabel('Name der neuen Firma')).toHaveValue(name)
  await next(shell)
  await next(shell)
  await next(shell)
  await expect(shell.getByText('2 Agenten · 0 Skills')).toBeVisible()
  await expect(shell.getByRole('button', { name: 'Prüfen' })).toBeVisible()
  await expect(shell.getByRole('button', { name: 'Firma anlegen' })).toBeHidden()
  await discard(shell)
})

test("takes a template's agents only once", async ({ paperclip, shell }) => {
  void paperclip
  await openWizard(shell, `Wizard ${Date.now()}`)
  await shell.getByRole('button', { name: 'Übernehmen', exact: true }).click()
  await expect(shell.getByRole('button', { name: 'Übernehmen', exact: true })).toBeDisabled()
  await expect(shell.getByText('Die Agenten dieser Vorlage sind schon im Entwurf.')).toBeVisible()
  await discard(shell)
})

test('closing the wizard asks before it discards the draft, and creates nothing', async ({ paperclip, shell }) => {
  const name = `Wizard ${Date.now()}`
  await openWizard(shell, name)
  await next(shell)
  await addOwnAgent(shell, 'Temp')
  await shell.getByRole('button', { name: 'Schließen' }).click()
  await shell.getByRole('alertdialog').getByRole('button', { name: 'Weiter bearbeiten' }).click()
  await expect(shell.getByRole('alertdialog')).toBeHidden()
  await expect(shell.getByText('Team im Entwurf · 1')).toBeVisible()
  await shell.keyboard.press('Escape')
  await expect(shell.getByRole('alertdialog')).toBeVisible()
  await shell.getByRole('alertdialog').getByRole('button', { name: 'Verwerfen' }).click()
  await expect(shell.getByLabel('Name der neuen Firma')).toBeHidden()
  expect(await companiesNamed(paperclip, name)).toHaveLength(0)

  await shell.getByRole('menuitem', { name: 'Firma', exact: true }).click()
  await shell.getByRole('menuitem', { name: 'Neue Firma …', exact: true }).click()
  await expect(shell.getByLabel('Name der neuen Firma')).toHaveValue('')
  // An empty draft has nothing to lose, so it closes without asking.
  await shell.getByRole('button', { name: 'Schließen' }).click()
  await expect(shell.getByLabel('Name der neuen Firma')).toBeHidden()
})
