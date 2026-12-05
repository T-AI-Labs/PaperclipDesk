import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { type Browser, type Page, test as base, chromium, expect } from '@playwright/test'

/// Built by `npm run build`; it loads its pages from the bundle and the server staged under build/.
const EXE = resolve(__dirname, '..', 'target', 'release', 'paperclipdesk.exe')
const SHELL_ORIGIN = 'http://tauri.localhost'
const FIRST_PORT = 9470
const START_TIMEOUT = 60_000
// Pages of a connected browser keep Playwright's default of waiting forever.
const ACTION_TIMEOUT = 15_000
/// Draws a pointer, a marker and a frame on what each action touches, live in the app, and waits after each: `1` for a
/// second, a larger number for that many milliseconds, `0` or nothing to run at full speed.
const SHOW_ACTIONS = Number(process.env.E2E_SHOW_ACTIONS ?? 0)
const ACTION_PAUSE = SHOW_ACTIONS > 1 ? SHOW_ACTIONS : 1_000
const ACTION_STYLE = {
  point: 'width: 22px; height: 22px; border-radius: 50%; background: rgba(225, 29, 72, .6)',
  highlight: 'outline: 3px solid rgb(225, 29, 72); background: rgba(225, 29, 72, .12)',
  title: 'font-size: 16px',
}
const shown = new WeakSet<Page>()

export interface App {
  /// The menu bar and the app's own pages.
  shell: Page
  /// Paperclip's page of a connection, numbered in the order the connections were first opened since the start.
  paperclip(connection?: number): Promise<Page>
  /// Connects once more to the shell, or with a number to Paperclip's page of that connection, and answers with the page.
  /// The Playwright agents' browser tools act on the browser connected last.
  connectForAgents(connection?: number): Promise<Page>
  /// Whether a connection is open, so that `paperclip` finds a page.
  hasConnection(): Promise<boolean>
  /// A command of the host, called from the shell as the app's pages call it.
  invoke<T = unknown>(command: string, args?: Record<string, unknown>): Promise<T>
  userData: string
  paperclipHome: string
}

type TauriWindow = { __TAURI_INTERNALS__: { invoke(command: string, args: unknown): Promise<unknown> } }

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

const isFree = (port: number) =>
  new Promise<boolean>((done) => {
    const server = createServer()
    server.once('error', () => done(false))
    server.listen(port, '127.0.0.1', () => server.close(() => done(true)))
  })

/// Ends the app a run before left behind, as the Playwright agents' MCP server does when it stops a paused seed, and
/// waits for its port. The app's job object takes its server and PostgreSQL with it.
async function endLeftover(pidFile: string, port: number) {
  if (existsSync(pidFile)) {
    const pid = readFileSync(pidFile, 'utf8').trim()
    try {
      execFileSync('taskkill', ['/F', '/T', '/FI', `PID eq ${pid}`, '/FI', 'IMAGENAME eq paperclipdesk.exe'], { stdio: 'ignore' })
    } catch {}
  }
  const deadline = Date.now() + 30_000
  while (!(await isFree(port))) {
    if (Date.now() > deadline) throw new Error(`Port ${port} is taken; the app's DevTools protocol needs it.`)
    await sleep(500)
  }
}

async function connect(port: number, timeout: number): Promise<Browser> {
  const deadline = Date.now() + timeout
  for (;;) {
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 5_000 })
    } catch (error) {
      if (Date.now() > deadline) throw error
      await sleep(500)
    }
  }
}

async function findPage(browser: Browser, matches: (url: string) => boolean, timeout: number): Promise<Page> {
  const deadline = Date.now() + timeout
  for (;;) {
    const page = browser.contexts().flatMap((context) => context.pages()).find((page) => matches(page.url()))
    if (page) {
      page.setDefaultTimeout(ACTION_TIMEOUT)
      if (SHOW_ACTIONS && !shown.has(page)) {
        shown.add(page)
        await page.screencast.showActions({ duration: ACTION_PAUSE, style: ACTION_STYLE })
      }
      return page
    }
    if (Date.now() > deadline) throw new Error(`No page found; open: ${browser.contexts().flatMap((context) => context.pages()).map((page) => page.url()).join(', ')}`)
    await sleep(250)
  }
}

function exited(child: ChildProcess, timeout: number) {
  if (child.exitCode !== null) return Promise.resolve(true)
  return new Promise<boolean>((done) => {
    const timer = setTimeout(() => done(false), timeout)
    child.once('exit', () => {
      clearTimeout(timer)
      done(true)
    })
  })
}

async function launch(slot: number) {
  if (!existsSync(EXE)) throw new Error(`${EXE} is missing; run npm run build first.`)
  const firstPort = FIRST_PORT + slot * 10
  const root = join(tmpdir(), 'paperclipdesk-e2e', `worker-${slot}`)
  const pidFile = `${root}.pid`
  await endLeftover(pidFile, firstPort)
  rmSync(root, { recursive: true, force: true, maxRetries: 10 })
  const userData = join(root, 'user-data')
  const paperclipHome = join(root, 'paperclip-home')
  mkdirSync(userData, { recursive: true })
  mkdirSync(paperclipHome, { recursive: true })
  // German, because the texts in the code are German; no update check and no tray icon left behind.
  writeFileSync(join(userData, 'client-settings.json'), JSON.stringify({ language: 'de', check_updates_on_start: false, show_tray: false }))

  const env = { ...process.env }
  // WebView2 lets these override what the app passes, which would put every profile on one port.
  delete env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
  delete env.WEBVIEW2_USER_DATA_FOLDER
  const child = spawn(EXE, [], {
    stdio: 'ignore',
    env: {
      ...env,
      PAPERCLIPDESK_USER_DATA_DIR: userData,
      PAPERCLIP_HOME: paperclipHome,
      PAPERCLIPDESK_REQUIRE_ISOLATED_DATA: '1',
      PAPERCLIPDESK_REMOTE_DEBUGGING_PORT: String(firstPort),
    },
  })
  writeFileSync(pidFile, String(child.pid))

  const shellBrowser = await connect(firstPort, START_TIMEOUT)
  const shell = await findPage(shellBrowser, (url) => url.startsWith(SHELL_ORIGIN), START_TIMEOUT)
  const connections = new Map<number, Browser>()
  const forAgents: Browser[] = []

  const app: App = {
    shell,
    userData,
    paperclipHome,
    async paperclip(connection = 1) {
      let browser = connections.get(connection)
      if (!browser) {
        browser = await connect(firstPort + connection, START_TIMEOUT)
        connections.set(connection, browser)
      }
      return findPage(browser, (url) => url.startsWith('http'), START_TIMEOUT)
    },
    async connectForAgents(connection = 0) {
      const browser = await connect(firstPort + connection, START_TIMEOUT)
      forAgents.push(browser)
      return findPage(browser, (url) => url.startsWith(connection ? 'http' : SHELL_ORIGIN), START_TIMEOUT)
    },
    hasConnection: async () => connections.size > 0 || (await app.invoke<{ hasCurrentConnection: boolean }>('launcher_state')).hasCurrentConnection,
    invoke: <T>(command: string, args: Record<string, unknown> = {}) =>
      shell.evaluate(([command, args]) => (window as unknown as TauriWindow).__TAURI_INTERNALS__.invoke(command, args), [command, args] as const) as Promise<T>,
  }

  const close = async () => {
    for (const browser of [...connections.values(), ...forAgents]) await browser.close().catch(() => {})
    // Quitting from inside lets the app end its server and PostgreSQL; the page goes away before it could answer.
    await shell.evaluate(() => void (window as unknown as TauriWindow).__TAURI_INTERNALS__.invoke('menu_action', { id: 'app.quit' })).catch(() => {})
    await shellBrowser.close().catch(() => {})
    if (!(await exited(child, 30_000)) && child.pid) execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'])
    rmSync(pidFile, { force: true })
  }
  return { app, close }
}

export interface Company {
  id: string
  name: string
}

let companies = 0

// A test names what it needs and gets it, alone as in the whole run: the app, Paperclip with the local server, a company of its own.
export const test = base.extend<{ shell: Page; company: Company; screenshotOnFailure: void }, { app: App; paperclip: Page }>({
  app: [
    async ({}, use, workerInfo) => {
      // A worker that replaces a failed one keeps its slot, and with it the data and app the one before left behind.
      const { app, close } = await launch(workerInfo.parallelIndex)
      try {
        await use(app)
      } finally {
        await close()
      }
    },
    { scope: 'worker', timeout: 180_000 },
  ],
  paperclip: [async ({ app }, use) => use(await openLocal(app)), { scope: 'worker', timeout: 180_000 }],
  shell: async ({ app }, use) => use(app.shell),
  company: async ({ app, paperclip }, use) => {
    const name = `E2E ${Date.now()}-${++companies}`
    await use({ id: await createCompany(app, paperclip, name), name })
  },
  // The Playwright agents drive `page`; without this it would be a browser of Playwright's own instead of the app.
  page: async ({ app }, use) => use(app.shell),
  // The pages belong to the app, not to Playwright, so its own screenshot option does not reach them.
  screenshotOnFailure: [
    async ({ app }, use, testInfo) => {
      await use()
      if (testInfo.status === testInfo.expectedStatus) return
      await testInfo.attach('shell', { body: await app.shell.screenshot(), contentType: 'image/png' })
      if (await app.hasConnection()) await testInfo.attach('paperclip', { body: await (await app.paperclip()).screenshot(), contentType: 'image/png' })
    },
    { auto: true },
  ],
})

/// Paperclip's own API, asked from its page so it runs with that page's session.
export async function api<T>(paperclip: Page, path: string): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return (await paperclip.evaluate((path) => fetch(path).then((response) => response.json()), path)) as T
    } catch (error) {
      // The app moves Paperclip to another company by navigating it, which ends a request under way.
      if (attempt === 3 || !String(error).includes('Execution context was destroyed')) throw error
      await paperclip.waitForLoadState()
    }
  }
}

/// Starts the local server from the welcome page, unless a connection is open already, and answers with Paperclip's page.
export async function openLocal(app: App) {
  if (!(await app.hasConnection())) {
    await app.shell.getByRole('button', { name: 'Lokal starten' }).click()
    await expect.poll(() => app.hasConnection(), { timeout: 120_000 }).toBe(true)
  }
  return app.paperclip()
}

/// The 9 agents of Paperclip Studio's own template "AI Review Studio".
export const TEMPLATE_AGENTS = 9

/// Creates a company from Paperclip Studio's own template on the template page and answers with its id once Paperclip has all its agents.
export async function createCompany(app: App, paperclip: Page, name: string) {
  const { shell } = app
  await shell.getByRole('menuitem', { name: 'Firma', exact: true }).click()
  await shell.getByRole('menuitem', { name: 'Neue Firma aus Vorlage …' }).click()
  await shell.getByPlaceholder('Vorlage, Agent oder Skill suchen …').fill('AI Review Studio')
  await shell.getByText('AI Review Studio', { exact: true }).click()
  await shell.getByLabel('Name der neuen Firma').fill(name)
  await shell.getByRole('button', { name: 'Als neue Firma importieren' }).click()

  const find = async () => (await api<{ id: string; name: string }[]>(paperclip, '/api/companies')).find((company) => company.name === name)
  await expect.poll(find, { timeout: 120_000 }).toBeDefined()
  const id = (await find())!.id
  // Paperclip imports in the background and names the company before its agents are in.
  await expect.poll(async () => (await api<unknown[]>(paperclip, `/api/companies/${id}/agents`)).length, { timeout: 120_000 }).toBe(TEMPLATE_AGENTS)
  // The app learns of the end a moment later and then closes the template page, and with it a panel opened meanwhile.
  await expect(shell.getByLabel('Name der neuen Firma')).toBeHidden({ timeout: 120_000 })
  return id
}

export { expect }
