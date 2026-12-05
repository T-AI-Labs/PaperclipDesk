import type { Page } from '@playwright/test'
import { api, expect, test } from './app'

// The agents' instructions come from GitHub, so these need the network. The tests run without the AI assistant: Claude's
// shortlist and verdict are left out, the comparison itself is not.

const GITHUB_TIMEOUT = 60_000

async function openFinder(shell: Page) {
  await shell.getByRole('menuitem', { name: 'Studio', exact: true }).click()
  await shell.getByRole('menuitem', { name: 'Agent für eine Aufgabe finden …', exact: true }).click()
}

async function pick(shell: Page, name: string) {
  await shell.getByRole('textbox', { name: /Agenten aus Vorlagen und Sammlungen durchsuchen/ }).fill(name.toLowerCase())
  await shell.getByRole('checkbox', { name, exact: true }).check()
}

test('compares agents side by side with their instructions', async ({ company, shell }) => {
  void company
  await openFinder(shell)
  await pick(shell, 'Actix Expert')
  await pick(shell, 'Tech Lead Orchestrator')
  await expect(shell.getByText('2 von höchstens 4 zum Vergleich ausgewählt')).toBeVisible()
  await shell.getByRole('button', { name: 'Vergleichen' }).click()

  for (const name of ['Actix Expert', 'Tech Lead Orchestrator']) {
    const column = shell.getByRole('region', { name })
    await expect(column).toContainText('MIT')
    await expect(column.getByText(/^\d+ Wörter$/)).toBeVisible({ timeout: GITHUB_TIMEOUT })
    await expect(column.locator('pre')).not.toBeEmpty()
  }
  await expect(shell.getByRole('button', { name: 'Mit KI vergleichen' })).toBeHidden()

  await shell.getByRole('button', { name: 'Zurück zur Auswahl' }).click()
  await expect(shell.getByText('2 von höchstens 4 zum Vergleich ausgewählt')).toBeVisible()
})

test("takes an agent from the comparison into the wizard's draft", async ({ paperclip, shell }) => {
  void paperclip
  await shell.getByRole('menuitem', { name: 'Firma', exact: true }).click()
  await shell.getByRole('menuitem', { name: 'Neue Firma …', exact: true }).click()
  await shell.getByLabel('Name der neuen Firma').fill(`Finder ${Date.now()}`)
  await shell.getByRole('button', { name: 'Weiter', exact: true }).click()
  await shell.getByRole('tab', { name: 'Für eine Aufgabe finden' }).click()
  await pick(shell, 'Actix Expert')
  await shell.getByRole('button', { name: 'Vergleichen' }).click()
  const column = shell.getByRole('region', { name: 'Actix Expert' })
  await column.getByRole('button', { name: 'In den Entwurf' }).click()

  await expect(column.getByRole('button', { name: 'Im Entwurf' })).toBeDisabled()
  await expect(shell.getByText('Team im Entwurf · 1')).toBeVisible()
  await shell.getByRole('tab', { name: 'Aus der Liste' }).click()
  await shell.getByRole('tab', { name: 'Für eine Aufgabe finden' }).click()
  await expect(column).toBeVisible()

  await shell.getByRole('button', { name: 'Schließen' }).click()
  await shell.getByRole('alertdialog').getByRole('button', { name: 'Verwerfen' }).click()
})

test('adds an agent from the comparison to the company in front', async ({ company, paperclip, shell }) => {
  await openFinder(shell)
  await pick(shell, 'Actix Expert')
  await shell.getByRole('button', { name: 'Vergleichen' }).click()
  const add = `Zu ${company.name} hinzufügen`
  await shell.getByRole('region', { name: 'Actix Expert' }).getByRole('button', { name: add }).click()

  await expect(shell.getByText(/^1 von \d+ ausgewählt$/)).toBeVisible()
  await expect(shell.getByRole('checkbox', { name: 'Actix Expert', exact: true })).toBeChecked()
  await shell.getByRole('button', { name: add }).click()

  // The page closes once the app knows the import is done; a test after this one must not see it close its own.
  await expect(shell.getByRole('region', { name: 'Agent für eine Aufgabe finden' })).toBeHidden({ timeout: GITHUB_TIMEOUT })
  const names = async () => (await api<{ name: string }[]>(paperclip, `/api/companies/${company.id}/agents`)).map((agent) => agent.name)
  await expect.poll(names).toContain('Actix Expert')
})
