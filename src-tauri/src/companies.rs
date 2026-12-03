use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::mpsc;
use std::time::Duration;

use base64::Engine;
use base64::engine::general_purpose::STANDARD as BASE64;
use serde::{Deserialize, Serialize};
use tauri::webview::Webview;
use webview2_com::{CallDevToolsProtocolMethodCompletedHandler, HistoryChangedEventHandler};
use windows::core::{HSTRING, w};

use crate::i18n;

/// How long the page may take to answer; until then the menu keeps the list it had.
const ANSWER_TIMEOUT: Duration = Duration::from_secs(5);
/// A large template brings dozens of agents and hundreds of skills, which Paperclip fetches from GitHub itself.
const IMPORT_TIMEOUT: Duration = Duration::from_secs(600);
/// The catalog of ready-made companies Paperclip publishes; a template is one of its folders.
const TEMPLATES: &str = "https://github.com/paperclipai/companies/tree/main";
/// The companies the signed-in user may open, asked for the way Paperclip's own navigation asks.
const LIST: &str = "fetch('/api/companies?scope=accessible').then(r => r.ok ? r.text() : 'null')";
const SELECTED: &str = "localStorage.getItem('paperclip.selectedCompanyId')";
const AGENTS: &str = "id => fetch(`/api/companies/${id}/agents`).then(r => r.ok ? r.text() : 'null')";
/// Starts the import as a job and waits for it in the page: Paperclip accepts changes only with the page's session and origin.
const IMPORT: &str = "async body => { const failed = (answer, response) => JSON.stringify({ error: answer.error ?? answer.message ?? `HTTP ${response.status}` }); const started = await fetch('/api/companies/import?async=1', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const accepted = await started.json().catch(() => ({})); if (!started.ok) return failed(accepted, started); for (;;) { await new Promise(done => setTimeout(done, accepted.retryAfterMs ?? 1000)); const polled = await fetch(accepted.statusUrl); const state = await polled.json().catch(() => ({})); if (!polled.ok) return failed(state, polled); if (state.job.status === 'succeeded') return JSON.stringify({ result: state.job.importResult ?? { company: { id: state.job.result.companyId } } }); if (state.job.status === 'failed') return failed(state.job.error ?? {}, polled); } }";
/// One call of Paperclip's API with the page's session; the answer comes back as `{ answer }` or `{ error }`.
const REQUEST: &str = "async (method, path, body) => { const response = await fetch(path, body === null ? { method } : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const answer = await response.json().catch(() => null); return JSON.stringify(response.ok ? { answer } : { error: answer?.error ?? answer?.message ?? `HTTP ${response.status}` }); }";
/// Paperclip selects the company by the first segment of its routes and remembers the last path of each company.
/// Closes Paperclip's open dialogs the way Escape does, one layer at a time; a dialog left open would cover the page the
/// menu goes to. The wait lets each layer close before the next Escape, so it never reaches the page below.
pub const CLOSE_DIALOGS: &str = "async () => { for (let left = 5; left > 0 && document.querySelector('[role=dialog][data-state=open], [role=alertdialog][data-state=open]'); left--) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })); await new Promise(done => setTimeout(done, 80)); } }";
// Paperclip's onboarding wizard survives a route change and offers no way to close it, so only a fresh page leaves it.
const SWITCH: &str ="(id, prefix) => { let path = '/dashboard'; try { path = JSON.parse(localStorage.getItem('paperclip.companyPaths') ?? '{}')[id] ?? path; } catch {} const first = path.split('/').filter(Boolean)[0] ?? ''; const target = first.toLowerCase() === prefix.toLowerCase() ? path : `/${prefix}${path.startsWith('/') ? '' : '/'}${path}`; if (document.querySelector('[data-testid=onboarding-wizard]')) { setTimeout(() => location.assign(target)); return; } history.pushState(null, '', target); dispatchEvent(new PopStateEvent('popstate')); }";

#[derive(Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Company {
    pub id: String,
    pub name: String,
    pub issue_prefix: String,
    #[serde(default)]
    status: String,
}

/// What the host knows of the companies of one Paperclip view.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Known {
    pub view: String,
    /// `None` when the page could not be asked, e.g. before the user signed in.
    pub companies: Option<Vec<Company>>,
    /// The first segment of the page's path, which is the prefix of the company it shows.
    pub current: Option<String>,
    /// The agents of the current company; empty while they are unknown.
    pub agents: Vec<Agent>,
}

/// An agent of the current company, for the menu that leads to the pages of its own.
#[derive(Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Agent {
    pub name: String,
    pub url_key: String,
    #[serde(default)]
    status: String,
}

impl Known {
    pub fn current_company(&self) -> Option<&Company> {
        let prefix = self.current.as_deref()?;
        self.companies.as_ref()?.iter().find(|company| company.issue_prefix.eq_ignore_ascii_case(prefix))
    }
}

/// Reads the companies through the page, so its session stays in the webview. Must not run on the main thread, which answers.
pub fn read(webview: &Webview) -> Known {
    let companies = evaluate(webview, LIST, ANSWER_TIMEOUT).as_deref().and_then(parse);
    let prefix = |company: &Company| company.issue_prefix.clone();
    let in_path = first_segment(webview).filter(|segment| companies.iter().flatten().any(|company| company.issue_prefix.eq_ignore_ascii_case(segment)));
    // Right after a start the path names no company yet; Paperclip then shows the one it selected last.
    let current = in_path.or_else(|| evaluate(webview, SELECTED, ANSWER_TIMEOUT).and_then(|id| companies.iter().flatten().find(|company| company.id == id).map(prefix)));
    let mut known = Known { view: webview.label().to_owned(), companies, current, agents: vec![] };
    known.agents = known.current_company().and_then(|company| agents(webview, company)).unwrap_or_default();
    known
}

fn agents(webview: &Webview, company: &Company) -> Option<Vec<Agent>> {
    if !plain_id(&company.id) {
        return None;
    }
    let json = evaluate(webview, &format!("({AGENTS})({})", serde_json::Value::from(company.id.as_str())), ANSWER_TIMEOUT)?;
    let agents: Vec<Agent> = serde_json::from_str(&json).ok()?;
    // The key goes into a path the host navigates to.
    Some(agents.into_iter().filter(|agent| agent.status != "terminated" && !agent.url_key.is_empty() && agent.url_key.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')).collect())
}

/// Whether the page still shows the company the host knows of, so moving within it needs no new list. Its agents pages
/// are where agents are made and renamed, so there the list is read again.
pub fn stays_on(webview: &Webview, known: &Known) -> bool {
    let Ok(url) = webview.url() else { return false };
    let mut segments = url.path_segments().into_iter().flatten();
    let (first, second) = (segments.next(), segments.next());
    known.companies.is_some() && second != Some("agents") && known.current.as_deref().zip(first).is_some_and(|(current, segment)| current.eq_ignore_ascii_case(segment))
}

fn first_segment(webview: &Webview) -> Option<String> {
    webview.url().ok().and_then(|url| url.path_segments()?.next().map(str::to_owned))
}

/// Calls `changed` whenever Paperclip moves to another route, which it does without loading a page, e.g. when the user picks a company there.
pub fn watch_routes(webview: &Webview, changed: impl Fn() + Send + 'static) {
    let _ = webview.with_webview(move |platform| {
        let handler = HistoryChangedEventHandler::create(Box::new(move |_, _| {
            changed();
            Ok(())
        }));
        let mut token = 0;
        if let Err(e) = unsafe { platform.controller().CoreWebView2().and_then(|core| core.add_HistoryChanged(&handler, &mut token)) } {
            tracing::warn!("watching Paperclip's routes: {e}");
        }
    });
}

/// Switches the page to the company and waits until Paperclip has taken the route, so a list read afterwards sees it in front.
pub fn switch(webview: &Webview, company: &Company) -> bool {
    let expression = format!("({CLOSE_DIALOGS})().then(() => ({SWITCH})({}, {})).then(() => 'ok')", serde_json::Value::from(company.id.as_str()), serde_json::Value::from(company.issue_prefix.as_str()));
    evaluate(webview, &expression, ANSWER_TIMEOUT).is_some()
}

/// Loads the page anew on one of the company's pages: Paperclip keeps the lists it started with, so what an import made needs a fresh page.
pub fn reopen(webview: &Webview, company: &Company, page: &str) {
    let _ = webview.eval(format!("location.assign({})", serde_json::Value::from(format!("/{}/{page}", company.issue_prefix))));
}

/// Where a template comes from: a folder of Paperclip's catalog, a package the GitHub search found, or the files of a
/// package the wizard put together.
#[derive(Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TemplateSource {
    Catalog(String),
    Github(String),
    Inline(serde_json::Map<String, serde_json::Value>),
}

impl TemplateSource {
    /// The source as Paperclip's import takes it; a URL only ever points to GitHub.
    fn body(&self) -> Result<serde_json::Value, String> {
        Ok(match self {
            Self::Catalog(template) => serde_json::json!({ "type": "github", "url": template_url(template)? }),
            Self::Github(url) => serde_json::json!({ "type": "github", "url": github_package_url(url)? }),
            // Paperclip refuses a package that arrives with fewer files than it says it has.
            Self::Inline(files) => serde_json::json!({ "type": "inline", "files": files, "expectedFileCount": files.len() }),
        })
    }
}

/// A package URL as the search builds it, `https://github.com/owner/name?ref=branch&path=folder`, checked part by part.
fn github_package_url(url: &str) -> Result<String, String> {
    let wrong = || i18n::t("Diese Vorlage gibt es nicht.").to_owned();
    let parsed = tauri::Url::parse(url).map_err(|_| wrong())?;
    let plain = |part: &str| !part.is_empty() && !part.starts_with('.') && part.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'));
    let segments = parsed.path_segments().map(|segments| segments.collect::<Vec<_>>()).unwrap_or_default();
    let query_ok = parsed.query_pairs().all(|(key, value)| match key.as_ref() {
        "ref" => value.split('/').all(plain),
        "path" => value.is_empty() || value.split('/').all(plain),
        _ => false,
    });
    let well_formed = parsed.scheme() == "https" && parsed.host_str() == Some("github.com") && parsed.port().is_none() && parsed.username().is_empty() && parsed.password().is_none() && parsed.fragment().is_none();
    if !well_formed || segments.len() != 2 || !segments.iter().all(|segment| plain(segment)) || !query_ok || !parsed.query_pairs().any(|(key, _)| key == "ref") {
        return Err(wrong());
    }
    Ok(parsed.into())
}

/// Asks Paperclip what a template brings without importing it, trimmed to what the panel shows; the files stay in the page.
const PREVIEW: &str = "async body => { const response = await fetch('/api/companies/import/preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const answer = await response.json().catch(() => ({})); if (!response.ok) return JSON.stringify({ error: answer.error ?? answer.message ?? `HTTP ${response.status}` }); const manifest = answer.manifest ?? {}; return JSON.stringify({ preview: { name: manifest.company?.name ?? null, description: manifest.company?.description ?? null, agents: (manifest.agents ?? []).map(agent => ({ slug: agent.slug, name: agent.name, title: agent.title ?? null, reportsTo: agent.reportsToSlug ?? null, skills: agent.skills ?? [], adapterType: agent.adapterType ?? null, model: typeof agent.adapterConfig?.model === 'string' ? agent.adapterConfig.model : null })), skills: (manifest.skills ?? []).map(skill => ({ slug: skill.slug, name: skill.name, description: /^[>|][-+]?$/.test(skill.description ?? '') ? null : (skill.description ?? null) })), inputs: (answer.envInputs ?? []).map(input => ({ key: input.key, required: input.requirement === 'required' })), warnings: answer.warnings ?? [], errors: answer.errors ?? [] } }); }";
/// Every file of a template as Paperclip read it, for the wizard to take agents and skills from.
const FILES: &str = "async body => { const response = await fetch('/api/companies/import/preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const answer = await response.json().catch(() => ({})); if (!response.ok) return JSON.stringify({ error: answer.error ?? answer.message ?? `HTTP ${response.status}` }); return JSON.stringify({ files: answer.files ?? {} }); }";
/// Paperclip reads the whole package from GitHub for a preview.
const PREVIEW_TIMEOUT: Duration = Duration::from_secs(120);

/// What a template brings, as Paperclip reads it.
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preview {
    name: Option<String>,
    description: Option<String>,
    agents: Vec<PreviewAgent>,
    skills: Vec<PreviewSkill>,
    inputs: Vec<PreviewInput>,
    warnings: Vec<String>,
    errors: Vec<String>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct PreviewAgent {
    slug: String,
    name: String,
    title: Option<String>,
    reports_to: Option<String>,
    skills: Vec<String>,
    /// What the package names; Paperclip makes it `process`, a command without AI, when it names none.
    adapter_type: Option<String>,
    model: Option<String>,
}

#[derive(Deserialize, Serialize)]
struct PreviewSkill {
    slug: String,
    name: String,
    description: Option<String>,
}

#[derive(Deserialize, Serialize)]
struct PreviewInput {
    key: String,
    required: bool,
}

/// Runs a preview script in the page and hands back the part of its answer named `part`, or Paperclip's error.
fn previewed(webview: &Webview, script: &str, source: &TemplateSource, part: &str) -> Result<serde_json::Value, String> {
    let body = serde_json::json!({ "source": source.body()?, "target": { "mode": "new_company" } });
    let answer = evaluate(webview, &format!("({script})({body})"), PREVIEW_TIMEOUT).ok_or_else(|| i18n::t("Paperclip hat nicht rechtzeitig geantwortet.").to_owned())?;
    let mut answer: serde_json::Value = serde_json::from_str(&answer).map_err(|e| e.to_string())?;
    if let Some(error) = answer["error"].as_str() {
        return Err(error.to_owned());
    }
    Ok(answer[part].take())
}

pub fn preview(webview: &Webview, source: &TemplateSource) -> Result<Preview, String> {
    serde_json::from_value(previewed(webview, PREVIEW, source, "preview")?).map_err(|e| e.to_string())
}

/// The files of a template by their path in the package; a binary one comes as `{ encoding, data, contentType }`.
pub fn files(webview: &Webview, source: &TemplateSource) -> Result<serde_json::Map<String, serde_json::Value>, String> {
    serde_json::from_value(previewed(webview, FILES, source, "files")?).map_err(|e| e.to_string())
}

/// The adapter an agent runs with instead of the one its package names, by the agent's slug.
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdapterOverride {
    adapter_type: String,
    adapter_config: serde_json::Map<String, serde_json::Value>,
}

/// What Paperclip's import made, as far as the app goes on from it.
#[derive(Deserialize)]
struct Imported {
    company: ImportedCompany,
    #[serde(default)]
    agents: Vec<ImportedAgent>,
    #[serde(default)]
    skills: Vec<ImportedSkill>,
}

#[derive(Deserialize)]
struct ImportedCompany {
    id: String,
}

#[derive(Deserialize)]
struct ImportedAgent {
    slug: String,
    id: Option<String>,
    action: String,
}

/// A skill of the package as the company has it now; one it had already keeps its own key.
#[derive(Deserialize)]
struct ImportedSkill {
    key: String,
}

fn run_import(webview: &Webview, body: &serde_json::Value) -> Result<Imported, String> {
    let answer = evaluate(webview, &format!("({IMPORT})({body})"), IMPORT_TIMEOUT).ok_or_else(|| i18n::t("Paperclip hat nicht rechtzeitig geantwortet.").to_owned())?;
    imported(&answer)
}

/// Imports a template as a new company and returns its id. `secrets` fills the template's environment inputs;
/// Paperclip stores them as secrets, the app keeps nothing of them.
pub fn import(webview: &Webview, source: &TemplateSource, name: Option<&str>, secrets: &HashMap<String, String>, adapters: &HashMap<String, AdapterOverride>) -> Result<String, String> {
    let company = run_import(webview, &new_company(source, name, secrets, adapters)?)?.company.id;
    let agents = request(webview, "GET", &format!("/api/companies/{company}/agents"), serde_json::Value::Null)?;
    give_run_defaults(webview, &company, serde_json::from_value(agents).unwrap_or_default())?;
    Ok(company)
}

/// The import of a template as a new company, with the projects and tasks it brings, as Paperclip's own import page asks for it.
fn new_company(source: &TemplateSource, name: Option<&str>, secrets: &HashMap<String, String>, adapters: &HashMap<String, AdapterOverride>) -> Result<serde_json::Value, String> {
    Ok(serde_json::json!({
        "source": source.body()?,
        "target": { "mode": "new_company", "newCompanyName": name.map(str::trim).filter(|name| !name.is_empty()) },
        // Without it Paperclip leaves out a package's projects and tasks, and with the tasks its routines.
        "include": { "company": true, "agents": true, "projects": true, "issues": true },
        "secretValues": secrets,
        "adapterOverrides": adapters,
    }))
}

/// What goes into a company that exists: some agents of a package with their skills, or only its skills.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Addition {
    company: String,
    /// The agents of the package to take; none takes only its skills.
    agents: Vec<String>,
    /// The taken agents whose boss stays behind in the package; they report to `boss` instead.
    tops: Vec<String>,
    boss: Option<String>,
    /// Agents of the company that get every skill the package brings.
    skill_holders: Vec<String>,
}

impl Addition {
    pub fn company(&self) -> &str {
        &self.company
    }

    pub fn skills_only(&self) -> bool {
        self.agents.is_empty()
    }
}

/// Paperclip's ids go into the paths of its API.
fn plain_id(id: &str) -> bool {
    !id.is_empty() && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn request(webview: &Webview, method: &str, path: &str, body: serde_json::Value) -> Result<serde_json::Value, String> {
    answer_of(webview, &format!("({REQUEST})({}, {}, {body})", serde_json::Value::from(method), serde_json::Value::from(path)))
}

fn answer_of(webview: &Webview, expression: &str) -> Result<serde_json::Value, String> {
    let answer = evaluate(webview, expression, PREVIEW_TIMEOUT).ok_or_else(|| i18n::t("Paperclip hat nicht rechtzeitig geantwortet.").to_owned())?;
    let mut answer: serde_json::Value = serde_json::from_str(&answer).map_err(|e| e.to_string())?;
    match answer["error"].as_str() {
        Some(error) => Err(error.to_owned()),
        None => Ok(answer["answer"].take()),
    }
}

/// Imports a package into a company that exists. A name taken there already gets a new one, a skill it has already is
/// kept; the top of what was taken reports to `boss`, and the skill holders get the package's skills.
pub fn add(webview: &Webview, source: &TemplateSource, addition: &Addition, secrets: &HashMap<String, String>, adapters: &HashMap<String, AdapterOverride>) -> Result<(), String> {
    let ids = [&addition.company].into_iter().chain(&addition.boss).chain(&addition.skill_holders);
    if !ids.into_iter().all(|id| plain_id(id)) {
        return Err(i18n::t("Diese Firma gibt es in Paperclip nicht.").to_owned());
    }
    let skills_only = addition.skills_only();
    let body = serde_json::json!({
        "source": source.body()?,
        "target": { "mode": "existing_company", "companyId": addition.company },
        "include": { "company": false, "agents": !skills_only, "skills": true, "projects": false, "issues": false },
        "agents": if skills_only { serde_json::json!("all") } else { serde_json::json!(addition.agents) },
        "collisionStrategy": if skills_only { "skip" } else { "rename" },
        "secretValues": secrets,
        "adapterOverrides": adapters,
    });
    let imported = run_import(webview, &body)?;
    if let Some(boss) = &addition.boss {
        for agent in imported.agents.iter().filter(|agent| agent.action != "skipped" && addition.tops.contains(&agent.slug)) {
            let Some(id) = agent.id.as_deref().filter(|id| plain_id(id)) else { continue };
            request(webview, "PATCH", &format!("/api/agents/{id}"), serde_json::json!({ "reportsTo": boss }))?;
        }
    }
    let keys = imported.skills.iter().map(|skill| skill.key.as_str()).collect::<Vec<_>>();
    if !keys.is_empty() {
        for holder in &addition.skill_holders {
            request(webview, "POST", &format!("/api/agents/{holder}/skills/sync"), serde_json::json!({ "mode": "add", "desiredSkills": keys }))?;
        }
    }
    let created = imported.agents.iter().filter(|agent| agent.action == "created").filter_map(|agent| agent.id.as_deref()).filter(|id| plain_id(id));
    let agents = created.map(|id| request(webview, "GET", &format!("/api/agents/{id}"), serde_json::Value::Null)).collect::<Result<Vec<_>, _>>()?;
    give_run_defaults(webview, &addition.company, agents)
}

/// Gives the agents the app just created what they run with unless their package or the user chose otherwise.
fn give_run_defaults(webview: &Webview, company: &str, agents: Vec<serde_json::Value>) -> Result<(), String> {
    if agents.is_empty() {
        return Ok(());
    }
    let models = request(webview, "GET", &format!("/api/companies/{company}/adapters/claude_local/models"), serde_json::Value::Null).unwrap_or_default();
    let opus = newest_opus(&models);
    for agent in agents {
        let Some(id) = agent["id"].as_str().filter(|id| plain_id(id)) else { continue };
        request(webview, "PATCH", &format!("/api/agents/{id}"), run_defaults(&agent, opus.as_deref()))?;
    }
    Ok(())
}

/// Paperclip lists the newest release of each model family first.
fn newest_opus(models: &serde_json::Value) -> Option<String> {
    models.as_array()?.iter().filter_map(|model| model["id"].as_str()).find(|id| id.contains("opus")).map(str::to_owned)
}

/// The change that gives a Claude Code agent without a model the newest Opus at medium effort, and every agent one run at
/// a time: Paperclip's default of twenty lets one task wake the same agent many times over, each run on its own tokens.
fn run_defaults(agent: &serde_json::Value, newest_opus: Option<&str>) -> serde_json::Value {
    // Paperclip replaces the runtime config whole, so the rest of it goes along.
    let mut runtime = agent["runtimeConfig"].as_object().cloned().unwrap_or_default();
    let mut heartbeat = runtime.get("heartbeat").and_then(serde_json::Value::as_object).cloned().unwrap_or_default();
    heartbeat.insert("maxConcurrentRuns".to_owned(), 1.into());
    runtime.insert("heartbeat".to_owned(), heartbeat.into());
    let mut patch = serde_json::Map::from_iter([("runtimeConfig".to_owned(), runtime.into())]);
    if agent["adapterType"] == "claude_local" {
        let named = |key: &str| agent["adapterConfig"][key].as_str().map(str::trim).filter(|value| !value.is_empty()).map(str::to_owned);
        let mut adapter = serde_json::Map::new();
        let model = named("model").or_else(|| {
            let opus = newest_opus?.to_owned();
            adapter.insert("model".to_owned(), opus.clone().into());
            Some(opus)
        });
        // Haiku has no effort levels.
        if named("effort").is_none() && model.is_some_and(|model| !model.contains("haiku")) {
            adapter.insert("effort".to_owned(), "medium".into());
        }
        if !adapter.is_empty() {
            patch.insert("adapterConfig".to_owned(), adapter.into());
        }
    }
    patch.into()
}

/// A company with its agents, for choosing whom new agents report to and who gets new skills.
#[derive(Serialize)]
pub struct Team {
    id: String,
    name: String,
    agents: Vec<TeamAgent>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct TeamAgent {
    id: String,
    name: String,
    title: Option<String>,
    reports_to: Option<String>,
    #[serde(default, skip_serializing)]
    status: String,
}

pub fn team(webview: &Webview, company: &Company) -> Result<Team, String> {
    if !plain_id(&company.id) {
        return Err(i18n::t("Diese Firma gibt es in Paperclip nicht.").to_owned());
    }
    let agents: Vec<TeamAgent> = serde_json::from_value(request(webview, "GET", &format!("/api/companies/{}/agents", company.id), serde_json::Value::Null)?).map_err(|e| e.to_string())?;
    Ok(Team { id: company.id.clone(), name: company.name.clone(), agents: agents.into_iter().filter(|agent| agent.status != "terminated").collect() })
}

/// The agents of a company with what the team overview shows. Skills and instructions are asked for per agent; a failed
/// answer leaves that agent without them, as Paperclip refuses both to some roles.
const ROSTER: &str = "async company => { const read = async path => { const response = await fetch(path).catch(() => null); return response?.ok ? response.json().catch(() => null) : null; }; const listed = await fetch(`/api/companies/${company}/agents`); const agents = await listed.json().catch(() => ({})); if (!listed.ok) return JSON.stringify({ error: agents.error ?? agents.message ?? `HTTP ${listed.status}` }); const skills = (await read(`/api/companies/${company}/skills`)) ?? []; const roster = await Promise.all(agents.filter(agent => agent.status !== 'terminated').map(async agent => { const [own, bundle] = await Promise.all([read(`/api/agents/${agent.id}/skills`), read(`/api/agents/${agent.id}/instructions-bundle`)]); return { id: agent.id, name: agent.name, urlKey: agent.urlKey, title: agent.title ?? null, role: agent.role ?? null, reportsTo: agent.reportsTo ?? null, status: agent.status, adapterType: agent.adapterType, model: typeof agent.adapterConfig?.model === 'string' ? agent.adapterConfig.model : '', capabilities: agent.capabilities ?? null, lastHeartbeatAt: agent.lastHeartbeatAt ?? null, spentMonthlyCents: agent.spentMonthlyCents ?? 0, skills: own?.desiredSkills ?? null, skillsSupported: own?.supported === true, lockedSkills: (own?.entries ?? []).filter(entry => entry.readOnly).map(entry => entry.key), instructions: bundle ? bundle.files.map(file => file.path) : null, entryFile: bundle?.entryFile ?? null }; })); return JSON.stringify({ answer: { agents: roster, skills: skills.map(skill => ({ key: skill.key, name: skill.name ?? skill.slug ?? skill.key })) } }); }";

/// The agents of the company in front as the team overview shows them.
#[derive(Deserialize, Serialize)]
pub struct Roster {
    company: String,
    agents: Vec<RosterAgent>,
    skills: Vec<RosterSkill>,
}

/// A skill of the company an agent can be given.
#[derive(Deserialize, Serialize)]
struct RosterSkill {
    key: String,
    name: String,
}

#[derive(Deserialize)]
struct RosterAnswer {
    agents: Vec<RosterAgent>,
    skills: Vec<RosterSkill>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct RosterAgent {
    id: String,
    name: String,
    url_key: String,
    title: Option<String>,
    role: Option<String>,
    /// The id of the agent this one reports to; null at the top.
    reports_to: Option<String>,
    status: String,
    adapter_type: String,
    model: String,
    capabilities: Option<String>,
    last_heartbeat_at: Option<String>,
    spent_monthly_cents: u64,
    /// `None` when Paperclip did not say, as opposed to none at all.
    skills: Option<Vec<String>>,
    /// Whether the agent's adapter lets Paperclip manage its skills.
    skills_supported: bool,
    /// Skills Paperclip decides on itself, e.g. those a connector brings.
    locked_skills: Vec<String>,
    instructions: Option<Vec<String>>,
    entry_file: Option<String>,
}

pub fn roster(webview: &Webview, company: &Company) -> Result<Roster, String> {
    if !plain_id(&company.id) {
        return Err(i18n::t("Diese Firma gibt es in Paperclip nicht.").to_owned());
    }
    let answer = answer_of(webview, &format!("({ROSTER})({})", serde_json::Value::from(company.id.as_str())))?;
    let RosterAnswer { agents, skills } = serde_json::from_value(answer).map_err(|e| e.to_string())?;
    Ok(Roster { company: company.id.clone(), agents, skills })
}

/// One file of an agent's instructions.
pub fn instruction_file(webview: &Webview, agent: &str, path: &str) -> Result<String, String> {
    if !plain_id(agent) {
        return Err(i18n::t("Diesen Agenten gibt es in Paperclip nicht.").to_owned());
    }
    let path: String = url::form_urlencoded::byte_serialize(path.as_bytes()).collect();
    let answer = request(webview, "GET", &format!("/api/agents/{agent}/instructions-bundle/file?path={path}"), serde_json::Value::Null)?;
    Ok(answer["content"].as_str().unwrap_or_default().to_owned())
}

/// Sets the model an agent runs with; Paperclip keeps the rest of its adapter's settings, and an empty model means the adapter's default.
pub fn set_agent_model(webview: &Webview, agent: &str, model: &str) -> Result<(), String> {
    if !plain_id(agent) {
        return Err(i18n::t("Diesen Agenten gibt es in Paperclip nicht.").to_owned());
    }
    request(webview, "PATCH", &format!("/api/agents/{agent}"), serde_json::json!({ "adapterConfig": { "model": model } })).map(|_| ())
}

/// Replaces one file of an agent's instructions, or adds it.
pub fn set_agent_instruction_file(webview: &Webview, agent: &str, path: &str, content: &str) -> Result<(), String> {
    if !plain_id(agent) {
        return Err(i18n::t("Diesen Agenten gibt es in Paperclip nicht.").to_owned());
    }
    request(webview, "PUT", &format!("/api/agents/{agent}/instructions-bundle/file"), serde_json::json!({ "path": path, "content": content })).map(|_| ())
}

pub fn set_agent_capabilities(webview: &Webview, agent: &str, capabilities: &str) -> Result<(), String> {
    if !plain_id(agent) {
        return Err(i18n::t("Diesen Agenten gibt es in Paperclip nicht.").to_owned());
    }
    request(webview, "PATCH", &format!("/api/agents/{agent}"), serde_json::json!({ "capabilities": capabilities })).map(|_| ())
}

/// Gives a skill to an agent or takes it away and answers with the skills the agent has now, which is what Paperclip says, not what was asked for.
pub fn set_agent_skill(webview: &Webview, agent: &str, skill: &str, on: bool) -> Result<Vec<String>, String> {
    if !plain_id(agent) {
        return Err(i18n::t("Diesen Agenten gibt es in Paperclip nicht.").to_owned());
    }
    let mut answer = request(webview, "POST", &format!("/api/agents/{agent}/skills/sync"), serde_json::json!({ "mode": if on { "add" } else { "remove" }, "desiredSkills": [skill] }))?;
    serde_json::from_value(answer["desiredSkills"].take()).map_err(|e| e.to_string())
}

/// The token of the account the GitHub CLI is signed in with; `gh` reads it from its own store without going online.
pub fn github_cli_token() -> Option<String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let output = std::process::Command::new("gh")
        .args(["auth", "token", "--hostname", "github.com"])
        .stdin(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()?;
    let token = String::from_utf8(output.stdout).ok()?.trim().to_owned();
    (output.status.success() && !token.is_empty()).then_some(token)
}

/// The adapters this Paperclip runs agents with, and the models of each. Paperclip lists models per company only; without
/// one, each adapter keeps its own default model.
const ADAPTERS: &str = "async company => { const response = await fetch('/api/adapters'); const answer = await response.json().catch(() => ({})); if (!response.ok) return JSON.stringify({ error: answer.error ?? answer.message ?? `HTTP ${response.status}` }); const usable = answer.filter(adapter => !adapter.disabled && adapter.type !== 'http'); const models = async type => { if (!company) return []; const listed = await fetch(`/api/companies/${encodeURIComponent(company)}/adapters/${encodeURIComponent(type)}/models`).catch(() => null); return listed?.ok ? ((await listed.json().catch(() => [])) ?? []).map(model => ({ id: String(model.id), label: String(model.label ?? model.id) })) : []; }; return JSON.stringify({ adapters: await Promise.all(usable.map(async adapter => ({ type: adapter.type, models: await models(adapter.type) }))) }); }";

#[derive(Deserialize, Serialize)]
pub struct AdapterOption {
    r#type: String,
    models: Vec<AdapterModel>,
}

#[derive(Deserialize, Serialize)]
struct AdapterModel {
    id: String,
    label: String,
}

/// Lists the adapters and their models, asking with `company` for the models; any company of this Paperclip will do.
pub fn adapters(webview: &Webview, company: Option<&Company>) -> Result<Vec<AdapterOption>, String> {
    let expression = format!("({ADAPTERS})({})", serde_json::Value::from(company.map(|company| company.id.as_str())));
    let answer = evaluate(webview, &expression, PREVIEW_TIMEOUT).ok_or_else(|| i18n::t("Paperclip hat nicht rechtzeitig geantwortet.").to_owned())?;
    let mut answer: serde_json::Value = serde_json::from_str(&answer).map_err(|e| e.to_string())?;
    if let Some(error) = answer["error"].as_str() {
        return Err(error.to_owned());
    }
    serde_json::from_value(answer["adapters"].take()).map_err(|e| e.to_string())
}

/// A package read from a folder or an archive is held in memory and handed to the page whole; this keeps a stray pick of
/// a home folder from filling it.
const PACKAGE_LIMIT: u64 = 50 * 1024 * 1024;

/// Reads a company package from a folder, e.g. one unpacked from a Clipmart download: the folder with the `COMPANY.md`
/// nearest to `root` is the package, and its files become the inline source Paperclip imports from.
pub fn read_package(root: &Path) -> Result<serde_json::Map<String, serde_json::Value>, String> {
    let package = package_root(root, 0).ok_or_else(|| i18n::t("Darin ist kein Firmenpaket: Es fehlt eine COMPANY.md.").to_owned())?;
    let mut files = serde_json::Map::new();
    let mut size = 0;
    collect(&package, &package, &mut files, &mut size)?;
    Ok(files)
}

/// Breadth first, so the package at the top wins over example packages inside it.
fn package_root(folder: &Path, depth: usize) -> Option<PathBuf> {
    if folder.join("COMPANY.md").is_file() {
        return Some(folder.to_owned());
    }
    if depth >= 3 {
        return None;
    }
    let mut below: Vec<PathBuf> = std::fs::read_dir(folder).ok()?.flatten().map(|entry| entry.path()).filter(|path| path.is_dir()).collect();
    below.sort();
    below.iter().find(|path| path.join("COMPANY.md").is_file()).cloned().or_else(|| below.iter().find_map(|path| package_root(path, depth + 1)))
}

fn collect(package: &Path, folder: &Path, files: &mut serde_json::Map<String, serde_json::Value>, size: &mut u64) -> Result<(), String> {
    let failed = |path: &Path, e: std::io::Error| format!("{}: {e}", path.display());
    for entry in std::fs::read_dir(folder).map_err(|e| failed(folder, e))?.flatten() {
        let path = entry.path();
        if entry.file_name() == ".git" {
            continue;
        }
        if path.is_dir() {
            collect(package, &path, files, size)?;
            continue;
        }
        *size += entry.metadata().map(|metadata| metadata.len()).unwrap_or(0);
        if *size > PACKAGE_LIMIT {
            return Err(i18n::t("Das Firmenpaket ist größer als 50 MB.").to_owned());
        }
        let bytes = std::fs::read(&path).map_err(|e| failed(&path, e))?;
        let relative = path.strip_prefix(package).map_err(|e| e.to_string())?.components().map(|part| part.as_os_str().to_string_lossy()).collect::<Vec<_>>().join("/");
        let file = match String::from_utf8(bytes) {
            Ok(text) => serde_json::Value::from(text),
            Err(binary) => serde_json::json!({ "encoding": "base64", "data": BASE64.encode(binary.as_bytes()) }),
        };
        files.insert(relative, file);
    }
    Ok(())
}

/// The company's inbox as Paperclip's own page asks for it, trimmed to what the bell shows.
const ATTENTION: &str = "async id => { const response = await fetch(`/api/companies/${encodeURIComponent(id)}/attention?limit=50`); const answer = await response.json().catch(() => ({})); if (!response.ok) return JSON.stringify({ error: answer.error ?? answer.message ?? `HTTP ${response.status}` }); return JSON.stringify({ total: answer.totalCount ?? 0, items: (answer.items ?? []).map(item => ({ id: item.id, kind: item.sourceKind ?? null, title: item.subject?.title ?? item.whyNow ?? '', why: item.whyNow ?? null, severity: item.severity ?? null, at: item.activityAt ?? null, href: item.subject?.href ?? null })) }); }";

/// What waits for a decision or a look in one company.
#[derive(Serialize)]
pub struct Attention {
    company: String,
    total: u32,
    items: Vec<AttentionItem>,
}

#[derive(Deserialize, Serialize)]
struct AttentionItem {
    id: String,
    kind: Option<String>,
    title: String,
    why: Option<String>,
    severity: Option<String>,
    at: Option<String>,
    /// A path of Paperclip's own that already names the company.
    href: Option<String>,
}

#[derive(Deserialize)]
struct AttentionAnswer {
    total: u32,
    items: Vec<AttentionItem>,
}

pub fn attention(webview: &Webview, company: &Company) -> Result<Attention, String> {
    let expression = format!("({ATTENTION})({})", serde_json::Value::from(company.id.as_str()));
    let answer = evaluate(webview, &expression, ANSWER_TIMEOUT).ok_or_else(|| i18n::t("Paperclip hat nicht rechtzeitig geantwortet.").to_owned())?;
    let answer: serde_json::Value = serde_json::from_str(&answer).map_err(|e| e.to_string())?;
    if let Some(error) = answer["error"].as_str() {
        return Err(error.to_owned());
    }
    let AttentionAnswer { total, items } = serde_json::from_value(answer).map_err(|e| e.to_string())?;
    Ok(Attention { company: company.name.clone(), total, items })
}

/// The template's folder in the catalog on GitHub.
pub fn template_url(template: &str) -> Result<String, String> {
    // The folder goes into a URL; the catalog names its folders in lowercase letters, digits and dashes.
    if template.is_empty() || !template.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') {
        return Err(i18n::t("Diese Vorlage gibt es nicht.").to_owned());
    }
    Ok(format!("{TEMPLATES}/{template}"))
}

fn imported(answer: &str) -> Result<Imported, String> {
    let mut answer: serde_json::Value = serde_json::from_str(answer).map_err(|e| e.to_string())?;
    if let Some(error) = answer["error"].as_str() {
        return Err(error.to_owned());
    }
    serde_json::from_value(answer["result"].take()).map_err(|e| e.to_string())
}

fn parse(json: &str) -> Option<Vec<Company>> {
    let companies: Vec<Company> = serde_json::from_str(json).ok()?;
    // The prefix goes into a path the host navigates to, and Paperclip makes it of letters and digits only.
    Some(companies.into_iter().filter(|company| company.status != "archived" && !company.issue_prefix.is_empty() && company.issue_prefix.chars().all(|c| c.is_ascii_alphanumeric())).collect())
}

/// Runs `expression` in the page and waits for the promise it returns, which WebView2's ExecuteScript would not.
fn evaluate(webview: &Webview, expression: &str, timeout: Duration) -> Option<String> {
    let (sender, receiver) = mpsc::channel();
    let parameters = HSTRING::from(serde_json::json!({ "expression": expression, "awaitPromise": true, "returnByValue": true }).to_string());
    webview
        .with_webview(move |platform| {
            let answer = sender.clone();
            let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |result, json| {
                let _ = answer.send(result.ok().map(|()| json));
                Ok(())
            }));
            let called = unsafe { platform.controller().CoreWebView2().and_then(|core| core.CallDevToolsProtocolMethod(w!("Runtime.evaluate"), &parameters, &handler)) };
            if called.is_err() {
                let _ = sender.send(None);
            }
        })
        .ok()?;
    let response = receiver.recv_timeout(timeout).ok().flatten()?;
    serde_json::from_str::<serde_json::Value>(&response).ok()?.pointer("/result/value")?.as_str().map(str::to_owned)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn archived_companies_and_odd_prefixes_are_left_out() {
        let json = r#"[
            {"id":"a","name":"Acme","issuePrefix":"ACME","status":"active"},
            {"id":"b","name":"Old","issuePrefix":"OLD","status":"archived"},
            {"id":"c","name":"Odd","issuePrefix":"a/../b","status":"active"}
        ]"#;
        assert_eq!(parse(json).unwrap().into_iter().map(|company| company.id).collect::<Vec<_>>(), ["a"]);
    }

    #[test]
    fn a_package_is_read_from_the_folder_of_its_company_md() {
        let root = std::env::temp_dir().join(format!("paperclipdesk-test-{}", uuid::Uuid::new_v4()));
        let package = root.join("lead-gen").join("lead-gen-machine");
        std::fs::create_dir_all(package.join("agents/ceo")).unwrap();
        std::fs::create_dir_all(package.join(".git")).unwrap();
        std::fs::write(package.join("COMPANY.md"), "---\nname: Lead Gen\n---\n").unwrap();
        std::fs::write(package.join("agents/ceo/AGENTS.md"), "CEO").unwrap();
        std::fs::write(package.join("logo.png"), [0x89, 0x50, 0xff, 0x00]).unwrap();
        std::fs::write(package.join(".git/HEAD"), "ref").unwrap();

        let files = read_package(&root).unwrap();
        let _ = std::fs::remove_dir_all(&root);
        let mut paths: Vec<&str> = files.keys().map(String::as_str).collect();
        paths.sort();
        assert_eq!(paths, ["COMPANY.md", "agents/ceo/AGENTS.md", "logo.png"]);
        assert_eq!(files["logo.png"], serde_json::json!({ "encoding": "base64", "data": "iVD/AA==" }));
        assert!(read_package(&std::env::temp_dir().join("paperclipdesk-no-such-folder")).is_err());
    }

    #[test]
    fn an_import_answers_with_the_new_company_or_paperclips_error() {
        let full = imported(r#"{"result":{"company":{"id":"c-1"},"agents":[{"slug":"cto","id":"a-1","action":"created"}],"skills":[{"key":"acme/review","slug":"review"}]}}"#).unwrap();
        assert_eq!((full.company.id.as_str(), full.agents[0].slug.as_str(), full.agents[0].id.as_deref(), full.skills[0].key.as_str()), ("c-1", "cto", Some("a-1"), "acme/review"));
        assert_eq!(imported(r#"{"result":{"company":{"id":"c-2"}}}"#).map(|result| result.company.id), Ok("c-2".to_owned()));
        assert_eq!(imported(r#"{"error":"Required environment values are missing: GH_TOKEN"}"#).err(), Some("Required environment values are missing: GH_TOKEN".to_owned()));
    }

    #[test]
    fn the_newest_opus_is_the_first_opus_paperclip_lists() {
        let models = serde_json::json!([{ "id": "claude-fable-5-1" }, { "id": "claude-opus-5-5" }, { "id": "claude-sonnet-5-5" }, { "id": "claude-opus-5" }]);
        assert_eq!(newest_opus(&models).as_deref(), Some("claude-opus-5-5"));
        assert_eq!(newest_opus(&serde_json::json!([{ "id": "claude-sonnet-5-5" }])), None);
        assert_eq!(newest_opus(&serde_json::Value::Null), None);
    }

    #[test]
    fn a_claude_agent_without_a_model_gets_the_newest_opus_at_medium_effort_and_one_run_at_a_time() {
        let agent = serde_json::json!({ "adapterType": "claude_local", "adapterConfig": { "model": "" }, "runtimeConfig": { "heartbeat": { "enabled": true, "intervalSec": 3600, "maxConcurrentRuns": 20 }, "other": 1 } });
        assert_eq!(
            run_defaults(&agent, Some("claude-opus-5-5")),
            serde_json::json!({ "adapterConfig": { "model": "claude-opus-5-5", "effort": "medium" }, "runtimeConfig": { "heartbeat": { "enabled": true, "intervalSec": 3600, "maxConcurrentRuns": 1 }, "other": 1 } })
        );
    }

    #[test]
    fn a_chosen_model_and_effort_stay() {
        let agent = serde_json::json!({ "adapterType": "claude_local", "adapterConfig": { "model": "claude-sonnet-5-5", "effort": "high" } });
        assert_eq!(run_defaults(&agent, Some("claude-opus-5-5")), serde_json::json!({ "runtimeConfig": { "heartbeat": { "maxConcurrentRuns": 1 } } }));
        let haiku = serde_json::json!({ "adapterType": "claude_local", "adapterConfig": { "model": "claude-haiku-4-5" } });
        assert_eq!(run_defaults(&haiku, Some("claude-opus-5-5")), serde_json::json!({ "runtimeConfig": { "heartbeat": { "maxConcurrentRuns": 1 } } }));
    }

    #[test]
    fn another_adapter_only_runs_one_at_a_time() {
        let agent = serde_json::json!({ "adapterType": "codex_local", "adapterConfig": {} });
        assert_eq!(run_defaults(&agent, Some("claude-opus-5-5")), serde_json::json!({ "runtimeConfig": { "heartbeat": { "maxConcurrentRuns": 1 } } }));
    }

    #[test]
    fn a_new_company_brings_the_projects_and_tasks_of_its_template() {
        let source = TemplateSource::Inline(serde_json::Map::from_iter([("COMPANY.md".to_owned(), serde_json::json!("---\nname: Acme\n---\n"))]));
        let body = new_company(&source, Some(" Acme "), &HashMap::new(), &HashMap::new()).unwrap();
        assert_eq!(body["include"], serde_json::json!({ "company": true, "agents": true, "projects": true, "issues": true }));
        assert_eq!(body["target"], serde_json::json!({ "mode": "new_company", "newCompanyName": "Acme" }));
    }

    #[test]
    fn a_found_package_stays_on_github() {
        let good = "https://github.com/acme/agents?ref=main&path=packages%2Fstudio";
        assert_eq!(github_package_url(good).as_deref(), Ok(good));
        assert!(github_package_url("https://github.com/acme/agents?ref=feature%2Fx&path=").is_ok());
        for wrong in [
            "https://github.com/acme/agents",
            "http://github.com/acme/agents?ref=main",
            "https://gist.github.com/acme/agents?ref=main",
            "https://github.com:8443/acme/agents?ref=main",
            "https://user@github.com/acme/agents?ref=main",
            "https://github.com/acme/agents/tree/main?ref=main",
            "https://github.com/acme/agents?ref=main&path=..%2Fx",
            "https://github.com/acme/agents?ref=main&companyPath=x",
            "https://github.com/acme/agents?ref=main#x",
        ] {
            assert!(github_package_url(wrong).is_err(), "{wrong}");
        }
    }

    #[test]
    fn a_refused_list_is_unknown() {
        assert_eq!(parse("null"), None);
    }

    #[test]
    fn the_current_company_follows_the_prefix_in_any_case() {
        let known = Known { view: "paperclip-1".into(), companies: parse(r#"[{"id":"a","name":"Acme","issuePrefix":"ACME"}]"#), current: Some("acme".into()), agents: vec![] };
        assert_eq!(known.current_company().map(|company| company.name.as_str()), Some("Acme"));
    }
}
