import { createCompany, openLocal, test } from './app'

// Where the Playwright agents start: the local server running and a company from the template in front.
test('seed', async ({ app }) => {
  await openLocal(app)
  await createCompany(app, `Seed ${Date.now()}`)
})
