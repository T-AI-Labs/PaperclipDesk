import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'

import { Menubar, MenubarCheckboxItem, MenubarContent, MenubarItem, MenubarLabel, MenubarMenu, MenubarSeparator, MenubarSub, MenubarSubContent, MenubarSubTrigger, MenubarTrigger } from '@/components/ui/menubar'
import { Input } from '@/components/ui/input'
import { type CompanyChoice, type Menu, type MenuEntry, type MenuPin, type PageProps, errorMessage, holdOverlay, menuAction, onShortcut, openPaperclipPath, setMenuOpen } from '@/lib/client'
import { toast } from '@/lib/notifications'
import { SHELL_PANELS } from '@/shell/panels'
import NotificationBell from '@/shell/NotificationBell'
import SettingsMenu, { type Panel, ShortcutHint } from '@/shell/SettingsMenu'
import { t } from '@/i18n'

// Above Paperclip the webview is no taller than the bar until the host has made room for a menu.
const BAR_HEIGHT = 32
const CONNECTION_MENU = 'connection'
const ADDRESS_HOLDER = 'address'
const COMMANDS_SHOWN = 12

/// Entries that leave the view as it is: they open the browser, a folder, a dialog or the developer tools.
const STAYS = new Set(['help.docs', 'help.report_issue', 'help.data_folder', 'help.about', 'view.devtools'])

const TRIGGER = 'rounded-md px-2.5 py-1 text-xs font-normal hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent'

async function makeRoom(holder: string) {
  await holdOverlay(holder, true)
  if (window.innerHeight > BAR_HEIGHT) return
  await new Promise<void>((resolve) => {
    window.addEventListener('resize', () => resolve(), { once: true })
    setTimeout(resolve, 300)
  })
}

/// A path of Paperclip's own from what the user typed: a full URL keeps only its path, so it opens on the connection in front.
function typedPath(typed: string) {
  const text = typed.trim()
  if (/^https?:\/\//i.test(text) && URL.canParse(text)) {
    const url = new URL(text)
    return url.pathname + url.search + url.hash
  }
  return text.startsWith('/') ? text : `/${text}`
}

interface Command {
  id: string
  label: string
  group: string
  /// From a submenu: found by typing, not listed before that.
  deep: boolean
}

/// Everything the menus can do, for the address field to find by typing; what is ticked or disabled has nothing to do now.
function commandsOf(menus: Menu[], connectionMenu: MenuEntry[], companies: CompanyChoice[]) {
  const commands: Command[] = []
  const add = (entries: MenuEntry[], group: string, parents: string[] = []) => {
    for (const entry of entries) {
      if (entry.kind === 'submenu') add(entry.entries, group, [...parents, entry.label])
      if (entry.kind === 'item' && entry.enabled && entry.checked !== true) commands.push({ id: entry.id, label: [...parents, entry.label].join(' › '), group, deep: parents.length > 0 })
    }
  }
  menus.forEach((menu) => add(menu.entries, menu.label))
  commands.push(...companies.filter((company) => !company.current).map((company) => ({ id: `company.${company.id}`, label: t('Zu {company} wechseln', { company: company.name }), group: t('Firma'), deep: false })))
  add(connectionMenu, t('Verbindung'))
  return commands
}

function matching(commands: Command[], typed: string) {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean)
  const found = words.length === 0 ? commands.filter((command) => !command.deep) : commands.filter((command) => words.every((word) => `${command.label} ${command.group}`.toLowerCase().includes(word)))
  return found.slice(0, COMMANDS_SHOWN)
}

/// The path of the Paperclip page in front, and the way to everything else: a path opens in Paperclip, other words find what the menus can do.
function AddressBar({ path, commands, onCommand, onNavigate }: { path: string; commands: Command[]; onCommand: (id: string) => void; onNavigate: () => void }) {
  // While the user types, the field keeps their text instead of following Paperclip.
  const [draft, setDraft] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const typing = draft !== null && draft !== path
  const isAddress = typing && /^(\/|https?:\/\/)/i.test(draft.trim())
  const found = draft === null || isAddress ? [] : matching(commands, typing ? draft : '')
  // Before any typing Enter stays what it was: the path in the field.
  const chosen = typing ? found[active] : found[active - 1]

  function run(id: string) {
    input.current?.blur()
    onCommand(id)
  }

  return (
    <form
      className="mx-2 flex min-w-0 flex-1 justify-center"
      onSubmit={(event) => {
        event.preventDefault()
        if (chosen) return run(chosen.id)
        const target = typedPath(draft ?? path)
        input.current?.blur()
        onNavigate()
        void openPaperclipPath(target).catch((e: unknown) => toast.error(errorMessage(e)))
      }}
    >
      <div className="relative w-full max-w-xl">
        <Input
          ref={input}
          value={draft ?? path}
          onFocus={(event) => {
            setDraft(path)
            setActive(0)
            event.target.select()
            void makeRoom(ADDRESS_HOLDER)
          }}
          onBlur={() => {
            setDraft(null)
            void holdOverlay(ADDRESS_HOLDER, false)
          }}
          onChange={(event) => {
            setDraft(event.target.value)
            setActive(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') event.currentTarget.blur()
            // Before any typing the first entry is one step down, as Enter still means the path.
            const steps = typing ? found.length : found.length + 1
            if (steps > 0 && event.key === 'ArrowDown') setActive((index) => (index + 1) % steps)
            if (steps > 0 && event.key === 'ArrowUp') setActive((index) => (index - 1 + steps) % steps)
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') event.preventDefault()
            // The menu bar moves between its menus with the arrow keys.
            event.stopPropagation()
          }}
          aria-label={t('Adresse in Paperclip')}
          spellCheck={false}
          className="h-6 rounded-md border-sidebar-border bg-sidebar px-2 py-0 font-mono text-xs md:text-xs"
        />
        {draft !== null && !isAddress && (
          <div role="listbox" aria-label={t('Befehle')} className="absolute inset-x-0 top-7 z-40 flex max-h-96 flex-col overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
            {found.length === 0 && <span className="px-2 py-1.5 text-xs text-muted-foreground">{t('Keine Treffer')}</span>}
            {found.map((command) => (
              <button
                key={command.id}
                type="button"
                role="option"
                aria-selected={command === chosen}
                // The field keeps the focus until the command runs, or the list would be gone before the click arrives.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run(command.id)}
                className={`flex items-center gap-3 rounded-sm px-2 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-foreground ${command === chosen ? 'bg-accent text-accent-foreground' : ''}`}
              >
                <span className="min-w-0 flex-1 truncate">{command.label}</span>
                <span className="shrink-0 text-muted-foreground">{command.group}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </form>
  )
}

function Entries({ entries, shortcuts, onPanel, onNavigate }: { entries: MenuEntry[]; shortcuts: Record<string, string>; onPanel: (panel: Panel) => void; onNavigate: () => void }) {
  const inset = entries.some((entry) => entry.kind === 'item' && entry.checked !== null)
  return entries.map((entry, index) => {
    if (entry.kind === 'separator') return <MenubarSeparator key={index} />
    if (entry.kind === 'label') {
      return (
        <MenubarLabel key={index} inset={inset || undefined} className="text-[11px] font-normal text-muted-foreground">
          {entry.label}
        </MenubarLabel>
      )
    }
    if (entry.kind === 'submenu') {
      return (
        <MenubarSub key={index}>
          <MenubarSubTrigger inset={inset || undefined} className="text-xs">
            {entry.label}
          </MenubarSubTrigger>
          <MenubarSubContent>
            <Entries entries={entry.entries} shortcuts={shortcuts} onPanel={onPanel} onNavigate={onNavigate} />
          </MenubarSubContent>
        </MenubarSub>
      )
    }
    const panel = SHELL_PANELS[entry.id]
    const pick = () => {
      if (panel) return onPanel(panel)
      if (!STAYS.has(entry.id)) onNavigate()
      void menuAction(entry.id)
    }
    return entry.checked === null ? (
      <MenubarItem key={entry.id} inset={inset || undefined} disabled={!entry.enabled} onSelect={pick} className="text-xs">
        {entry.label}
        <ShortcutHint id={entry.id} shortcuts={shortcuts} />
      </MenubarItem>
    ) : (
      <MenubarCheckboxItem key={entry.id} checked={entry.checked} disabled={!entry.enabled} onSelect={pick} className="text-xs">
        {entry.label}
        <ShortcutHint id={entry.id} shortcuts={shortcuts} />
      </MenubarCheckboxItem>
    )
  })
}

/// The menu bar at the top of the window: Paperclip's menus at the left, the connection and the app's settings at the right.
export default function MenuBar({
  menus,
  pins,
  companies,
  connectionMenu,
  connectionName,
  zoomPercent,
  connected,
  paperclipPath,
  update,
  onPanel,
  onNavigate,
  ...settings
}: PageProps & { menus: Menu[]; pins: MenuPin[]; companies: CompanyChoice[]; connectionMenu: MenuEntry[]; connectionName: string | null; zoomPercent: number; connected: boolean; paperclipPath: string | null; update: string | null; onPanel: (panel: Panel) => void; onNavigate: () => void }) {
  const [open, setOpen] = useState('')
  const company = companies.find((known) => known.current)?.id ?? null

  function runCommand(id: string) {
    const panel = SHELL_PANELS[id]
    if (panel) return onPanel(panel)
    // Switching the company leaves the page in front, which follows it.
    if (!STAYS.has(id) && !id.startsWith('company.')) onNavigate()
    void menuAction(id)
  }
  const change = useCallback(
    async (next: string) => {
      if (next !== '' && open === '') await makeRoom('menu')
      setOpen(next)
      if (next === '') void holdOverlay('menu', false)
    },
    [open],
  )

  // After a reload of this page the host may still hold room for a menu that is gone.
  useEffect(() => void setMenuOpen(false), [])

  // The settings in the tray's menu open the gear.
  useEffect(() => onShortcut((action) => action === 'shell.settings' && void change('settings')), [change])

  // A menu left open would keep covering Paperclip after the user went elsewhere.
  useEffect(() => {
    if (open === '') return
    const close = () => {
      setOpen('')
      void holdOverlay('menu', false)
    }
    window.addEventListener('blur', close)
    return () => window.removeEventListener('blur', close)
  }, [open])

  return (
    <Menubar value={open} onValueChange={(next) => void change(next)} className="relative z-30 h-8 shrink-0 gap-0 rounded-none border-0 border-b border-sidebar-border bg-sidebar px-1.5 py-0 text-sidebar-foreground">
      {menus.map((menu, index) => (
        <MenubarMenu key={index} value={`menu-${index}`}>
          <MenubarTrigger className={TRIGGER}>{menu.label}</MenubarTrigger>
          <MenubarContent sideOffset={5} alignOffset={0}>
            <Entries entries={menu.entries} shortcuts={settings.settings.shortcuts} onPanel={onPanel} onNavigate={onNavigate} />
          </MenubarContent>
        </MenubarMenu>
      ))}

      {pins.length > 0 && <div aria-hidden className="mx-1 h-4 w-px bg-sidebar-border" />}
      {pins.map((pin) => (
        <button
          key={pin.id}
          type="button"
          disabled={!pin.enabled}
          onClick={() => runCommand(pin.id)}
          className={`${TRIGGER} disabled:opacity-50`}
        >
          {pin.label}
        </button>
      ))}

      {paperclipPath === null ? <div className="flex-1" /> : <AddressBar path={paperclipPath} commands={commandsOf(menus, connectionMenu, companies)} onCommand={runCommand} onNavigate={onNavigate} />}

      <MenubarMenu value={CONNECTION_MENU}>
        <MenubarTrigger className={`${TRIGGER} mr-1 flex items-center gap-1 border border-sidebar-border`}>
          {connectionName ?? t('Nicht verbunden')}
          <ChevronDown aria-hidden className="size-3 opacity-60" />
        </MenubarTrigger>
        <MenubarContent align="end" sideOffset={5} alignOffset={0}>
          <Entries entries={connectionMenu} shortcuts={settings.settings.shortcuts} onPanel={onPanel} onNavigate={onNavigate} />
        </MenubarContent>
      </MenubarMenu>

      <NotificationBell connected={connected} company={company} open={open === 'notifications'} onNavigate={onNavigate} />
      <SettingsMenu {...settings} zoomPercent={zoomPercent} connected={connected} update={update} onPanel={onPanel} />
    </Menubar>
  )
}
