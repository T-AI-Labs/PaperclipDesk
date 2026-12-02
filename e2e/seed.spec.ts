import { test } from './app'

// Where the Playwright agents start: the local server running, a company from the template in front, and the shell
// as the page their browser tools act on.
test('seed', async ({ app, company }) => {
  void company
  await app.connectForAgents()
})
