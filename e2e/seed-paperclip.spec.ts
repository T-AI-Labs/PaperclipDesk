import { test } from './app'

// Like the seed, with Paperclip's page as the one the agents' browser tools act on.
test('seed on Paperclip', async ({ app, company }) => {
  void company
  await app.connectForAgents(1)
})
