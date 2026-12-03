import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'

import type { Accent, ColorScheme, ThemePreset } from '@/lib/theme'

export const LOCAL_PROFILE_ID = 'local_embedded'

export type ConnectionMode = 'local_embedded' | 'remote_existing'
export type ConnectionHealth = 'healthy' | 'auth_required' | 'unsupported' | 'unreachable' | 'unknown'
export type DeploymentMode = 'local_trusted' | 'authenticated'
export type SessionState = 'signed_in' | 'signed_out' | 'unknown'
export type FailureReason = 'invalid_url' | 'unreachable' | 'tls_error' | 'not_paperclip' | 'unsupported_local_trusted' | 'auth_not_ready'

export interface ConnectionProfile {
  id: string
  name: string
  mode: ConnectionMode
  remoteUrl?: string
  allowInsecureHttp?: boolean
  createdAt: string
  updatedAt: string
  lastConnectedAt?: string
  lastHealth?: ConnectionHealth
  lastDeploymentMode: DeploymentMode | null
  lastSessionState?: SessionState
}

export interface ConnectionState {
  activeProfileId: string | null
  /// The connections opened at launch without asking; none shows the connection page.
  startupProfileIds: string[]
  localProfileName: string
  localLastConnectedAt?: string
  localLastHealth?: ConnectionHealth
}

export interface RemotePreflightResult {
  ok: boolean
  normalizedUrl: string
  origin: string
  insecureTransport: boolean
  paperclipDetected: boolean
  deploymentMode: DeploymentMode | null
  deploymentExposure: 'private' | 'public' | null
  authReady: boolean | null
  bootstrapStatus: 'ready' | 'bootstrap_pending' | null
  bootstrapInviteActive: boolean | null
  sessionState: SessionState
  version: string | null
  reason?: FailureReason
  warning?: string
  detail?: string
}

/// A connection that is open, in front or behind it.
export interface OpenConnection {
  key: string
  profileId: string | null
  name: string
  local: boolean
  front: boolean
}

/// An entry of the menu bar; the host names it by `id` when the user picks it.
export type MenuEntry =
  | { kind: 'item'; id: string; label: string; enabled: boolean; checked: boolean | null }
  | { kind: 'separator' }
  | { kind: 'label'; label: string }
  | { kind: 'submenu'; label: string; entries: MenuEntry[] }

export interface Menu {
  label: string
  entries: MenuEntry[]
}

export interface CompanyChoice {
  id: string
  name: string
  current: boolean
}

export type LauncherView = 'welcome' | 'chooser' | 'local-boot' | 'connecting' | 'error'
export type LauncherPage = 'paperclip' | 'connect' | 'logs'
export type BootStep = 'init' | 'database' | 'server' | 'ready'

export interface BootStatus {
  step: BootStep
  detail: string
  progress: number
}

/// Everything the window shows about connections; the app sends a new one whenever something changes.
export interface Snapshot {
  view: LauncherView
  /// Changes whenever the app itself switched the view, e.g. to the boot progress.
  viewSeq: number
  page: LauncherPage
  label: string | null
  url: string | null
  bootStatus: BootStatus | null
  connectionError: { title: string; detail: string } | null
  hasCurrentConnection: boolean
  currentConnectionName: string | null
  currentProfileId: string | null
  /// In the order they were opened.
  openConnections: OpenConnection[]
  /// The menus at the left of the menu bar, about the Paperclip in front.
  menu: Menu[]
  /// The companies of the Paperclip in front, for the pages of the app that work on one of them.
  companies: CompanyChoice[]
  /// What the connection chip at the right of the menu bar offers.
  connectionMenu: MenuEntry[]
  zoomPercent: number
  /// The path of the Paperclip page in front, with its query and fragment; only while the address bar is turned on.
  paperclipPath: string | null
  /// Whether the menu bar lies above Paperclip right now; full screen hides it unless the user asked for it there.
  menuBarShown: boolean
  state: ConnectionState
  profiles: ConnectionProfile[]
  localServerVersion: string | null
  /// False until the first local start has downloaded the server.
  localServerInstalled: boolean
  /// The language the app speaks, after 'System' has been resolved.
  language: string
  /// Set while the local server has stopped working and the user has not yet said what to do.
  recovery: Recovery | null
}

export interface RemoteConnect {
  profileId?: string
  remoteUrl: string
  displayName?: string
  saveProfile: boolean
  allowInsecureHttp: boolean
}

export interface RemoteProfilePayload {
  profileId?: string
  name?: string
  remoteUrl: string
  allowInsecureHttp: boolean
}

export interface Settings {
  color_scheme: ColorScheme
  theme: ThemePreset
  accent: Accent
  show_logs: boolean
  /// Empties the app's and the server's logs when the app exits.
  clear_logs_on_exit: boolean
  check_updates_on_start: boolean
  /// Shows the welcome page at every start; without it, only a start with nothing chosen to open shows it.
  show_welcome: boolean
  /// Whether the menu bar lies above Paperclip; the app's own pages always show it.
  show_menu_bar: boolean
  /// Whether the menu bar shows the path of the Paperclip page in front, as a field to go elsewhere.
  show_address_bar: boolean
  /// Whether an error pops up at the top right; it goes into the bell either way.
  error_popups: boolean
  /// Whether the app has an icon in the notification area of the taskbar.
  show_tray: boolean
  /// The key of each action that has one, e.g. 'view.fullscreen' → 'F11'.
  shortcuts: Record<string, string>
  /// A language code, or 'System' for the language Windows runs in.
  language: string
  /// The newer Paperclip server the user installed, or null for the one this app is tested with; only `upgradeServer` changes it.
  server_version: string | null
  /// Which AI helps in the wizards: 'off', or the id of an `AssistantSource`.
  assistant: string
  /// The model of that source; empty or one it no longer offers asks its default.
  assistant_model: string
}

/// What the settings menu and its panels get from the shell.
export interface PageProps {
  settings: Settings
  saving: boolean
  save: (next: Settings, success: string) => Promise<void>
}

export interface LogFile {
  name: string
  size: number
  modified_ms: number
}

export interface LogTail {
  files: LogFile[]
  file: string | null
  lines: string[]
}

export interface About {
  version: string
  server_version: string | null
  user_data: string
  paperclip_home: string
}

export type ConfigFile = 'config' | 'env'

/// The contents of the server's configuration files; a missing file reads as empty.
export type ServerConfig = Record<ConfigFile, string>

export interface ServerInfo {
  version: string | null
  /// The version this build of the app runs.
  pinned_version: string
  can_reinstall: boolean
  running: boolean
  instance_dir: string
}

/// Commands reject with the message as a plain string.
async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args)
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error))
  }
}

export const launcherState = () => call<Snapshot>('launcher_state')
export const setOpenAtStart = (profileId: string, open: boolean) => call<Snapshot>('set_open_at_start', { profileId, open })
export const activateConnection = (key: string) => call<void>('activate_connection', { key })
export const closeConnection = (key: string) => call<void>('close_connection', { key })
export const menuAction = (id: string) => call<void>('menu_action', { id })
/// Any whole percentage; the host keeps it between 30 and 300.
export const setZoom = (percent: number) => call<void>('set_zoom', { percent })
/// While a menu is open above Paperclip, the host lets this webview cover the window.
export const setMenuOpen = (open: boolean) => call<void>('set_menu_open', { open })
/// While on, the keys pressed in the window come back through `onShortcutRecorded` instead of starting actions.
export const recordShortcut = (recording: boolean) => call<void>('record_shortcut', { recording })

const overlayHolders = new Set<string>()

/// Menus and panels that lie over Paperclip share the one request for room: the host is asked once the first opens and told when the last closes.
export async function holdOverlay(holder: string, open: boolean) {
  const before = overlayHolders.size > 0
  if (open) overlayHolders.add(holder)
  else overlayHolders.delete(holder)
  const after = overlayHolders.size > 0
  if (before !== after) await setMenuOpen(after)
}
export const saveRemoteProfile = (payload: RemoteProfilePayload) => call<Snapshot>('save_remote_profile', { payload })
export const duplicateProfile = (profileId: string) => call<Snapshot>('duplicate_profile', { profileId })
export const deleteProfile = (profileId: string) => call<Snapshot>('delete_profile', { profileId })
export const verifyRemote = (remoteUrl: string) => call<RemotePreflightResult>('verify_remote', { remoteUrl })
export const cancelConnect = () => call<void>('cancel_connect')
export const connectLocal = () => call<void>('connect_local')
export const connectRemote = (payload: RemoteConnect) => call<void>('connect_remote', { payload })
export const connectSavedProfile = (profileId: string) => call<void>('connect_saved_profile', { profileId })
export const returnToCurrentSession = () => call<boolean>('return_to_current_session')
export const getSettings = () => call<Settings>('get_settings')
export const updateSettings = (settings: Settings) => call<Settings>('update_settings', { settings })
export const getLog = (file: string | null, lines: number) => call<LogTail>('get_log', { file, lines })
export const clearLog = (file: string) => call<void>('clear_log', { file })
export const openDataFolder = () => call<void>('open_data_folder')
export type ProjectLink = 'repository' | 'report_issue' | 'github_tokens' | { template: string } | { clipmart_template: string } | { template_source: string } | { github_search: string } | { server_release: string } | { assistant_key: string }
export const openProjectLink = (link: ProjectLink) => call<void>('open_project_link', { link })
export const openLicenses = () => call<void>('open_licenses')
export type Recovery = { message: string; detail: string }
/// Starts the local server again, or ends the app.
export const answerRecovery = (restart: boolean) => call<void>('answer_recovery', { restart })
export const showPage = (page: LauncherPage) => call<void>('show_page', { page })
export const getAbout = () => call<About>('get_about')
export const getServerInfo = () => call<ServerInfo>('server_info')
export const restartLocalServer = () => call<void>('restart_local_server')
export const reinstallServer = () => call<void>('reinstall_server')
/// The server versions newer than the local one, newest first, from the list the project signs.
export const serverVersions = () => call<ServerRelease[]>('server_versions')
export type ServerRelease = { version: string; notes: string | null }
/// Installs a newer server and starts it; resolves to where the data was copied, or null without a backup.
export const upgradeServer = (version: string, backup: boolean) => call<string | null>('upgrade_server', { version, backup })
export const readServerConfig = () => call<ServerConfig>('read_server_config')
export const writeServerConfig = (file: ConfigFile, content: string) => call<void>('write_server_config', { file, content })
/// Resolves to where the old data was moved, or null without a backup.
export const resetLocalServer = (keepConfig: boolean, backup: boolean) => call<string | null>('reset_local_server', { keepConfig, backup })
/// Both resolve to null when the user cancelled the file dialog.
export const exportSettings = () => call<string | null>('export_settings')
export const importSettings = () => call<Settings | null>('import_settings')
/// A file of a company package by its path there; a binary one comes encoded.
export type PackageFile = string | { encoding: 'base64'; data: string; contentType?: string | null }

/// A folder of Paperclip's catalog, the URL of a package the GitHub search found, or the files of a package put together in the app.
export type TemplateSource = { catalog: string } | { github: string } | { inline: Record<string, PackageFile> }

export interface TemplateAgent {
  slug: string
  name: string
  title: string | null
  /// The slug of the agent this one reports to; null at the top.
  reportsTo: string | null
  skills: string[]
  /// The adapter and model the package names; without an adapter Paperclip imports the agent as a command without AI.
  adapterType?: string | null
  model?: string | null
}

export interface TemplateSkill {
  slug: string
  name: string
  description: string | null
}

export interface TemplateInput {
  key: string
  required: boolean
}

/// What a template brings, as Paperclip reads it before an import.
export interface TemplatePreview {
  name: string | null
  description: string | null
  agents: TemplateAgent[]
  skills: TemplateSkill[]
  inputs: TemplateInput[]
  warnings: string[]
  errors: string[]
}

/// A company package on GitHub outside Paperclip's catalog.
export interface FoundTemplate {
  repository: string
  folder: string
  url: string
  slug: string
  name: string
  description: string
  stars: number
  updated: string
  agents: Pick<TemplateAgent, 'slug' | 'reportsTo'>[]
  skills: number
  teams: number
  /// The avatar of the repository's owner on GitHub.
  avatar: string | null
}

/// An adapter of the Paperclip in front; its models are empty when Paperclip has no company yet to list them for.
export interface AdapterOption {
  type: string
  models: { id: string; label: string }[]
}

/// What an agent runs with instead of what its package names; an empty config keeps the adapter's default model.
export interface AdapterOverride {
  adapterType: string
  adapterConfig: Record<string, unknown>
}

/// Imports a template as a new company in the Paperclip in front and switches to it; `adapters` go by agent slug, `githubCli` names the secrets the GitHub CLI's token fills.
export const importCompanyTemplate = (source: TemplateSource, name: string, secrets: Record<string, string>, githubCli: string[], adapters: Record<string, AdapterOverride>) =>
  call<void>('import_company_template', { source, name, secrets, githubCli, adapters })
/// What goes into a company that exists: some agents of a package with their skills, or with no agents only its skills.
export interface Addition {
  company: string
  agents: string[]
  /// The taken agents whose boss stays behind in the package; they report to `boss` instead.
  tops: string[]
  boss: string | null
  /// Agents of the company that get every skill the package brings.
  skillHolders: string[]
}
/// Imports into a company that exists and shows its agents or skills in Paperclip afterwards.
export const addToCompany = (source: TemplateSource, addition: Addition, secrets: Record<string, string>, githubCli: string[], adapters: Record<string, AdapterOverride>) =>
  call<void>('add_to_company', { source, addition, secrets, githubCli, adapters })
export interface TeamAgent {
  id: string
  name: string
  title: string | null
  reportsTo: string | null
}
/// A company with its agents.
export interface Team {
  id: string
  name: string
  agents: TeamAgent[]
}
/// The company Paperclip shows; null while it shows none.
export const companyInFront = () => call<Team | null>('company_in_front')
export const githubCliSignedIn = () => call<boolean>('github_cli_signed_in')
export const adapterOptions = () => call<AdapterOption[]>('adapter_options')

export interface RosterAgent {
  id: string
  name: string
  urlKey: string
  title: string | null
  role: string | null
  /// The id of the agent this one reports to; null at the top.
  reportsTo: string | null
  status: string
  adapterType: string
  /// Empty for the adapter's default.
  model: string
  capabilities: string | null
  lastHeartbeatAt: string | null
  spentMonthlyCents: number
  /// Null when Paperclip did not say, as opposed to none at all.
  skills: string[] | null
  /// Whether the agent's adapter lets Paperclip manage its skills.
  skillsSupported: boolean
  /// Skills Paperclip decides on itself, e.g. those a connector brings.
  lockedSkills: string[]
  instructions: string[] | null
  entryFile: string | null
}

export interface RosterSkill {
  key: string
  name: string
}

export interface Roster {
  company: string
  agents: RosterAgent[]
  skills: RosterSkill[]
}

/// The agents of the company in front for the team overview; null while Paperclip shows no company.
export const teamOverview = () => call<Roster | null>('team_overview')
export const agentInstructionFile = (agent: string, path: string) => call<string>('agent_instruction_file', { agent, path })
export const setAgentModel = (agent: string, model: string) => call<void>('set_agent_model', { agent, model })
export const setAgentInstructionFile = (agent: string, path: string, content: string) => call<void>('set_agent_instruction_file', { agent, path, content })
export const setAgentCapabilities = (agent: string, capabilities: string) => call<void>('set_agent_capabilities', { agent, capabilities })
/// Answers with the skills the agent has now.
export const setAgentSkill = (agent: string, skill: string, on: boolean) => call<string[]>('set_agent_skill', { agent, skill, on })
/// Asks for a `.zip` or a folder with a company package; null when the user cancelled.
export const readCompanyPackage = (archive: boolean) => call<Record<string, PackageFile> | null>('read_company_package', { archive })
export const previewCompanyTemplate = (source: TemplateSource) => call<TemplatePreview>('preview_company_template', { source })
/// Every file of a template, as the Paperclip in front reads it.
export const companyTemplateFiles = (source: TemplateSource) => call<Record<string, PackageFile>>('company_template_files', { source })
/// A file to fetch from GitHub with what it must hash to: the SHA-256 of a snapshot, or the Git blob SHA of a branch read before.
export type GithubFile = { path: string } & ({ sha256: string } | { blob: string })
/// Files of a repository at a commit, by path; the host refuses one whose checksum differs from the one given.
export const githubFiles = (repository: string, commit: string, files: GithubFile[]) => call<Record<string, PackageFile>>('github_files', { repository, commit, files })
/// The head of a repository's default branch and every file in it.
export interface GithubBranch {
  commit: string
  /// YYYY-MM-DD.
  date: string
  files: { path: string; blob: string; size: number }[]
}
export const githubBranch = (repository: string) => call<GithubBranch>('github_branch', { repository })
/// One entry of Paperclip's inbox; the texts are Paperclip's own.
export interface AttentionItem {
  id: string
  kind: string | null
  title: string
  why: string | null
  severity: 'critical' | 'high' | 'medium' | 'low' | null
  at: string | null
  /// A path of Paperclip's own, for `openPaperclipPath`.
  href: string | null
}

export interface Attention {
  company: string
  total: number
  items: AttentionItem[]
}

/// The inbox of the company in front; null while no company is open.
export const companyAttention = () => call<Attention | null>('company_attention')
export const openPaperclipPath = (path: string) => call<void>('open_paperclip_path', { path })
export interface AssistantModel {
  id: string
  label: string
  /// Whether the provider's free tier answers with it.
  free: boolean
}

/// Where the assistant's answers come from: the user's Claude Code, or a provider with an API key.
export interface AssistantSource {
  id: string
  label: string
  models: AssistantModel[]
  defaultModel: string
  needsKey: boolean
  freeKey: boolean
  /// Claude Code is installed, or the provider's key is stored.
  ready: boolean
}

export const assistantSources = () => call<AssistantSource[]>('assistant_sources')
/// Stores a provider's key in the Windows credential store; an empty key removes it. The key never comes back to the shell.
export const setAssistantKey = (source: string, key: string) => call<void>('set_assistant_key', { source, key })
/// Asks the assistant the user turned on and resolves to its answer text.
export const askAssistant = (prompt: string) => call<string>('ask_assistant', { prompt })
/// Needs a token stored with `setGithubToken` or a signed-in GitHub CLI; an empty query finds what GitHub lists first.
export const searchTemplates = (query: string) => call<FoundTemplate[]>('search_templates', { query })
/// A repository with skills somewhere on GitHub, found by its `SKILL.md` files.
export interface FoundSkills {
  repository: string
  description: string
  stars: number
  updated: string
  /// The SPDX id of its licence; null when GitHub knows of none.
  license: string | null
  /// The `SKILL.md` files the search saw; the repository may hold more.
  skills: number
  avatar: string | null
}
export const searchSkills = (query: string) => call<FoundSkills[]>('search_skills', { query })
/// Where the search's token comes from: stored here, the GitHub CLI's, or null without one.
export const githubAccess = () => call<'stored' | 'cli' | null>('github_access')
/// An empty token removes the stored one.
export const setGithubToken = (token: string) => call<void>('set_github_token', { token })

export function onLauncherState(handler: (snapshot: Snapshot) => void): () => void {
  const unlisten = listen<Snapshot>('launcher:state', (event) => handler(event.payload))
  return () => void unlisten.then((stop) => stop())
}

/// The settings after the host changed them itself, e.g. when a shortcut hid the menu bar.
export function onSettings(handler: (settings: Settings) => void): () => void {
  const unlisten = listen<Settings>('launcher:settings', (event) => handler(event.payload))
  return () => void unlisten.then((stop) => stop())
}

/// A shortcut for an action of the shell, e.g. one that opens a panel.
export function onShortcut(handler: (action: string) => void): () => void {
  const unlisten = listen<string>('launcher:shortcut', (event) => handler(event.payload))
  return () => void unlisten.then((stop) => stop())
}

/// Something that went wrong in the app or its local server: an error, or a warning that only goes into the bell.
export interface Alert {
  text: string
  at: number
  error: boolean
}

export const recentAlerts = () => call<Alert[]>('recent_alerts')

export function onAlert(handler: (alert: Alert) => void): () => void {
  const unlisten = listen<Alert>('launcher:alert', (event) => handler(event.payload))
  return () => void unlisten.then((stop) => stop())
}

/// The keys pressed while `recordShortcut` is on, spelled like "Ctrl+Shift+K".
export function onShortcutRecorded(handler: (keys: string) => void): () => void {
  const unlisten = listen<string>('launcher:shortcut-recorded', (event) => handler(event.payload))
  return () => void unlisten.then((stop) => stop())
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}
