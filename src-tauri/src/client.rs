use crate::i18n;
use std::collections::{HashMap, VecDeque};
use std::io::Write;
use std::sync::atomic::{AtomicBool, AtomicIsize, AtomicU8, AtomicU32, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, mpsc};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::webview::{DownloadEvent, NewWindowResponse, PageLoadEvent};
use tauri::webview::{Webview, WebviewBuilder};
use tauri::window::{Window, WindowBuilder};
use tauri::{AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, WebviewUrl};
use tauri_plugin_dialog::DialogExt;

use crate::companies;
use crate::connection::http::UreqFetch;
use crate::connection::preflight::{preflight_remote_connection, probe_session};
use crate::connection::profiles::{ConnectionStore, RemoteProfileInput, connections_file_path, now_iso};
use crate::connection::types::{BootstrapStatus, ConnectionMode, ConnectionProfile, ConnectionState, FailureReason, LOCAL_PROFILE_ID, RemotePreflightResult, SessionState};
use crate::connection::validate::normalize_remote_url;
use crate::connection::window_policy::{LOCAL_PARTITION, is_navigation_allowed, remote_partition, should_open_externally};
use crate::instance;
use crate::paths::DataPaths;
use crate::server::{self, ServerLayout};
use crate::server_package;
use crate::settings::{self, Settings};
use crate::shortcuts;

/// The window of the app; it holds the shell and, once connected, Paperclip as webviews, one shown at a time.
pub const WINDOW_LABEL: &str = "main";
/// The webview with the menu bar, the app's own pages and its settings.
pub const LAUNCHER_LABEL: &str = "shell";
pub const STATE_EVENT: &str = "launcher:state";
/// The settings after the host changed them itself, e.g. a shortcut that hid the menu bar.
const SETTINGS_EVENT: &str = "launcher:settings";
/// A shortcut for an action the shell carries out, such as opening one of its panels.
const SHORTCUT_EVENT: &str = "launcher:shortcut";
/// The keys pressed while the user assigns a shortcut.
const RECORDED_EVENT: &str = "launcher:shortcut-recorded";
const PAGE_LOAD_TIMEOUT: Duration = Duration::from_secs(30);
const HEALTH_POLL_INTERVAL: Duration = Duration::from_secs(30);
const UNPACKING_STEPS: u64 = 1 << 40;
const HEALTH_RETRY_INTERVAL: Duration = Duration::from_secs(5);
const HEALTH_MISSES: u32 = 3;
const SERVER_OUTPUT_LINES: usize = 200;
/// The height of the menu bar, which the shell keeps visible above Paperclip; `MenuBar.tsx` fills it.
const MENU_BAR_HEIGHT: f64 = 32.0;
/// Paperclip's routes start with the company's prefix, and its UI keeps the selected company in local storage.
const OPEN_COMPANY_PAGE: &str = "path => fetch('/api/companies').then(r => r.json()).then(companies => { const company = companies.find(c => c.id === localStorage.getItem('paperclip.selectedCompanyId')) ?? companies[0]; if (company) { history.pushState(null, '', `/${company.issuePrefix}/${path}`); dispatchEvent(new PopStateEvent('popstate')); } })";
/// Paperclip opens its first company at `/` before it reads the one it stored, and then stores that first one; the
/// request is synchronous so the route names the stored company before Paperclip's own scripts read it.
const OPEN_SELECTED_COMPANY: &str = "if (location.pathname === '/') try { const id = localStorage.getItem('paperclip.selectedCompanyId'); if (id) { const request = new XMLHttpRequest(); request.open('GET', '/api/companies', false); request.send(); const company = request.status === 200 && JSON.parse(request.responseText).find(c => c.id === id); if (company) history.replaceState(null, '', `/${company.issuePrefix}`); } } catch {}";
/// Paperclip opens its command palette on Ctrl+K at the document; its actions are told apart only by their English labels.
const COMMAND_PALETTE: &str = "action => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); if (action) setTimeout(() => document.querySelector(`[cmdk-item][data-value^=\"${action}\"]`)?.click(), 300); }";
/// Paperclip keeps a light or dark mode chosen in its own menu; without one it follows the colour scheme the app gives the webview.
const PAPERCLIP_THEME_KEY: &str = "paperclip.theme";
const SHELL_PROFILE: &str = "launcher";
/// What wry passes when a webview names no browser arguments of its own: no mini menu and no SmartScreen.
const WRY_DEFAULT_BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection";
const INSECURE_HTTP_NOT_CONFIRMED: &str = "HTTP-Remotes erfordern die Bestätigung, dass du eine unsichere Verbindung zulassen möchtest.";
/// How long a dev build waits for Vite before it loads the page anyway.
#[cfg(dev)]
const DEV_SERVER_WAIT: Duration = Duration::from_secs(60);
#[cfg(dev)]
const LOADING_PAGE: &str = "data:text/html;charset=utf-8,<!doctype html><html lang=de><head><meta charset=utf-8><title>Paperclip Studio</title><style>body{margin:0;height:100vh;display:grid;place-items:center;font-family:'Segoe UI Variable','Segoe UI',sans-serif;background:rgb(255,255,255);color:rgb(10,10,10)}.logo{width:56px;height:56px;border-radius:16px;background:rgb(23,23,23);display:grid;place-items:center;margin:0 auto 16px}.logo span{width:22px;height:22px;border-radius:50px;border:3px solid rgb(250,250,250);border-top-color:transparent;animation:spin .9s linear infinite}p{margin:0;text-align:center}.title{font-size:18px;font-weight:600}.detail{font-size:14px;color:rgb(115,115,115);margin-top:4px}@keyframes spin{to{transform:rotate(360deg)}}@media (prefers-color-scheme:dark){body{background:rgb(10,10,10);color:rgb(250,250,250)}.logo{background:rgb(229,229,229)}.logo span{border-color:rgb(23,23,23);border-top-color:transparent}.detail{color:rgb(161,161,161)}}</style></head><body><div><div class=logo><span></span></div><p class=title>Paperclip Studio startet …</p><p class=detail>Warte auf den Entwicklungsserver</p></div></body></html>";

/// What the webviews were last laid out for: the one in front, the window's size, whether a menu is open and whether the bar is shown.
type Layout = (String, u32, u32, bool, bool);

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "kebab-case")]
pub enum LauncherView {
    /// Local or remote, offered on the first start and whenever the user wants to choose at every start.
    Welcome,
    /// The saved remotes.
    Chooser,
    LocalBoot,
    Connecting,
    Error,
}

/// The pages of the app's own window; the settings are no page, the shell shows them over whatever is in front.
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum LauncherPage {
    Paperclip,
    Connect,
    Logs,
}

#[derive(Serialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum BootStep {
    Init,
    Database,
    Server,
    Ready,
}

#[derive(Serialize, Clone, Debug)]
pub struct BootStatus {
    step: BootStep,
    detail: String,
    progress: u8,
}

#[derive(Serialize, Clone, Debug)]
pub struct ConnectionError {
    title: String,
    detail: String,
}

/// What the app's own window shows; the window may open later than a boot starts, so it reads this instead of following events only.
struct Launcher {
    page: LauncherPage,
    view: LauncherView,
    /// Bumped whenever the app itself changes the page or view, so the window can tell that from its own navigation.
    view_seq: u64,
    label: Option<String>,
    url: Option<String>,
    boot_status: Option<BootStatus>,
    connection_error: Option<ConnectionError>,
}

#[derive(Clone, Debug)]
pub struct CurrentConnection {
    pub mode: ConnectionMode,
    pub profile_id: Option<String>,
    pub start_url: String,
    pub allowed_origin: String,
    pub partition: String,
}

/// A connection that stays open behind the one in front, its view hidden.
struct Parked {
    connection: CurrentConnection,
    label: String,
    zoom: f64,
}

/// An open connection as the window lists it, in the order they were opened.
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct OpenConnection {
    /// Names the connection while it is open.
    key: String,
    profile_id: Option<String>,
    name: String,
    local: bool,
    front: bool,
}

/// The local server stopped working; the shell asks whether to start it again or end the app.
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Recovery {
    message: String,
    /// The server's last output or the failed health check.
    detail: String,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    view: LauncherView,
    view_seq: u64,
    page: LauncherPage,
    label: Option<String>,
    url: Option<String>,
    boot_status: Option<BootStatus>,
    connection_error: Option<ConnectionError>,
    has_current_connection: bool,
    current_connection_name: Option<String>,
    current_profile_id: Option<String>,
    open_connections: Vec<OpenConnection>,
    menu: Vec<crate::menu::Menu>,
    /// The companies of the Paperclip in front, for the pages of the app that work on one of them.
    companies: Vec<crate::menu::CompanyChoice>,
    /// What the connection chip at the right of the menu bar offers.
    connection_menu: Vec<crate::menu::Entry>,
    zoom_percent: u32,
    /// The path of the Paperclip page in front, with its query and fragment; only while the address bar is turned on.
    paperclip_path: Option<String>,
    /// Whether the menu bar is shown right now: as the setting says, or as F10 and the like asked for in full screen.
    menu_bar_shown: bool,
    state: ConnectionState,
    profiles: Vec<ConnectionProfile>,
    local_server_version: Option<String>,
    local_server_installed: bool,
    /// The language the app speaks, after "System" has been resolved.
    language: &'static str,
    recovery: Option<Recovery>,
}

#[derive(Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RemoteConnect {
    pub profile_id: Option<String>,
    pub remote_url: String,
    pub display_name: Option<String>,
    #[serde(default)]
    pub save_profile: bool,
    #[serde(default)]
    pub allow_insecure_http: bool,
}

/// What a starting server has printed and how far the boot got.
#[derive(Default)]
struct BootProgress {
    database_ready: AtomicBool,
    listening: AtomicBool,
    shown: AtomicU8,
    output: Mutex<VecDeque<String>>,
    exit: Mutex<Option<Option<i32>>>,
}

impl BootProgress {
    fn tail(&self, lines: usize) -> String {
        let output = self.output.lock().unwrap();
        output.iter().skip(output.len().saturating_sub(lines)).cloned().collect::<Vec<_>>().join("\n")
    }
}

pub struct Client {
    handle: AppHandle,
    pub paths: DataPaths,
    pub store: Mutex<ConnectionStore>,
    pub settings: Mutex<Settings>,
    launcher: Mutex<Launcher>,
    launcher_opening: Mutex<()>,
    /// The connection in front and, in `main_label`, its view.
    current: Mutex<Option<CurrentConnection>>,
    parked: Mutex<Vec<Parked>>,
    server_pid: Mutex<Option<u32>>,
    main_label: Mutex<Option<String>>,
    window_counter: AtomicU32,
    boot_sequence: AtomicU64,
    monitor_generation: AtomicU64,
    recovery: Mutex<Option<Recovery>>,
    quitting: AtomicBool,
    zoom: Mutex<f64>,
    /// Whether a menu of the shell's menu bar is open and needs room below the bar.
    menu_open: AtomicBool,
    shell_hwnd: AtomicIsize,
    layout: Mutex<Option<Layout>>,
    /// While the user assigns a shortcut, keys go to the shell instead of starting actions.
    recording_shortcut: AtomicBool,
    /// Full screen hides the menu bar; this shows it there until full screen ends.
    bar_in_full_screen: AtomicBool,
    companies: Mutex<Option<companies::Known>>,
    /// Bumped whenever the app itself moves Paperclip to another company, so a list read before that does not undo it.
    companies_generation: AtomicU64,
    remote_debugging_port: Option<u16>,
    /// The browser profiles in the order their ports follow the first one; the shell's comes first.
    debugged_profiles: Mutex<Vec<String>>,
}

impl Client {
    pub fn new(handle: AppHandle, paths: DataPaths, remote_debugging_port: Option<u16>) -> Arc<Self> {
        let settings = settings::load(&settings::file_path(&paths.user_data));
        i18n::set(&settings.language);
        Arc::new(Self {
            store: Mutex::new(ConnectionStore::open(connections_file_path(&paths.user_data))),
            settings: Mutex::new(settings),
            handle,
            paths,
            launcher: Mutex::new(Launcher { page: LauncherPage::Connect, view: LauncherView::Welcome, view_seq: 0, label: None, url: None, boot_status: None, connection_error: None }),
            launcher_opening: Mutex::default(),
            current: Mutex::default(),
            parked: Mutex::default(),
            server_pid: Mutex::default(),
            main_label: Mutex::default(),
            window_counter: AtomicU32::new(0),
            boot_sequence: AtomicU64::new(0),
            monitor_generation: AtomicU64::new(0),
            recovery: Mutex::new(None),
            quitting: AtomicBool::new(false),
            zoom: Mutex::new(1.0),
            menu_open: AtomicBool::new(false),
            shell_hwnd: AtomicIsize::new(0),
            layout: Mutex::default(),
            recording_shortcut: AtomicBool::new(false),
            bar_in_full_screen: AtomicBool::new(false),
            companies: Mutex::default(),
            companies_generation: AtomicU64::new(0),
            remote_debugging_port,
            debugged_profiles: Mutex::new(vec![SHELL_PROFILE.into()]),
        })
    }

    /// A webview of a test run with remote debugging listens on the port of its browser profile. WebView2 refuses a profile
    /// whose browser still runs with other arguments, so a profile keeps its port when its connection opens again.
    fn browser_args(&self, profile: &str) -> Option<String> {
        let first = self.remote_debugging_port?;
        let mut profiles = self.debugged_profiles.lock().unwrap();
        let index = profiles.iter().position(|known| known == profile).unwrap_or_else(|| {
            profiles.push(profile.to_owned());
            profiles.len() - 1
        });
        Some(format!("{WRY_DEFAULT_BROWSER_ARGS} --remote-debugging-port={}", first + index as u16))
    }

    pub fn handle(&self) -> &AppHandle {
        &self.handle
    }

    fn layout(&self) -> Result<ServerLayout, String> {
        ServerLayout::find(&self.paths.server_packages(), &self.server_version())
    }

    /// The server version the local start runs: the newer one the user installed, or the one this build is tested with.
    pub fn server_version(&self) -> String {
        server_package::wanted(self.settings.lock().unwrap().server_version.as_deref())
    }

    /// A release build fetches the version it is tested with by the checksum built into it; a newer one comes from the signed list.
    fn can_download_server(&self) -> bool {
        self.server_version() != server_package::VERSION || server_package::pinned_package().is_some()
    }

    /// The installed server's version, or the one the app would download.
    pub fn local_server_version(&self) -> Option<String> {
        match self.layout() {
            Ok(layout) => layout.version(),
            Err(_) => self.can_download_server().then(|| self.server_version()),
        }
    }

    /// The server versions newer than the one the local start runs, newest first.
    pub fn newer_server_versions(&self) -> Result<Vec<server_package::Package>, String> {
        let current = self.server_version();
        let mut newer: Vec<_> = server_package::catalog()?.into_iter().filter(|package| server_package::is_newer(&package.version, &current)).collect();
        newer.sort_by(|left, right| if server_package::is_newer(&left.version, &right.version) { std::cmp::Ordering::Less } else { std::cmp::Ordering::Greater });
        newer.dedup_by(|left, right| left.version == right.version);
        Ok(newer)
    }

    /// Switches the local server to a newer version from the signed list and starts it. The new server migrates the
    /// database for good, so `backup` copies the data first; returns where the copy went.
    pub fn upgrade_server(self: &Arc<Self>, version: &str, backup: bool) -> Result<Option<std::path::PathBuf>, String> {
        if !server_package::is_newer(version, &self.server_version()) {
            return Err(i18n::t("Nur neuere Server-Versionen lassen sich installieren.").to_owned());
        }
        if !server_package::catalog()?.iter().any(|package| package.version == version) {
            return Err(i18n::f("Die Server-Version {} ist nicht verfügbar.", &[&version]));
        }
        self.stop_local();
        let copy = if backup { instance::backup(&instance::instance_dir(&self.paths.paperclip_home), &chrono::Local::now().format("%Y%m%d-%H%M%S").to_string())? } else { None };
        let settings = {
            let mut settings = self.settings.lock().unwrap();
            settings.server_version = Some(version.to_owned());
            settings.clone()
        };
        settings::save(&settings::file_path(&self.paths.user_data), &settings).map_err(|e| i18n::f("Einstellungen ließen sich nicht speichern: {}", &[&e]))?;
        if let Err(e) = self.handle.emit_to(LAUNCHER_LABEL, SETTINGS_EVENT, &settings) {
            tracing::warn!("sending the settings: {e}");
        }
        let client = Arc::clone(self);
        std::thread::spawn(move || client.boot_local(true));
        Ok(copy)
    }

    /// Fetches the server package the local start needs; the boot view shows how far it is.
    fn install_server(&self, boot_id: u64) -> Result<(), String> {
        let version = self.server_version();
        let package = match server_package::pinned_package().filter(|package| package.version == version) {
            Some(package) => package,
            None => server_package::catalog()?.into_iter().find(|package| package.version == version).ok_or_else(|| i18n::f("Die Server-Version {} ist nicht verfügbar.", &[&version]))?,
        };
        let megabytes = |bytes: u64| bytes / 1_048_576;
        let shown = AtomicU64::new(u64::MAX);
        server_package::install(
            &self.paths.server_packages(),
            &package,
            |progress| {
                // The download's and the unpacking's steps must not meet, or the first of the unpacking would not show.
                let (step, detail) = match progress {
                    server_package::Progress::Downloading(done, Some(total)) if total > 0 => (done * 100 / total, i18n::f("Paperclip-Server wird heruntergeladen … {} von {} MB", &[&megabytes(done), &megabytes(total)])),
                    server_package::Progress::Downloading(done, _) => (megabytes(done), i18n::f("Paperclip-Server wird heruntergeladen … {} MB", &[&megabytes(done)])),
                    server_package::Progress::Unpacking(done, Some(total)) if total > 0 => (UNPACKING_STEPS + done * 100 / total, i18n::f("Paperclip-Server wird entpackt … {} von {} Dateien", &[&done.min(total), &total])),
                    server_package::Progress::Unpacking(..) => (UNPACKING_STEPS, i18n::t("Paperclip-Server wird entpackt …").to_owned()),
                };
                if shown.swap(step, Ordering::SeqCst) != step && !self.superseded(boot_id) {
                    self.boot_status(BootStep::Init, &detail, 5);
                }
            },
            || self.superseded(boot_id),
        )
    }

    pub fn snapshot(&self) -> Snapshot {
        let menu = crate::menu::build(self);
        let connection_menu = crate::menu::connection_entries(self);
        let companies = crate::menu::company_choices(self);
        let paperclip_path = self.paperclip_webview().filter(|_| self.settings.lock().unwrap().show_address_bar).and_then(|webview| webview.url().ok()).map(|address| address[url::Position::BeforePath..].to_owned());
        let launcher = self.launcher.lock().unwrap();
        let store = self.store.lock().unwrap();
        let current = self.current.lock().unwrap();
        let front = self.main_label.lock().unwrap().clone();
        let mut open: Vec<(String, &CurrentConnection, bool)> = current.as_ref().zip(front).map(|(connection, label)| (label, connection, true)).into_iter().collect();
        let parked = self.parked.lock().unwrap();
        open.extend(parked.iter().map(|parked| (parked.label.clone(), &parked.connection, false)));
        open.sort_by_key(|(label, ..)| label.rsplit('-').next().and_then(|count| count.parse::<u32>().ok()));
        Snapshot {
            view: launcher.view,
            view_seq: launcher.view_seq,
            page: launcher.page,
            label: launcher.label.clone(),
            url: launcher.url.clone(),
            boot_status: launcher.boot_status.clone(),
            connection_error: launcher.connection_error.clone(),
            has_current_connection: current.is_some(),
            current_connection_name: current.as_ref().map(|connection| connection_name(connection, &store)),
            current_profile_id: current.as_ref().and_then(|connection| connection.profile_id.clone()),
            open_connections: open
                .into_iter()
                .map(|(_, connection, front)| OpenConnection {
                    key: connection.partition.clone(),
                    profile_id: connection.profile_id.clone(),
                    name: connection_name(connection, &store),
                    local: connection.mode == ConnectionMode::LocalEmbedded,
                    front,
                })
                .collect(),
            menu,
            companies,
            connection_menu,
            zoom_percent: self.zoom_percent(),
            paperclip_path,
            menu_bar_shown: self.menu_bar_shown(),
            state: store.state().clone(),
            profiles: store.list_profiles(),
            local_server_version: self.local_server_version(),
            local_server_installed: self.layout().is_ok(),
            language: i18n::current(),
            recovery: self.recovery.lock().unwrap().clone(),
        }
    }

    /// Tells the app's window what changed.
    pub fn send_state(&self) {
        let snapshot = self.snapshot();
        if let Err(e) = self.handle.emit_to(LAUNCHER_LABEL, STATE_EVENT, &snapshot) {
            tracing::warn!("sending the launcher state: {e}");
        }
        crate::tray::follow(&self.handle, &snapshot.menu);
        self.relayout();
    }

    /// The saved connections that are open, the one in front first.
    pub fn open_profile_ids(&self) -> Vec<String> {
        let front = self.current.lock().unwrap().as_ref().and_then(|connection| connection.profile_id.clone());
        let parked: Vec<_> = self.parked.lock().unwrap().iter().filter_map(|parked| parked.connection.profile_id.clone()).collect();
        front.into_iter().chain(parked).collect()
    }

    /// The open connections that have no saved profile, by key and name: a remote that was connected once without saving it.
    pub fn open_unsaved_connections(&self) -> Vec<(String, String)> {
        let front = self.current.lock().unwrap().clone();
        let parked: Vec<_> = self.parked.lock().unwrap().iter().map(|parked| parked.connection.clone()).collect();
        let store = self.store.lock().unwrap();
        let mut unsaved: Vec<_> = front.into_iter().chain(parked).filter(|connection| connection.profile_id.is_none()).map(|connection| (connection.partition.clone(), connection_name(&connection, &store))).collect();
        unsaved.sort();
        unsaved
    }

    fn is_open(&self, matches: impl Fn(&CurrentConnection) -> bool) -> bool {
        let front = self.current.lock().unwrap().as_ref().is_some_and(&matches);
        front || self.parked.lock().unwrap().iter().any(|parked| matches(&parked.connection))
    }

    /// Moves the connection in front behind the others and hides its view.
    fn park_front(&self) {
        let connection = self.current.lock().unwrap().take();
        let label = self.main_label.lock().unwrap().take();
        let zoom = std::mem::replace(&mut *self.zoom.lock().unwrap(), 1.0);
        if let (Some(connection), Some(label)) = (connection, label)
            && let Some(webview) = self.handle.get_webview(&label)
        {
            let _ = webview.hide();
            self.parked.lock().unwrap().push(Parked { connection, label, zoom });
        }
    }

    fn set_front(&self, next: Parked) {
        *self.current.lock().unwrap() = Some(next.connection);
        *self.main_label.lock().unwrap() = Some(next.label);
        *self.zoom.lock().unwrap() = next.zoom;
    }

    /// Puts an open connection in front; the one that was there stays open behind it. False when none matches.
    fn bring_to_front(&self, matches: impl Fn(&CurrentConnection) -> bool) -> bool {
        if self.current.lock().unwrap().as_ref().is_some_and(&matches) {
            return true;
        }
        let next = {
            let mut parked = self.parked.lock().unwrap();
            parked.iter().position(|parked| matches(&parked.connection)).map(|index| parked.remove(index))
        };
        let Some(next) = next else { return false };
        self.park_front();
        self.set_front(next);
        true
    }

    /// Puts a newly opened connection in front. If it was open already, its old view gives way; the others stay open behind it.
    fn put_in_front(&self, connection: CurrentConnection, webview: &Webview) {
        self.close_open(|open| open.partition == connection.partition);
        self.park_front();
        self.set_front(Parked { connection, label: webview.label().to_owned(), zoom: 1.0 });
        self.fit_window_to_paperclip();
    }

    /// Closes the views of the connections that match and forgets them. If the one in front was among them, the one opened last takes its place.
    fn close_open(&self, matches: impl Fn(&CurrentConnection) -> bool) {
        let mut labels: Vec<String> = {
            let mut parked = self.parked.lock().unwrap();
            let (closed, kept): (Vec<Parked>, Vec<Parked>) = std::mem::take(&mut *parked).into_iter().partition(|parked| matches(&parked.connection));
            *parked = kept;
            closed.into_iter().map(|parked| parked.label).collect()
        };
        let front = self.current.lock().unwrap().take_if(|connection| matches(connection)).is_some();
        if front {
            labels.extend(self.main_label.lock().unwrap().take());
            let next = self.parked.lock().unwrap().pop();
            match next {
                Some(next) => self.set_front(next),
                None => *self.zoom.lock().unwrap() = 1.0,
            }
        }
        for label in labels {
            if let Some(webview) = self.handle.get_webview(&label) {
                let _ = webview.close();
            }
        }
    }

    /// Shows an open connection, e.g. from its menu entry.
    pub fn activate_connection(&self, key: &str) {
        if self.bring_to_front(|connection| connection.partition == key) {
            self.show_paperclip();
        }
    }

    /// Closes one open connection; the local one takes its server with it.
    pub fn close_connection(&self, key: &str) {
        let local = self.is_open(|connection| connection.partition == key && connection.mode == ConnectionMode::LocalEmbedded);
        if local {
            self.next_boot();
        }
        self.close_open(|connection| connection.partition == key);
        if local {
            self.kill_server();
        }
        let on_paperclip = self.launcher.lock().unwrap().page == LauncherPage::Paperclip;
        match (self.paperclip_webview().is_some(), on_paperclip) {
            (true, true) => self.show_paperclip(),
            (false, true) => self.show_launcher(LauncherView::Welcome, None, None),
            _ => self.send_state(),
        }
    }

    /// The title bar follows the app's colour scheme instead of only Windows' own.
    /// Makes every open Paperclip follow the app's colour scheme again; a page that has a mode of its own reloads without it.
    pub fn reset_paperclip_theme(&self) {
        let script = format!("try {{ if (localStorage.getItem('{PAPERCLIP_THEME_KEY}') !== null) {{ localStorage.removeItem('{PAPERCLIP_THEME_KEY}'); location.reload() }} }} catch {{}}");
        for (label, webview) in self.handle.webviews() {
            if label.starts_with("paperclip-")
                && let Err(e) = webview.eval(&script)
            {
                tracing::warn!("resetting Paperclip's colour scheme in {label}: {e}");
            }
        }
    }

    pub fn apply_color_scheme(&self) {
        let theme = match self.settings.lock().unwrap().color_scheme.as_str() {
            "dark" => Some(tauri::Theme::Dark),
            "light" => Some(tauri::Theme::Light),
            _ => None,
        };
        let _ = self.handle.run_on_main_thread(move || crate::menu::apply_color_scheme(theme));
        if let Some(window) = self.window()
            && let Err(e) = window.set_theme(theme)
        {
            tracing::warn!("applying the colour scheme to the window: {e}");
        }
    }

    pub fn window(&self) -> Option<Window> {
        self.handle.get_window(WINDOW_LABEL)
    }

    /// The page the user is looking at: Paperclip while it is the main view, the app's own page otherwise.
    pub fn active_webview(&self) -> Option<Webview> {
        let on_paperclip = self.launcher.lock().unwrap().page == LauncherPage::Paperclip;
        on_paperclip.then(|| self.paperclip_webview()).flatten().or_else(|| self.handle.get_webview(LAUNCHER_LABEL))
    }

    /// The webviews are laid out by hand: for its own pages the shell fills the window; while Paperclip is the main view, the shell
    /// is only the menu bar above it.
    pub fn relayout(&self) {
        let Some(window) = self.window() else { return };
        let Ok(size) = window.inner_size() else { return };
        if size.width == 0 || size.height == 0 {
            return;
        }
        let paperclip = self.paperclip_webview();
        let on_paperclip = paperclip.is_some() && self.launcher.lock().unwrap().page == LauncherPage::Paperclip;
        let shown = paperclip.as_ref().filter(|_| on_paperclip).map_or_else(|| LAUNCHER_LABEL.to_owned(), |webview| webview.label().to_owned());
        // An open menu needs room below the bar: the shell then lies over Paperclip, see-through wherever it draws nothing.
        let menu_open = on_paperclip && self.menu_open.load(Ordering::SeqCst);
        let bar_shown = self.menu_bar_shown();
        let layout = (shown, size.width, size.height, menu_open, bar_shown);
        let mut applied = self.layout.lock().unwrap();
        if applied.as_ref() == Some(&layout) {
            return;
        }
        // Showing and resizing a webview that already sits right makes it flicker.
        let only_menu = applied.as_ref().is_some_and(|applied| (&applied.0, applied.1, applied.2, applied.4) == (&layout.0, layout.1, layout.2, layout.4));
        let bar = if on_paperclip && bar_shown { ((MENU_BAR_HEIGHT * window.scale_factor().unwrap_or(1.0)).round() as u32).min(size.height) } else { 0 };
        let shell_height = if on_paperclip && !menu_open { bar } else { size.height };
        for (webview, top, height) in [(self.handle.get_webview(LAUNCHER_LABEL), 0, shell_height), (paperclip.filter(|_| !only_menu), bar, if on_paperclip { size.height - bar } else { 0 })] {
            let Some(webview) = webview else { continue };
            if height > 0 {
                // Position and size in one go: set apart, the size can get lost when the position changes as well.
                let _ = webview.set_bounds(tauri::Rect { position: tauri::PhysicalPosition::new(0, top).into(), size: tauri::PhysicalSize::new(size.width, height).into() });
                let _ = webview.show();
            } else {
                let _ = webview.hide();
            }
        }
        if menu_open {
            self.raise_shell();
        }
        *applied = Some(layout);
    }

    /// Puts the shell above the Paperclip webviews: they were created after it and so lie over it, and Tauri has no call for the order of webviews.
    fn raise_shell(&self) {
        use windows_sys::Win32::UI::WindowsAndMessaging::{HWND_TOP, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SetWindowPos};
        let shell = self.shell_hwnd.load(Ordering::SeqCst);
        // On the main thread, so it comes after the resize that was queued there.
        let _ = self.handle.run_on_main_thread(move || unsafe {
            SetWindowPos(shell as _, HWND_TOP, 0, 0, 0, 0, SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE);
        });
    }

    /// The shell opened or closed a menu of its menu bar; once it is closed, the keyboard is Paperclip's again.
    pub fn set_menu_open(&self, open: bool) {
        self.menu_open.store(open, Ordering::SeqCst);
        // The user may have switched the company in Paperclip itself since the list was read.
        if open {
            self.refresh_companies();
        }
        self.relayout();
        if !open
            && self.launcher.lock().unwrap().page == LauncherPage::Paperclip
            && let Some(paperclip) = self.paperclip_webview()
        {
            let _ = paperclip.set_focus();
        }
    }

    /// The shell assigns a shortcut and wants the next keys instead of their actions.
    pub fn record_shortcut(&self, recording: bool) {
        self.recording_shortcut.store(recording, Ordering::SeqCst);
    }

    /// A key went down in one of the webviews; true when it is the app's, so the page does not see it. Runs on the main thread.
    pub fn pressed(self: &Arc<Self>, keys: &str, repeated: bool) -> bool {
        if self.recording_shortcut.load(Ordering::SeqCst) {
            if !repeated && let Err(e) = self.handle.emit_to(LAUNCHER_LABEL, RECORDED_EVENT, keys) {
                tracing::warn!("sending the recorded keys: {e}");
            }
            return true;
        }
        let Some(action) = shortcuts::action_for(&self.settings.lock().unwrap().shortcuts, keys).map(str::to_owned) else { return false };
        if repeated {
            return true;
        }
        if action == shortcuts::TOGGLE_MENU_BAR {
            let client = Arc::clone(self);
            std::thread::spawn(move || client.toggle_menu_bar());
        } else if action.starts_with("shell.") {
            self.shell_action(&action);
        } else {
            crate::menu::handle(self, &action);
        }
        true
    }

    /// Hands the shell an action it carries out itself, such as opening a panel.
    pub fn shell_action(&self, action: &str) {
        if let Err(e) = self.handle.emit_to(LAUNCHER_LABEL, SHORTCUT_EVENT, action) {
            tracing::warn!("sending an action to the shell: {e}");
        }
    }

    /// Whether the menu bar is shown: in full screen only when asked for there, otherwise as the setting says.
    fn menu_bar_shown(&self) -> bool {
        if self.window().and_then(|window| window.is_fullscreen().ok()).unwrap_or(false) {
            return self.bar_in_full_screen.load(Ordering::SeqCst);
        }
        self.settings.lock().unwrap().show_menu_bar
    }

    /// Enters or leaves full screen; either way the menu bar goes back to what the setting says.
    pub fn toggle_full_screen(&self) {
        let Some(window) = self.window() else { return };
        self.bar_in_full_screen.store(false, Ordering::SeqCst);
        if let Err(e) = window.is_fullscreen().and_then(|fullscreen| window.set_fullscreen(!fullscreen)) {
            tracing::warn!("switching full screen: {e}");
        }
        self.relayout();
        self.send_state();
    }

    /// Hides the menu bar or shows it again. The setting outlives the app; in full screen the bar only shows until full screen ends.
    fn toggle_menu_bar(&self) {
        if self.window().and_then(|window| window.is_fullscreen().ok()).unwrap_or(false) {
            self.bar_in_full_screen.fetch_xor(true, Ordering::SeqCst);
            self.relayout();
            self.send_state();
            return;
        }
        let settings = {
            let mut settings = self.settings.lock().unwrap();
            settings.show_menu_bar = !settings.show_menu_bar;
            settings.clone()
        };
        if let Err(e) = settings::save(&settings::file_path(&self.paths.user_data), &settings) {
            tracing::warn!("saving the settings: {e}");
        }
        if let Err(e) = self.handle.emit_to(LAUNCHER_LABEL, SETTINGS_EVENT, &settings) {
            tracing::warn!("sending the settings: {e}");
        }
        self.relayout();
        self.send_state();
    }

    /// Opens the app's own window on one of its pages.
    pub fn show_page(&self, page: LauncherPage) {
        let page = if page == LauncherPage::Paperclip && self.paperclip_webview().is_none() { LauncherPage::Connect } else { page };
        {
            let mut launcher = self.launcher.lock().unwrap();
            launcher.page = page;
            launcher.view_seq += 1;
        }
        if let Err(e) = self.open_launcher_window() {
            tracing::error!("opening the launcher window: {e}");
        }
        self.send_state();
    }

    fn navigate(&self, view: LauncherView, label: Option<&str>, url: Option<&str>) {
        let mut launcher = self.launcher.lock().unwrap();
        launcher.page = LauncherPage::Connect;
        launcher.view = view;
        launcher.view_seq += 1;
        launcher.label = label.map(str::to_owned);
        launcher.url = url.map(str::to_owned);
        if view == LauncherView::LocalBoot {
            launcher.boot_status = None;
        }
    }

    /// Opens the app's own window, or brings it to the front, on the given view.
    pub fn show_launcher(&self, view: LauncherView, label: Option<&str>, url: Option<&str>) {
        self.navigate(view, label, url);
        if let Err(e) = self.open_launcher_window() {
            tracing::error!("opening the launcher window: {e}");
        }
        self.send_state();
    }

    fn open_launcher_window(&self) -> tauri::Result<()> {
        let _opening = self.launcher_opening.lock().unwrap();
        if let Some(window) = self.window() {
            // Tauri's set_focus takes the foreground by force, even from a game in full screen, so a boot that ends in the background only flashes the taskbar button.
            if !app_in_front() {
                return window.request_user_attention(Some(tauri::UserAttentionType::Informational));
            }
            window.unminimize()?;
            window.show()?;
            return window.set_focus();
        }
        let config = self.handle.config().app.windows.iter().find(|w| w.label == WINDOW_LABEL).expect("main window in tauri.conf.json");
        let window = WindowBuilder::from_config(&self.handle, config)?.build()?;
        // Its own browser profile under the app's data, so a run with moved data shares nothing with an installed one.
        let profile = self.paths.webview_data.join(SHELL_PROFILE);
        add_shell(&window, config.url.clone(), profile, self.browser_args(SHELL_PROFILE))?;
        if let Some(shell) = self.handle.get_webview(LAUNCHER_LABEL) {
            shortcuts::watch(&shell, self.handle.clone());
        }
        self.shell_hwnd.store(webview_hwnd(&window), Ordering::SeqCst);
        self.apply_color_scheme();
        self.relayout();
        Ok(())
    }

    /// Makes Paperclip the main view and puts the keyboard focus into it.
    fn show_paperclip(&self) {
        self.launcher.lock().unwrap().page = LauncherPage::Paperclip;
        self.send_state();
        if let Some(paperclip) = self.paperclip_webview() {
            let _ = paperclip.set_focus();
        }
        self.refresh_companies();
    }

    /// Reads the companies of the connection in front again; the menu bar shows them once the page has answered.
    fn refresh_companies(&self) {
        self.read_companies(false);
    }

    /// Paperclip moved to another route or loaded its page anew, e.g. after the user signed in or picked a company there.
    fn follow_route(&self, view: &str) {
        if self.main_label.lock().unwrap().as_deref() == Some(view) {
            self.read_companies(true);
            if self.settings.lock().unwrap().show_address_bar {
                // Off the main thread, which the snapshot needs for reading the page's URL.
                let client = Arc::clone(&self.handle.state::<Arc<Client>>());
                std::thread::spawn(move || client.send_state());
            }
        }
    }

    fn read_companies(&self, unless_on_same_company: bool) {
        let client = Arc::clone(&self.handle.state::<Arc<Client>>());
        std::thread::spawn(move || {
            let Some(webview) = client.paperclip_webview() else { return };
            if unless_on_same_company && client.known_companies().is_some_and(|known| companies::stays_on(&webview, &known)) {
                return;
            }
            let generation = client.companies_generation.load(Ordering::SeqCst);
            let known = companies::read(&webview);
            let changed = {
                let mut stored = client.companies.lock().unwrap();
                let current = client.companies_generation.load(Ordering::SeqCst) == generation && stored.as_ref() != Some(&known);
                if current {
                    *stored = Some(known);
                }
                current
            };
            if changed {
                client.send_state();
            }
        });
    }

    /// The companies of the connection in front, once they were read from its view.
    pub fn known_companies(&self) -> Option<companies::Known> {
        let view = self.main_label.lock().unwrap().clone()?;
        self.companies.lock().unwrap().clone().filter(|known| known.view == view)
    }

    /// Imports a template as a new company and switches to it once Paperclip has made it.
    pub fn import_template(&self, source: &companies::TemplateSource, name: Option<&str>, secrets: &HashMap<String, String>, adapters: &HashMap<String, companies::AdapterOverride>) -> Result<(), String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        let id = companies::import(&webview, source, name, secrets, adapters)?;
        let known = companies::read(&webview);
        let company = known.companies.iter().flatten().find(|company| company.id == id).cloned();
        *self.companies.lock().unwrap() = Some(known);
        if let Some(company) = company {
            companies::reopen(&webview, &company, "dashboard");
            self.mark_current_company(company.issue_prefix);
        }
        Ok(())
    }

    /// Imports agents or skills of a package into a company that exists and shows them there.
    pub fn add_to_company(&self, source: &companies::TemplateSource, addition: &companies::Addition, secrets: &HashMap<String, String>, adapters: &HashMap<String, companies::AdapterOverride>) -> Result<(), String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        companies::add(&webview, source, addition, secrets, adapters)?;
        if let Some(company) = self.known_companies().and_then(|known| known.companies?.into_iter().find(|company| company.id == addition.company())) {
            companies::reopen(&webview, &company, if addition.skills_only() { "skills" } else { "agents" });
        }
        Ok(())
    }

    /// The company in front with its agents; `None` while Paperclip shows none.
    pub fn company_in_front(&self) -> Result<Option<companies::Team>, String> {
        let Some(webview) = self.paperclip_webview() else { return Ok(None) };
        let Some(company) = self.known_companies().and_then(|known| known.current_company().cloned()) else { return Ok(None) };
        companies::team(&webview, &company).map(Some)
    }

    /// The agents of the company in front for the team overview; `None` while Paperclip shows no company.
    pub fn team_overview(&self) -> Result<Option<companies::Roster>, String> {
        let Some(webview) = self.paperclip_webview() else { return Ok(None) };
        let Some(company) = self.known_companies().and_then(|known| known.current_company().cloned()) else { return Ok(None) };
        companies::roster(&webview, &company).map(Some)
    }

    pub fn agent_instruction_file(&self, agent: &str, path: &str) -> Result<String, String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        companies::instruction_file(&webview, agent, path)
    }

    pub fn set_agent_model(&self, agent: &str, model: &str) -> Result<(), String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        companies::set_agent_model(&webview, agent, model)
    }

    pub fn set_agent_instruction_file(&self, agent: &str, path: &str, content: &str) -> Result<(), String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        companies::set_agent_instruction_file(&webview, agent, path, content)
    }

    pub fn set_agent_capabilities(&self, agent: &str, capabilities: &str) -> Result<(), String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        companies::set_agent_capabilities(&webview, agent, capabilities)
    }

    pub fn set_agent_skill(&self, agent: &str, skill: &str, on: bool) -> Result<Vec<String>, String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        companies::set_agent_skill(&webview, agent, skill, on)
    }

    /// What a template brings, read by the Paperclip in front.
    pub fn preview_template(&self, source: &companies::TemplateSource) -> Result<companies::Preview, String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        companies::preview(&webview, source)
    }

    /// The adapters and models the Paperclip in front offers for a new company's agents.
    pub fn adapter_options(&self) -> Result<Vec<companies::AdapterOption>, String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        // Paperclip lists models per company; on a server without one yet, the list has adapters only.
        let known = self.known_companies().or_else(|| Some(companies::read(&webview)));
        let company = known.as_ref().and_then(|known| known.current_company().or_else(|| known.companies.as_ref()?.first()));
        companies::adapters(&webview, company)
    }

    /// The files of a template, read by the Paperclip in front, for the wizard to take agents and skills from.
    pub fn template_files(&self, source: &companies::TemplateSource) -> Result<serde_json::Map<String, serde_json::Value>, String> {
        let webview = self.paperclip_webview().ok_or_else(|| i18n::t("Keine Paperclip-Verbindung ist offen.").to_owned())?;
        companies::files(&webview, source)
    }

    /// Switches Paperclip to one of the companies the menu lists.
    pub fn switch_company(&self, id: &str) {
        let Some(company) = self.known_companies().and_then(|known| known.companies?.into_iter().find(|company| company.id == id)) else { return };
        if !self.reopen_current_connection_window() {
            return;
        }
        if let Some(webview) = self.paperclip_webview()
            && companies::switch(&webview, &company)
        {
            self.mark_current_company(company.issue_prefix);
        }
    }

    fn mark_current_company(&self, prefix: String) {
        self.companies_generation.fetch_add(1, Ordering::SeqCst);
        if let Some(known) = self.companies.lock().unwrap().as_mut() {
            known.current = Some(prefix);
        }
        self.send_state();
    }

    fn boot_status(&self, step: BootStep, detail: &str, progress: u8) {
        self.launcher.lock().unwrap().boot_status = Some(BootStatus { step, detail: detail.to_owned(), progress });
        self.send_state();
    }

    fn fail(&self, title: &str, detail: String) {
        tracing::error!("{title}: {detail}");
        self.launcher.lock().unwrap().connection_error = Some(ConnectionError { title: title.to_owned(), detail });
        self.navigate(LauncherView::Error, None, None);
        self.send_state();
    }

    fn next_boot(&self) -> u64 {
        self.boot_sequence.fetch_add(1, Ordering::SeqCst) + 1
    }

    fn superseded(&self, boot_id: u64) -> bool {
        self.boot_sequence.load(Ordering::SeqCst) != boot_id
    }

    pub fn paperclip_webview(&self) -> Option<Webview> {
        let label = self.main_label.lock().unwrap().clone()?;
        self.handle.get_webview(&label)
    }

    /// The webview Paperclip itself runs in: locked to the connection's origin, with its own browser profile and no access to the app's commands.
    fn create_main_window(&self, connection: &CurrentConnection) -> tauri::Result<(Webview, mpsc::Receiver<()>)> {
        self.open_launcher_window()?;
        let window = self.window().ok_or(tauri::Error::WindowNotFound)?;
        let label = format!("paperclip-{}", self.window_counter.fetch_add(1, Ordering::SeqCst) + 1);
        let start_url = tauri::Url::parse(&connection.start_url).map_err(|e| tauri::Error::Anyhow(e.into()))?;
        let (loaded, load_finished) = mpsc::channel();
        let (navigation_origin, popup_origin) = (connection.allowed_origin.clone(), connection.allowed_origin.clone());

        let builder = WebviewBuilder::new(&label, WebviewUrl::External(start_url))
            .background_color(tauri::window::Color(10, 10, 10, 255))
            .data_directory(self.paths.webview_data.join(&connection.partition))
            .zoom_hotkeys_enabled(true)
            // Before Paperclip reads it, so the colour scheme from the gear holds for Paperclip as well.
            .initialization_script(format!("try {{ localStorage.removeItem('{PAPERCLIP_THEME_KEY}') }} catch {{}}"))
            .initialization_script(OPEN_SELECTED_COMPANY)
            .on_navigation(move |target| {
                if is_navigation_allowed(target.as_str(), &navigation_origin) {
                    return true;
                }
                open_externally(target.as_str(), &navigation_origin);
                false
            })
            .on_new_window(move |target, _features| {
                open_externally(target.as_str(), &popup_origin);
                NewWindowResponse::Deny
            })
            .on_download(save_download)
            .on_page_load(move |webview, payload| {
                if payload.event() == PageLoadEvent::Finished {
                    let _ = loaded.send(());
                    webview.state::<Arc<Client>>().follow_route(webview.label());
                }
            });
        let builder = match self.browser_args(&connection.partition) {
            Some(args) => builder.additional_browser_args(&args),
            None => builder,
        };
        let size = window.inner_size()?.to_logical::<f64>(window.scale_factor()?);
        let webview = window.add_child(builder, LogicalPosition::new(0.0, 0.0), LogicalSize::new(size.width.max(1.0), size.height.max(1.0)))?;
        let handle = self.handle.clone();
        companies::watch_routes(&webview, move || handle.state::<Arc<Client>>().follow_route(&label));
        shortcuts::watch(&webview, self.handle.clone());
        webview.hide()?;
        Ok((webview, load_finished))
    }

    /// Creates the webview hidden and waits until the page has loaded.
    fn open_main_window(&self, connection: &CurrentConnection) -> Result<Webview, String> {
        let (webview, load_finished) = self.create_main_window(connection).map_err(|e| e.to_string())?;
        if load_finished.recv_timeout(PAGE_LOAD_TIMEOUT).is_err() {
            let _ = webview.close();
            return Err(i18n::f("{} hat nicht innerhalb von {} Sekunden geladen.", &[&connection.start_url, &PAGE_LOAD_TIMEOUT.as_secs()]));
        }
        Ok(webview)
    }

    /// Paperclip needs more room than the connection pages; the window grows once, to what its monitor allows, around the place the user left it at.
    fn fit_window_to_paperclip(&self) {
        let Some(window) = self.window() else { return };
        let Some(monitor) = window.current_monitor().ok().flatten() else { return };
        let available = monitor.size().to_logical::<f64>(monitor.scale_factor());
        let wanted = ((available.width - 80.0).clamp(900.0, 1440.0), (available.height - 120.0).clamp(600.0, 900.0));
        let Ok(current) = window.inner_size().map(|size| size.to_logical::<f64>(window.scale_factor().unwrap_or(1.0))) else { return };
        if current.width >= wanted.0 - 100.0 && current.height >= wanted.1 - 100.0 {
            return;
        }
        let (Ok(position), Ok(before)) = (window.outer_position(), window.outer_size()) else { return };
        let _ = window.set_size(LogicalSize::new(wanted.0, wanted.1));
        let Ok(after) = window.outer_size() else { return };
        let area = monitor.work_area();
        let grown = |position: i32, before: u32, after: u32, start: i32, length: u32| (position - (after as i32 - before as i32) / 2).min(start + length as i32 - after as i32).max(start);
        let (x, y) = (grown(position.x, before.width, after.width, area.position.x, area.size.width), grown(position.y, before.height, after.height, area.position.y, area.size.height));
        let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
    }

    /// Shows the connection's webview again, e.g. after the user went to the log.
    pub fn reopen_current_connection_window(&self) -> bool {
        if self.paperclip_webview().is_some() {
            self.show_paperclip();
            return true;
        }
        let Some(connection) = self.current.lock().unwrap().clone() else {
            return false;
        };
        match self.open_main_window(&connection) {
            Ok(webview) => {
                self.put_in_front(connection, &webview);
                self.show_paperclip();
                true
            }
            Err(e) => {
                tracing::warn!("reopening the Paperclip view: {e}");
                false
            }
        }
    }

    pub fn return_to_current_session(&self) -> bool {
        let opened = self.reopen_current_connection_window();
        if opened {
            self.show_paperclip();
        }
        opened
    }

    /// A second start of the app lands here; the user started it to see it, so it comes forward.
    pub fn focus_existing(&self) {
        if self.paperclip_webview().is_some() {
            self.reopen_current_connection_window();
        } else if self.window().is_none() {
            self.show_launcher(LauncherView::Welcome, None, None);
        }
        if let Some(window) = self.window() {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }

    fn track_server(&self, pid: Option<u32>) {
        *self.server_pid.lock().unwrap() = pid;
        server::write_pid_file(&self.paths.user_data, pid);
    }

    fn kill_server(&self) {
        self.stop_monitor();
        let pid = self.server_pid.lock().unwrap().take();
        if let Some(pid) = pid {
            server::kill_process_tree(pid);
            // Ending the tree can leave one PostgreSQL worker behind, and the next start would fail on it.
            if let Ok(layout) = self.layout() {
                server::kill_stale_postgres(&layout);
            }
        }
        server::write_pid_file(&self.paths.user_data, None);
    }

    /// Stops a server whose boot failed or was overtaken.
    fn abandon_attempt(&self, attempted: Option<u32>) {
        let tracked = *self.server_pid.lock().unwrap();
        let Some(pid) = attempted.filter(|_| server::is_same_process(tracked, attempted)) else {
            return;
        };
        // Untracked first, so the exit that follows is not taken for a crash.
        self.track_server(None);
        server::kill_process_tree(pid);
    }

    fn stop_monitor(&self) {
        self.monitor_generation.fetch_add(1, Ordering::SeqCst);
    }

    /// Asks the local server for its health every 30 seconds and offers a restart when it stops answering.
    fn start_monitor(self: &Arc<Self>, probe_origin: String, allowed_origin: String) {
        let generation = self.monitor_generation.fetch_add(1, Ordering::SeqCst) + 1;
        let client = Arc::clone(self);
        std::thread::spawn(move || {
            let current = |client: &Client| client.monitor_generation.load(Ordering::SeqCst) == generation && !client.quitting.load(Ordering::SeqCst);
            let mut misses = 0;
            while current(&client) {
                let watched = client.is_open(|c| c.mode == ConnectionMode::LocalEmbedded && c.allowed_origin == allowed_origin);
                match if watched { server::probe_local_server_health(&probe_origin, &UreqFetch::default()) } else { Ok(()) } {
                    Ok(()) => misses = 0,
                    Err(detail) => {
                        misses += 1;
                        // The dialog only offers a restart or the end of the app; a busy machine can keep a healthy server from answering for a moment.
                        if misses >= HEALTH_MISSES {
                            if current(&client) {
                                client.prompt_to_recover(i18n::t("Der eingebettete Paperclip-Server antwortet nicht mehr."), &detail);
                            }
                            return;
                        }
                        tracing::info!(misses, %detail, "the local server missed a health check");
                    }
                }
                let next_check = Instant::now() + if misses > 0 { HEALTH_RETRY_INTERVAL } else { HEALTH_POLL_INTERVAL };
                while Instant::now() < next_check && current(&client) {
                    std::thread::sleep(Duration::from_millis(250));
                }
            }
        });
    }

    fn prompt_to_recover(self: &Arc<Self>, message: &str, detail: &str) {
        if self.quitting.load(Ordering::SeqCst) || !self.local_connected() {
            return;
        }
        {
            let mut recovery = self.recovery.lock().unwrap();
            if recovery.is_some() {
                return;
            }
            *recovery = Some(Recovery { message: message.to_owned(), detail: detail.to_owned() });
        }
        self.stop_monitor();
        tracing::warn!("{message} {detail}");
        self.send_state();
        // From the tray the window comes back, but it takes no focus away from what the user is doing.
        if let Some(window) = self.window() {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.request_user_attention(Some(tauri::UserAttentionType::Critical));
        }
    }

    /// The user's answer to the shell's question after the local server stopped working.
    pub fn answer_recovery(self: &Arc<Self>, restart: bool) {
        if self.recovery.lock().unwrap().take().is_none() {
            return;
        }
        tracing::info!(restart, "recovery answered");
        self.send_state();
        if restart {
            self.boot_local(true);
        } else {
            self.handle.exit(0);
        }
    }

    /// Starts the bundled server and opens Paperclip on it; a local connection that is open already only comes to the front.
    pub fn boot_local(self: &Arc<Self>, force_restart: bool) {
        let boot_id = self.next_boot();
        self.stop_monitor();
        let is_local = |connection: &CurrentConnection| connection.mode == ConnectionMode::LocalEmbedded;
        let in_front = !force_restart && self.bring_to_front(is_local);
        let current = self.current.lock().unwrap().clone();

        if in_front
            && let Some(connection) = &current
            && self.paperclip_webview().is_some()
        {
            self.store.lock().unwrap().record_local_connection(&now_iso());
            self.send_state();
            self.reopen_current_connection_window();
            self.show_paperclip();
            self.start_monitor(connection.start_url.replace("localhost", "127.0.0.1"), connection.allowed_origin.clone());
            return;
        }

        // A second server would take over the first one's PostgreSQL, and that dies with the first one. start_local ends what it leaves behind.
        let running = *self.server_pid.lock().unwrap();
        if let Some(pid) = running {
            self.close_open(is_local);
            // Untracked first, so the exit that follows is not taken for a crash.
            self.track_server(None);
            server::kill_process_tree(pid);
        }
        self.show_launcher(LauncherView::LocalBoot, None, None);
        let mut attempted = None;
        if let Err(error) = self.start_local(boot_id, &mut attempted) {
            self.abandon_attempt(attempted);
            if !self.superseded(boot_id) {
                self.fail(i18n::t("Lokales Paperclip konnte nicht gestartet werden"), error);
            }
        }
    }

    /// Gives up the connection that is being made; the boot notices at its next step and cleans up after itself.
    pub fn cancel_boot(&self) {
        self.next_boot();
        self.navigate(LauncherView::Welcome, None, None);
        self.send_state();
    }

    fn start_local(self: &Arc<Self>, boot_id: u64, attempted: &mut Option<u32>) -> Result<(), String> {
        self.boot_status(BootStep::Init, i18n::t("Umgebung wird vorbereitet …"), 5);
        let layout = match self.layout() {
            Ok(layout) => layout,
            Err(_) => {
                self.install_server(boot_id)?;
                self.layout()?
            }
        };
        server::kill_stale_postgres(&layout);
        server::remove_stale_postgres_lock(&instance::instance_dir(&self.paths.paperclip_home));
        let port = server::find_free_port(server::PREFERRED_PORT)?;
        if self.superseded(boot_id) {
            return Ok(());
        }

        self.boot_status(BootStep::Database, i18n::t("Eingebettetes PostgreSQL wird gestartet …"), 15);
        let log_path = self.paths.server_log();
        let log = match server::open_server_log(&log_path) {
            Ok(mut file) => {
                let _ = writeln!(file, "\n--- Server start {} (port={port}) ---", now_iso());
                Some(file)
            }
            Err(e) => {
                tracing::warn!("opening {}: {e}", log_path.display());
                None
            }
        };
        let log = Arc::new(Mutex::new(log));
        let progress = Arc::new(BootProgress::default());
        progress.shown.store(15, Ordering::SeqCst);
        let pid_cell = Arc::new(Mutex::new(None::<u32>));

        let on_line = {
            let (client, progress, log) = (Arc::clone(self), Arc::clone(&progress), Arc::clone(&log));
            Arc::new(move |line: &str| {
                {
                    let mut output = progress.output.lock().unwrap();
                    output.push_back(line.to_owned());
                    while output.len() > SERVER_OUTPUT_LINES {
                        output.pop_front();
                    }
                }
                if let Some(file) = log.lock().unwrap().as_mut() {
                    let _ = writeln!(file, "{line}");
                }
                if let Some(error) = crate::alerts::server_error(line) {
                    crate::alerts::raise(&error, true);
                }
                if (line.contains("PostgreSQL ready") || line.contains("migration")) && !progress.database_ready.swap(true, Ordering::SeqCst) {
                    client.advance(boot_id, &progress, BootStep::Database, i18n::t("Migrationen laufen …"), 35);
                }
                if (line.contains("Server listening on") || line.contains("Server listener bound on")) && !progress.listening.swap(true, Ordering::SeqCst) {
                    client.advance(boot_id, &progress, BootStep::Server, i18n::t("Server startet …"), 55);
                }
            })
        };
        let on_exit = {
            let (client, progress, pid_cell, log_path) = (Arc::clone(self), Arc::clone(&progress), Arc::clone(&pid_cell), log_path.clone());
            move |code: Option<i32>| {
                log.lock().unwrap().take();
                *progress.exit.lock().unwrap() = Some(code);
                let pid = *pid_cell.lock().unwrap();
                if !server::is_same_process(*client.server_pid.lock().unwrap(), pid) {
                    return;
                }
                client.track_server(None);
                client.stop_monitor();
                let tail = progress.tail(30);
                // While it starts, the failed start reports it; afterwards the user should hear of it even with the window in the background.
                if client.local_connected() {
                    tracing::error!("{} (code={code:?})\n{tail}", i18n::t("Der eingebettete Paperclip-Server wurde unerwartet beendet."));
                } else {
                    tracing::warn!("server exited unexpectedly (code={code:?})\n{tail}");
                }
                client.prompt_to_recover(
                    i18n::t("Der eingebettete Paperclip-Server wurde unerwartet beendet."),
                    &format!("{}\n\n{tail}", i18n::f("Exit-Code: {}\n\nProtokoll: {}", &[&exit_code(code), &log_path.display()])),
                );
            }
        };

        let pid = server::start_server(&layout, port, &self.paths.paperclip_home, on_line, on_exit).map_err(|e| i18n::f("Node.js ({}) ließ sich nicht starten: {}", &[&layout.node.display(), &e]))?;
        *pid_cell.lock().unwrap() = Some(pid);
        *attempted = Some(pid);
        self.track_server(Some(pid));
        tracing::info!(pid, port, home = %self.paths.paperclip_home.display(), "local server started");

        self.advance(boot_id, &progress, BootStep::Server, i18n::t("Warte auf den Server …"), 45);
        let started = Instant::now();
        server::wait_for_port(port, server::STARTUP_TIMEOUT, || {
            if self.superseded(boot_id) {
                return Some(i18n::t("Abgebrochen.").into());
            }
            if let Some(code) = *progress.exit.lock().unwrap() {
                return Some(format!("{}\n\n{}", i18n::f("Der Server wurde beim Start beendet (Exit-Code {}).", &[&exit_code(code)]), progress.tail(30)));
            }
            if started.elapsed() > Duration::from_secs(2) {
                if !progress.database_ready.load(Ordering::SeqCst) {
                    self.advance(boot_id, &progress, BootStep::Database, i18n::t("Eingebettetes PostgreSQL wird gestartet …"), 20);
                } else if !progress.listening.load(Ordering::SeqCst) {
                    self.advance(boot_id, &progress, BootStep::Server, i18n::t("Warte auf den Server …"), 50);
                }
            }
            None
        })?;
        if self.superseded(boot_id) {
            self.abandon_attempt(*attempted);
            return Ok(());
        }

        // The port opens before the server has finished its startup recovery; until then its health is "starting".
        let probe_origin = format!("http://127.0.0.1:{port}");
        while let Err(detail) = server::probe_local_server_health(&probe_origin, &UreqFetch::default()) {
            if let Some(code) = *progress.exit.lock().unwrap() {
                return Err(format!("{}\n\n{}", i18n::f("Der Server wurde beim Start beendet (Exit-Code {}).", &[&exit_code(code)]), progress.tail(30)));
            }
            if started.elapsed() > server::STARTUP_TIMEOUT {
                return Err(i18n::f("Der Server ist gestartet, wird aber nicht bereit: {}", &[&detail]));
            }
            if self.superseded(boot_id) {
                break;
            }
            std::thread::sleep(Duration::from_millis(500));
        }
        if self.superseded(boot_id) {
            self.abandon_attempt(*attempted);
            return Ok(());
        }

        self.boot_status(BootStep::Server, i18n::t("Server ist bereit"), 70);
        instance::turn_streamlined_ui_off_once(&instance::instance_dir(&self.paths.paperclip_home), &probe_origin);
        self.boot_status(BootStep::Ready, i18n::t("Oberfläche wird geladen …"), 80);

        let start_url = format!("http://localhost:{port}");
        let connection = CurrentConnection {
            mode: ConnectionMode::LocalEmbedded,
            profile_id: Some(LOCAL_PROFILE_ID.into()),
            allowed_origin: start_url.clone(),
            start_url,
            partition: LOCAL_PARTITION.into(),
        };
        // A window still open on the local profile keeps these files locked, and then they are current anyway.
        if !self.local_connected() {
            reset_local_ui_cache(&self.paths.webview_data);
        }
        let window = self.open_main_window(&connection)?;
        if self.superseded(boot_id) {
            let _ = window.close();
            self.abandon_attempt(*attempted);
            return Ok(());
        }

        let allowed_origin = connection.allowed_origin.clone();
        self.put_in_front(connection, &window);
        self.store.lock().unwrap().record_local_connection(&now_iso());
        self.boot_status(BootStep::Ready, i18n::t("Bereit!"), 100);
        self.start_monitor(format!("http://127.0.0.1:{port}"), allowed_origin);
        self.show_paperclip();
        Ok(())
    }

    /// Boot progress only ever moves forward, whatever order the server's output arrives in.
    fn advance(&self, boot_id: u64, progress: &BootProgress, step: BootStep, detail: &str, value: u8) {
        if self.superseded(boot_id) || progress.shown.fetch_max(value, Ordering::SeqCst) >= value {
            return;
        }
        self.boot_status(step, detail, value);
    }

    /// Verifies the remote and opens Paperclip on it; the connections that are open stay open behind it.
    pub fn boot_remote(self: &Arc<Self>, options: RemoteConnect) {
        let boot_id = self.next_boot();

        let normalized = normalize_remote_url(&options.remote_url).and_then(|normalized| {
            if normalized.insecure_transport && !options.allow_insecure_http { Err(i18n::t(INSECURE_HTTP_NOT_CONFIRMED).into()) } else { Ok(normalized) }
        });
        let normalized = match normalized {
            Ok(normalized) => normalized,
            Err(detail) => {
                let _ = self.open_launcher_window();
                self.fail(i18n::t("Ungültige Remote-URL"), detail);
                return;
            }
        };

        self.show_launcher(LauncherView::Connecting, Some(i18n::t("Remote wird geprüft …")), Some(&normalized.normalized_url));
        let mut result = preflight_remote_connection(&normalized.normalized_url, self.local_server_version().as_deref(), &UreqFetch::default());
        if self.superseded(boot_id) {
            return;
        }
        let now = now_iso();

        if !result.ok {
            if let Some(profile_id) = &options.profile_id {
                let _ = self.store.lock().unwrap().record_remote_health(profile_id, &result, &now);
            }
            self.fail(remote_error_title(&result), result.detail.clone().unwrap_or_else(|| i18n::t("Der gewählte Remote ließ sich nicht prüfen.").into()));
            return;
        }

        let saved_profile_id = {
            let mut store = self.store.lock().unwrap();
            let saved = match &options.profile_id {
                Some(profile_id) => store.profile(profile_id).map(|profile| profile.id),
                None if options.save_profile => store
                    .save_remote_profile(
                        RemoteProfileInput { profile_id: None, name: options.display_name.clone(), remote_url: result.normalized_url.clone(), allow_insecure_http: result.insecure_transport },
                        &now,
                    )
                    .ok()
                    .map(|profile| profile.id),
                None => None,
            };
            if let Some(profile_id) = &saved {
                let _ = store.record_remote_health(profile_id, &result, &now);
            }
            saved
        };

        let connection = CurrentConnection {
            mode: ConnectionMode::RemoteExisting,
            partition: remote_partition(saved_profile_id.as_deref().or(options.profile_id.as_deref()), &result.origin),
            profile_id: saved_profile_id.clone(),
            start_url: result.normalized_url.clone(),
            allowed_origin: result.origin.clone(),
        };
        let label = match (result.bootstrap_status, result.session_state) {
            (Some(BootstrapStatus::BootstrapPending), _) => i18n::t("Remote-Einrichtung wird geöffnet …"),
            (_, SessionState::SignedOut) => i18n::t("Remote-Anmeldung wird geöffnet …"),
            _ => i18n::t("Geprüfter Remote wird geöffnet …"),
        };
        self.navigate(LauncherView::Connecting, Some(label), Some(&result.normalized_url));
        self.send_state();

        let window = match self.open_main_window(&connection) {
            Ok(window) => window,
            Err(e) => {
                self.fail(i18n::t("Remote-Paperclip konnte nicht geöffnet werden"), e);
                return;
            }
        };
        if self.superseded(boot_id) {
            let _ = window.close();
            return;
        }

        self.put_in_front(connection, &window);
        self.show_paperclip();
        // The check ran without the window's cookies; a session kept from last time only shows with them.
        if result.session_state == SessionState::SignedOut && window_session(&window, &result.origin) == Some(SessionState::SignedIn) {
            result.session_state = SessionState::SignedIn;
        }
        if let Some(profile_id) = &saved_profile_id {
            let _ = self.store.lock().unwrap().record_remote_connection(profile_id, &result, &now_iso());
        }
        self.send_state();
    }

    /// Opens a saved connection, or shows it if it is open already.
    pub fn boot_saved_profile(self: &Arc<Self>, profile_id: &str) {
        if profile_id == LOCAL_PROFILE_ID {
            return self.boot_local(false);
        }
        if self.bring_to_front(|connection| connection.profile_id.as_deref() == Some(profile_id)) {
            return self.show_paperclip();
        }
        let profile = self.store.lock().unwrap().profile(profile_id);
        let Some((profile, remote_url)) = profile.and_then(|profile| profile.remote_url.clone().map(|url| (profile, url))) else {
            let _ = self.open_launcher_window();
            return self.fail(i18n::t("Verbindung nicht gefunden"), i18n::f("Unbekanntes gespeichertes Profil: {}", &[&profile_id]));
        };
        self.boot_remote(RemoteConnect {
            profile_id: Some(profile.id),
            remote_url,
            display_name: Some(profile.name),
            save_profile: false,
            allow_insecure_http: profile.allow_insecure_http == Some(true),
        });
    }

    /// Removes a saved connection together with the browser profile that held its session.
    pub fn delete_profile(&self, profile_id: &str) {
        let partition = remote_partition(Some(profile_id), "");
        let front = self.current.lock().unwrap().as_mut().filter(|connection| connection.partition == partition).map(|connection| connection.profile_id = None).is_some();
        let label = if front { self.main_label.lock().unwrap().clone() } else { None };
        let parked = self.parked.lock().unwrap().iter_mut().find(|parked| parked.connection.partition == partition).map(|parked| {
            parked.connection.profile_id = None;
            parked.label.clone()
        });
        // An open connection keeps its browser profile locked; its data goes, the folder stays until the view closes.
        match label.or(parked) {
            Some(label) => {
                if let Some(webview) = self.handle.get_webview(&label) {
                    let _ = webview.clear_all_browsing_data();
                }
            }
            None => {
                let _ = std::fs::remove_dir_all(self.paths.webview_data.join(&partition));
            }
        }
        self.store.lock().unwrap().delete_remote_profile(profile_id);
        self.send_state();
    }

    /// What the app does first: connect as remembered, or ask.
    pub fn start(self: &Arc<Self>) {
        server::kill_orphaned_server(&self.paths.user_data);
        let (mut order, last_used) = {
            let store = self.store.lock().unwrap();
            (store.startup_profile_ids(), store.state().active_profile_id.clone())
        };
        // The one used last ends up in front, so it is opened last.
        if let Some(front) = order.iter().position(|id| Some(id) == last_used.as_ref()) {
            let front = order.remove(front);
            order.push(front);
        }
        let welcome = self.settings.lock().unwrap().show_welcome;
        let Some(first) = order.first().filter(|_| !welcome) else {
            return self.show_launcher(LauncherView::Welcome, None, None);
        };
        let remote_url = self.store.lock().unwrap().profile(first).and_then(|profile| profile.remote_url);
        match remote_url {
            Some(url) => self.show_launcher(LauncherView::Connecting, Some(i18n::t("Geprüfter Remote wird geöffnet …")), Some(&url)),
            None => self.show_launcher(LauncherView::LocalBoot, None, None),
        }
        let client = Arc::clone(self);
        std::thread::spawn(move || {
            for profile_id in &order {
                let before = client.boot_sequence.load(Ordering::SeqCst);
                client.boot_saved_profile(profile_id);
                // Cancelling one of them gives up the rest as well.
                if client.boot_sequence.load(Ordering::SeqCst) > before + 1 {
                    break;
                }
            }
        });
    }

    /// Whether a connection to the server of this machine is open.
    pub fn local_connected(&self) -> bool {
        self.is_open(|connection| connection.mode == ConnectionMode::LocalEmbedded)
    }

    /// Ends the local server and closes its view, so its files can be replaced; a connection to a remote stays.
    pub fn stop_local(&self) {
        self.next_boot();
        self.stop_monitor();
        self.close_open(|connection| connection.mode == ConnectionMode::LocalEmbedded);
        self.kill_server();
        self.send_state();
    }

    /// Whether the server in use is the downloaded package, which the app can fetch again.
    pub fn can_reinstall_server(&self) -> bool {
        self.can_download_server() && self.layout().map_or(true, |layout| layout.cwd == server_package::installed_dir(&self.paths.server_packages(), &self.server_version()))
    }

    /// Downloads the server package again and starts it.
    pub fn reinstall_server(self: &Arc<Self>) {
        self.stop_local();
        let package = server_package::installed_dir(&self.paths.server_packages(), &self.server_version());
        if package.exists()
            && let Err(e) = std::fs::remove_dir_all(&package)
        {
            return self.fail(i18n::t("Lokales Paperclip konnte nicht gestartet werden"), format!("{}: {e}", package.display()));
        }
        self.boot_local(true);
    }

    /// The local server must not outlive the app.
    pub fn shutdown(&self) {
        tracing::info!("exiting");
        self.quitting.store(true, Ordering::SeqCst);
        self.stop_monitor();
        self.server_pid.lock().unwrap().take();
        server::end_server_job();
        server::write_pid_file(&self.paths.user_data, None);
        if self.settings.lock().unwrap().clear_logs_on_exit {
            crate::logs::clear_all(&self.paths);
        }
    }

    pub fn change_zoom(&self, change: Option<f64>) {
        let zoom = *self.zoom.lock().unwrap();
        self.set_zoom(change.map_or(1.0, |delta| zoom + delta));
    }

    /// Scales Paperclip's own view; 1.0 is its original size.
    pub fn set_zoom(&self, factor: f64) {
        let Some(webview) = self.paperclip_webview() else { return };
        let factor = factor.clamp(0.3, 3.0);
        *self.zoom.lock().unwrap() = factor;
        let _ = webview.set_zoom(factor);
        self.send_state();
    }

    pub fn zoom_percent(&self) -> u32 {
        (*self.zoom.lock().unwrap() * 100.0).round() as u32
    }

    /// Brings Paperclip to the front on one of its pages, `path` taken relative to the company selected there.
    pub fn open_company_page(&self, path: &str) {
        self.eval_in_front(&format!("({OPEN_COMPANY_PAGE})({})", serde_json::Value::from(path)));
    }

    /// Brings Paperclip to the front on `path`, a path of its own that already names the company, as its inbox gives it.
    pub fn open_paperclip_path(&self, path: &str) -> Result<(), String> {
        // Only a path on Paperclip's own origin: `//host` would be another site, and a scheme is no path.
        if !path.starts_with('/') || path.starts_with("//") || path.contains('\\') {
            return Err(i18n::t("Diese Seite gibt es in Paperclip nicht.").to_owned());
        }
        self.eval_in_front(&format!("history.pushState(null, '', {}); dispatchEvent(new PopStateEvent('popstate'))", serde_json::Value::from(path)));
        Ok(())
    }

    /// What waits for the user in the company in front, read through Paperclip's page like its own inbox.
    pub fn attention(&self) -> Result<Option<companies::Attention>, String> {
        let Some(webview) = self.paperclip_webview() else { return Ok(None) };
        let Some(company) = self.known_companies().and_then(|known| known.current_company().cloned()) else { return Ok(None) };
        companies::attention(&webview, &company).map(Some)
    }

    /// Brings Paperclip to the front with its command palette open, and picks `action` there if it is given and found.
    pub fn open_command_palette(&self, action: Option<&str>) {
        self.eval_in_front(&format!("({COMMAND_PALETTE})({})", serde_json::Value::from(action)));
    }

    fn eval_in_front(&self, script: &str) {
        if !self.reopen_current_connection_window() {
            return;
        }
        let script = format!("({})().then(() => {{ {script} }})", companies::CLOSE_DIALOGS);
        if let Some(Err(e)) = self.paperclip_webview().map(|webview| webview.eval(&script)) {
            tracing::warn!("running a menu action in Paperclip: {e}");
        }
    }
}

/// A download from Paperclip goes to a folder of its own first, and is then saved where the user says: a dialog must not block the
/// webview while the download starts.
fn save_download(webview: Webview, event: DownloadEvent<'_>) -> bool {
    match event {
        DownloadEvent::Requested { destination, .. } => {
            let name = destination.file_name().map_or_else(|| "download".into(), ToOwned::to_owned);
            let folder = std::env::temp_dir().join("PaperclipStudio").join(uuid::Uuid::new_v4().to_string());
            *destination = folder.join(name);
            std::fs::create_dir_all(&folder).is_ok()
        }
        DownloadEvent::Finished { path: Some(path), success: true, .. } => {
            std::thread::spawn(move || keep_download(&webview, &path));
            true
        }
        _ => true,
    }
}

fn keep_download(webview: &Webview, download: &std::path::Path) {
    let name = download.file_name().unwrap_or_default().to_string_lossy();
    let target = webview.dialog().file().set_file_name(name).set_parent(&webview.window()).blocking_save_file().and_then(|target| target.into_path().ok());
    if let Some(target) = target
        && let Err(e) = std::fs::copy(download, &target)
    {
        tracing::warn!("saving the download {} to {}: {e}", download.display(), target.display());
        return;
    }
    if let Some(folder) = download.parent() {
        let _ = std::fs::remove_dir_all(folder);
    }
}

fn window_session(window: &Webview, origin: &str) -> Option<SessionState> {
    let cookies = window.cookies_for_url(tauri::Url::parse(origin).ok()?).ok()?;
    let cookie = cookies.iter().map(|cookie| format!("{}={}", cookie.name(), cookie.value())).collect::<Vec<_>>().join("; ");
    probe_session(origin, &UreqFetch { cookie: Some(cookie) }).ok()
}

/// The local UI changes with every server version; a service worker or cache of the old one must not serve it.
fn reset_local_ui_cache(webview_data: &std::path::Path) {
    let profile = webview_data.join(LOCAL_PARTITION).join("EBWebView").join("Default");
    for stale in ["Cache", "Code Cache", "Service Worker"] {
        let _ = std::fs::remove_dir_all(profile.join(stale));
    }
}

fn exit_code(code: Option<i32>) -> String {
    code.map_or_else(|| i18n::t("unbekannt").into(), |code| code.to_string())
}

fn open_externally(target: &str, allowed_origin: &str) {
    if should_open_externally(target, allowed_origin)
        && let Err(e) = tauri_plugin_opener::open_url(target, None::<&str>)
    {
        tracing::warn!("opening {target} in the browser: {e}");
    }
}

fn connection_name(connection: &CurrentConnection, store: &ConnectionStore) -> String {
    if connection.mode == ConnectionMode::LocalEmbedded {
        return i18n::t("Lokal").into();
    }
    let profile = connection.profile_id.as_deref().and_then(|id| store.profile(id));
    let host = || tauri::Url::parse(&connection.start_url).ok().and_then(|url| url.host_str().map(str::to_owned));
    profile.map(|profile| profile.name).or_else(host).unwrap_or_else(|| connection.start_url.clone())
}

fn remote_error_title(result: &RemotePreflightResult) -> &'static str {
    match result.reason {
        Some(FailureReason::UnsupportedLocalTrusted) => i18n::t("Remote nicht geeignet"),
        Some(FailureReason::NotPaperclip) => i18n::t("Kein Paperclip-Endpunkt"),
        Some(FailureReason::TlsError) => i18n::t("TLS-Prüfung fehlgeschlagen"),
        Some(FailureReason::AuthNotReady) => i18n::t("Anmeldung des Remotes nicht bereit"),
        _ => i18n::t("Remote ließ sich nicht prüfen"),
    }
}

/// Whether the window in front belongs to this app, e.g. its main window or one of its dialogs.
fn app_in_front() -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};
    let mut owner = 0;
    unsafe { GetWindowThreadProcessId(GetForegroundWindow(), &mut owner) };
    owner == std::process::id()
}

/// The window of the webview on top, which right after the shell was added is the shell's.
fn webview_hwnd(window: &Window) -> isize {
    use windows_sys::Win32::UI::WindowsAndMessaging::FindWindowExW;
    window.hwnd().map_or(0, |parent| unsafe { FindWindowExW(parent.0 as _, std::ptr::null_mut(), windows_sys::w!("WRY_WEBVIEW"), std::ptr::null()) as isize })
}

/// The shell webview; see-through, so that only its menu covers Paperclip while one is open. A dev build loads its pages from Vite,
/// which may still be starting (or answer 500 while it bundles); the webview shows a loading page until Vite answers.
fn add_shell(window: &Window, url: WebviewUrl, profile: std::path::PathBuf, browser_args: Option<String>) -> tauri::Result<()> {
    let size = window.inner_size()?.to_logical::<f64>(window.scale_factor()?);
    let (position, size) = (LogicalPosition::new(0.0, 0.0), LogicalSize::new(size.width, size.height));
    let builder = |url| {
        let builder = WebviewBuilder::new(LAUNCHER_LABEL, url).transparent(true).data_directory(profile);
        match browser_args {
            Some(args) => builder.additional_browser_args(&args),
            None => builder,
        }
    };
    #[cfg(dev)]
    if let Some(dev_url) = window.app_handle().config().build.dev_url.clone() {
        let waiting = WebviewUrl::External(tauri::Url::parse(LOADING_PAGE).expect("loading page is a valid data URL"));
        let webview = window.add_child(builder(waiting), position, size)?;
        std::thread::spawn(move || {
            let deadline = Instant::now() + DEV_SERVER_WAIT;
            while Instant::now() < deadline && ureq::get(dev_url.as_str()).call().is_err() {
                std::thread::sleep(Duration::from_millis(300));
            }
            if let Err(e) = webview.navigate(dev_url) {
                eprintln!("opening the dev server page: {e}");
            }
        });
        return Ok(());
    }
    window.add_child(builder(url), position, size).map(|_| ())
}
