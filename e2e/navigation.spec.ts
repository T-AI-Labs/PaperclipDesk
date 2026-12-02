import type { Page } from '@playwright/test'
import { type Company, api, expect, test } from './app'

const addressOf = (shell: Page) => shell.getByRole('textbox', { name: 'Adresse in Paperclip' })

/// Paperclip's paths start with the company's prefix, e.g. /EE/issues.
async function prefixOf(paperclip: Page, company: Company) {
  const prefix = (await api<{ id: string; issuePrefix: string }[]>(paperclip, '/api/companies')).find((known) => known.id === company.id)!.issuePrefix
  await expect(paperclip).toHaveURL(new RegExp(`/${prefix}/`))
  return prefix
}

test('goes to a page of Paperclip from the menu Gehe zu', async ({ company, paperclip, shell }) => {
  const prefix = await prefixOf(paperclip, company)
  await shell.getByRole('menuitem', { name: 'Gehe zu' }).click()
  await shell.getByRole('menuitem', { name: 'Aufgaben', exact: true }).click()

  await expect(paperclip).toHaveURL(new RegExp(`/${prefix}/issues$`))
  await expect(paperclip.getByRole('heading', { name: 'Tasks' }).first()).toBeVisible()
  await expect(addressOf(shell)).toHaveValue(`/${prefix}/issues`)
})

test('goes to a path typed into the address field', async ({ company, paperclip, shell }) => {
  const prefix = await prefixOf(paperclip, company)
  await addressOf(shell).click()
  await addressOf(shell).fill(`/${prefix}/costs`)
  await addressOf(shell).press('Enter')

  await expect(paperclip).toHaveURL(new RegExp(`/${prefix}/costs$`))
  await expect(paperclip.getByRole('heading', { name: 'Costs' }).first()).toBeVisible()
  await expect(addressOf(shell)).toHaveValue(`/${prefix}/costs`)
})
