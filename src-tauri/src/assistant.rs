use std::io::{Read, Write};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::{Value, json};

use crate::i18n;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
/// A proposal for a large company takes a minute or so; a source that hangs must not keep the wizard waiting for ever.
const TIMEOUT: Duration = Duration::from_secs(300);
/// Room for the proposal of a large company; the instructions it writes are the longest part.
const ANSWER_TOKENS: u32 = 16_384;
/// The setting that keeps the assistant off; every other value names one of `SOURCES`.
pub const OFF: &str = "off";
const SYSTEM: &str = "You help people set up companies of AI agents in Paperclip. You answer with exactly one JSON object and nothing else: no prose, no code fences.";

/// A model the user can pick for a source.
#[derive(Serialize, Clone, Copy, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Model {
    pub id: &'static str,
    pub label: &'static str,
    /// Whether the provider's free tier answers with it.
    pub free: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Dialect {
    /// The user's Claude Code CLI, with their Claude subscription.
    ClaudeCode,
    /// The user's Codex CLI, with their ChatGPT subscription or OpenAI account.
    Codex,
    /// The user's Gemini CLI, with their Google account.
    GeminiCli,
    /// OpenAI's `chat/completions`, which Groq and Mistral speak too.
    Chat,
    /// OpenAI's `responses`, the only API its newest models are documented for.
    Responses,
    Gemini,
    Anthropic,
}

impl Dialect {
    const fn is_cli(self) -> bool {
        matches!(self, Self::ClaudeCode | Self::Codex | Self::GeminiCli)
    }
}

/// Where the assistant's answers come from.
#[derive(Debug)]
pub struct Source {
    id: &'static str,
    label: &'static str,
    dialect: Dialect,
    /// A CLI's program name, or the provider's URL; Gemini names the model in the path, at `{model}`.
    target: &'static str,
    models: &'static [Model],
    default_model: &'static str,
    /// Where the user makes a key.
    key_url: Option<&'static str>,
    /// Whether that key is free.
    free_key: bool,
}

const CLAUDE_MODELS: &[Model] = &[
    Model { id: "claude-fable-5-2", label: "Claude Fable 5.2", free: false },
    Model { id: "claude-opus-5-5", label: "Claude Opus 5.5", free: false },
    Model { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", free: false },
    Model { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", free: false },
];

const OPENAI_MODELS: &[Model] = &[
    Model { id: "gpt-6.2-astra", label: "GPT-6.2 Astra", free: false },
    Model { id: "gpt-6.2-sol", label: "GPT-6.2 Sol", free: false },
    Model { id: "gpt-6.1-terra", label: "GPT-6.1 Terra", free: false },
    Model { id: "gpt-6-luna", label: "GPT-6 Luna", free: false },
];

const GEMINI_MODELS: &[Model] = &[
    Model { id: "gemini-4-carbon", label: "Gemini 4 Carbon", free: false },
    Model { id: "gemini-4-neon", label: "Gemini 4 Neon", free: false },
    Model { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen", free: true },
    Model { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", free: true },
    Model { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", free: true },
];

/// The sources the settings offer, in their order: the CLIs that bring their own sign-in first, then the providers with a key.
pub const SOURCES: &[Source] = &[
    Source { id: "claude_code", label: "Claude Code", dialect: Dialect::ClaudeCode, target: "claude", models: CLAUDE_MODELS, default_model: "claude-sonnet-5-5", key_url: None, free_key: false },
    Source { id: "codex_cli", label: "Codex CLI", dialect: Dialect::Codex, target: "codex", models: OPENAI_MODELS, default_model: "gpt-6.2-sol", key_url: None, free_key: false },
    Source { id: "gemini_cli", label: "Gemini CLI", dialect: Dialect::GeminiCli, target: "gemini", models: GEMINI_MODELS, default_model: "gemini-3.8-flash", key_url: None, free_key: false },
    Source {
        id: "google",
        label: "Google AI",
        dialect: Dialect::Gemini,
        target: "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        models: GEMINI_MODELS,
        default_model: "gemini-3.8-flash",
        key_url: Some("https://aistudio.google.com/api-keys"),
        free_key: true,
    },
    Source {
        id: "groq",
        label: "Groq",
        dialect: Dialect::Chat,
        target: "https://api.groq.com/openai/v1/chat/completions",
        models: &[Model { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B", free: true }, Model { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B", free: true }],
        default_model: "openai/gpt-oss-120b",
        key_url: Some("https://console.groq.com/keys"),
        free_key: true,
    },
    Source {
        id: "openai",
        label: "OpenAI",
        dialect: Dialect::Responses,
        target: "https://api.openai.com/v1/responses",
        models: OPENAI_MODELS,
        default_model: "gpt-6.2-sol",
        key_url: Some("https://platform.openai.com/api-keys"),
        free_key: false,
    },
    Source {
        id: "anthropic",
        label: "Anthropic",
        dialect: Dialect::Anthropic,
        target: "https://api.anthropic.com/v1/messages",
        models: CLAUDE_MODELS,
        default_model: "claude-sonnet-5-5",
        key_url: Some("https://console.anthropic.com/settings/keys"),
        free_key: false,
    },
    Source {
        id: "mistral",
        label: "Mistral",
        dialect: Dialect::Chat,
        target: "https://api.mistral.ai/v1/chat/completions",
        models: &[
            Model { id: "mistral-large-4-0", label: "Mistral Large 4", free: false },
            Model { id: "mistral-medium-latest", label: "Mistral Medium 3.5", free: false },
            Model { id: "mistral-small-latest", label: "Mistral Small 4", free: false },
        ],
        default_model: "mistral-large-4-0",
        key_url: Some("https://console.mistral.ai/api-keys"),
        free_key: false,
    },
];

fn source(id: &str) -> Result<&'static Source, String> {
    SOURCES.iter().find(|source| source.id == id).ok_or_else(|| i18n::t("Diesen KI-Anbieter gibt es nicht.").to_owned())
}

/// A source as the settings show it: never the key, only whether one is stored.
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SourceInfo {
    id: &'static str,
    label: &'static str,
    models: &'static [Model],
    default_model: &'static str,
    needs_key: bool,
    free_key: bool,
    /// The CLI is installed, or the provider's key is stored.
    ready: bool,
}

pub fn sources(user_data: &Path) -> Vec<SourceInfo> {
    SOURCES
        .iter()
        .map(|source| {
            let needs_key = !source.dialect.is_cli();
            let ready = if needs_key { crate::credentials::read(user_data, &key_name(source.id)).is_some() } else { find(source.target).is_some() };
            SourceInfo { id: source.id, label: source.label, models: source.models, default_model: source.default_model, needs_key, free_key: source.free_key, ready }
        })
        .collect()
}

fn key_name(source: &str) -> String {
    format!("assistant-{source}")
}

/// Stores the key of a provider, or removes it when `key` is empty.
pub fn set_key(user_data: &Path, id: &str, key: &str) -> Result<(), String> {
    let source = source(id)?;
    if source.dialect.is_cli() {
        return Err(i18n::t("Diesen KI-Anbieter gibt es nicht.").to_owned());
    }
    crate::credentials::write(user_data, &key_name(source.id), key)
}

/// Where the user makes a key for the provider.
pub fn key_url(id: &str) -> Result<String, String> {
    source(id)?.key_url.map(str::to_owned).ok_or_else(|| i18n::t("Diesen KI-Anbieter gibt es nicht.").to_owned())
}

/// Asks the source the user picked, with their model or the source's default when the setting names none it offers.
pub fn ask(user_data: &Path, id: &str, model: &str, prompt: &str) -> Result<String, String> {
    let source = source(id)?;
    let model = source.models.iter().find(|known| known.id == model).map_or(source.default_model, |known| known.id);
    if source.dialect.is_cli() {
        return ask_cli(source, model, prompt);
    }
    let key = crate::credentials::read(user_data, &key_name(source.id)).ok_or_else(|| i18n::f("Für {} ist kein API-Schlüssel gespeichert.", &[&source.label]))?;
    ask_provider(source, &key, model, prompt)
}

fn body(source: &Source, model: &str, prompt: &str) -> Value {
    match source.dialect {
        Dialect::ClaudeCode | Dialect::Codex | Dialect::GeminiCli => Value::Null,
        Dialect::Chat => json!({ "model": model, "max_tokens": ANSWER_TOKENS, "messages": [{ "role": "system", "content": SYSTEM }, { "role": "user", "content": prompt }] }),
        Dialect::Responses => json!({ "model": model, "max_output_tokens": ANSWER_TOKENS, "instructions": SYSTEM, "input": prompt }),
        Dialect::Gemini => json!({
            "systemInstruction": { "parts": [{ "text": SYSTEM }] },
            "contents": [{ "role": "user", "parts": [{ "text": prompt }] }],
            "generationConfig": { "maxOutputTokens": ANSWER_TOKENS, "responseMimeType": "application/json" },
        }),
        Dialect::Anthropic => json!({ "model": model, "max_tokens": ANSWER_TOKENS, "system": SYSTEM, "messages": [{ "role": "user", "content": prompt }] }),
    }
}

/// The answer's text out of the provider's envelope; a thinking model's thoughts are left out.
fn answer(dialect: Dialect, value: &Value) -> String {
    let texts = |items: &Value, keep: &dyn Fn(&Value) -> bool| items.as_array().into_iter().flatten().filter(|item| keep(item)).filter_map(|item| item["text"].as_str()).collect::<String>();
    let text = match dialect {
        Dialect::ClaudeCode => value["result"].as_str().unwrap_or_default().to_owned(),
        Dialect::GeminiCli => value["response"].as_str().unwrap_or_default().to_owned(),
        Dialect::Codex => String::new(),
        Dialect::Chat => value["choices"][0]["message"]["content"].as_str().unwrap_or_default().to_owned(),
        Dialect::Responses => value["output"].as_array().into_iter().flatten().filter(|item| item["type"] == "message").map(|item| texts(&item["content"], &|part| part["type"] == "output_text")).collect(),
        Dialect::Gemini => texts(&value["candidates"][0]["content"]["parts"], &|part| part["thought"] != true),
        Dialect::Anthropic => texts(&value["content"], &|part| part["type"] == "text"),
    };
    text.trim().to_owned()
}

/// What went wrong, in the provider's words where it gives any.
fn refusal(value: &Value) -> Option<&str> {
    value["error"]["message"].as_str().or_else(|| value["error"].as_str()).or_else(|| value["message"].as_str()).or_else(|| value["detail"].as_str())
}

fn ask_provider(source: &Source, key: &str, model: &str, prompt: &str) -> Result<String, String> {
    // The key must never reach a message the shell shows or the log keeps.
    let failed = |e: &dyn std::fmt::Display| i18n::f("{} antwortet nicht: {}", &[&source.label, &e.to_string().replace(key, "***")]);
    let agent: ureq::Agent = ureq::Agent::config_builder().timeout_global(Some(TIMEOUT)).http_status_as_error(false).build().into();
    let request = agent.post(source.target.replace("{model}", model)).header("User-Agent", "PaperclipDesk");
    let request = match source.dialect {
        Dialect::Gemini => request.header("x-goog-api-key", key),
        Dialect::Anthropic => request.header("x-api-key", key).header("anthropic-version", "2023-06-01"),
        _ => request.header("Authorization", format!("Bearer {key}")),
    };
    let mut response = request.send_json(body(source, model, prompt)).map_err(|e| failed(&e))?;
    let status = response.status();
    let text = response.body_mut().read_to_string().map_err(|e| failed(&e))?;
    let value: Value = serde_json::from_str(&text).map_err(|_| failed(&status))?;
    if !status.is_success() {
        return Err(failed(&refusal(&value).map_or_else(|| status.to_string(), str::to_owned)));
    }
    Some(answer(source.dialect, &value)).filter(|text| !text.is_empty()).ok_or_else(|| i18n::f("{} hat keine Antwort geliefert.", &[&source.label]))
}

/// A CLI of this machine, as its installer puts it: a native program on the PATH or in ~/.local/bin, or npm's script for it.
fn find(program: &str) -> Option<PathBuf> {
    let path = std::env::var_os("PATH").map(|path| std::env::split_paths(&path).collect::<Vec<_>>()).unwrap_or_default();
    let extra = [dirs::home_dir().map(|home| home.join(".local").join("bin")), std::env::var_os("APPDATA").map(|data| PathBuf::from(data).join("npm"))];
    let dirs: Vec<PathBuf> = path.into_iter().chain(extra.into_iter().flatten()).collect();
    ["exe", "cmd"].iter().flat_map(|extension| dirs.iter().map(move |dir| dir.join(format!("{program}.{extension}")))).find(|file| file.is_file())
}

/// The arguments that make each CLI answer once, without tools, sessions or the user's settings, so it sees nothing but the prompt.
fn cli_args(dialect: Dialect, model: &str, last_message: &Path) -> Vec<String> {
    let args: Vec<&str> = match dialect {
        Dialect::ClaudeCode => vec!["-p", "--output-format", "json", "--no-session-persistence", "--tools", "", "--setting-sources", "", "--model", model, "--system-prompt", SYSTEM],
        Dialect::Codex => vec!["exec", "--ephemeral", "--ignore-user-config", "--skip-git-repo-check", "--sandbox", "read-only", "--color", "never", "--model", model, "--output-last-message"],
        // Its prompt is appended to what comes on stdin, so it only says to answer what came there.
        Dialect::GeminiCli => vec!["--output-format", "json", "--approval-mode", "plan", "--model", model, "--prompt", "Answer the request above."],
        _ => vec![],
    };
    let mut args: Vec<String> = args.into_iter().map(str::to_owned).collect();
    if dialect == Dialect::Codex {
        args.extend([last_message.display().to_string(), "-".to_owned()]);
    }
    args
}

/// Asks a CLI with the user's own sign-in. It runs in an empty folder; it counts against the user's subscription or quota.
fn ask_cli(source: &Source, model: &str, prompt: &str) -> Result<String, String> {
    let failed = |e: &dyn std::fmt::Display| i18n::f("{} antwortet nicht: {}", &[&source.label, &e]);
    let program = find(source.target).ok_or_else(|| i18n::f("{} wurde nicht gefunden. Installiere die CLI und melde dich dort an.", &[&source.label]))?;
    let folder = std::env::temp_dir().join("paperclipdesk-assistant");
    std::fs::create_dir_all(&folder).map_err(|e| failed(&e))?;
    let last_message = folder.join(format!("answer-{}.txt", uuid::Uuid::new_v4()));
    // Only Claude Code takes the instructions as an argument; the others get them ahead of the prompt.
    let input = if source.dialect == Dialect::ClaudeCode { prompt.to_owned() } else { format!("{SYSTEM}\n\n{prompt}") };
    let (status, out, errors) = run(&program, &cli_args(source.dialect, model, &last_message), &folder, input).map_err(|e| if e.is_empty() { i18n::f("{} hat nicht rechtzeitig geantwortet.", &[&source.label]) } else { failed(&e) })?;
    let reason = |text: &str| if text.trim().is_empty() { errors.trim().to_owned() } else { text.trim().to_owned() };

    let text = if source.dialect == Dialect::Codex {
        let text = std::fs::read_to_string(&last_message).unwrap_or_default();
        let _ = std::fs::remove_file(&last_message);
        if !status.success() {
            return Err(failed(&reason(&text)));
        }
        text
    } else {
        let value: Value = serde_json::from_str(out.trim()).map_err(|_| failed(&reason(&status.to_string())))?;
        if !status.success() || value["is_error"] == true || value["error"].is_object() {
            return Err(failed(&reason(refusal(&value).or(value["result"].as_str()).unwrap_or_default())));
        }
        answer(source.dialect, &value)
    };
    Some(text.trim().to_owned()).filter(|text| !text.is_empty()).ok_or_else(|| i18n::f("{} hat keine Antwort geliefert.", &[&source.label]))
}

/// Runs a program with `input` on stdin and answers with its exit status, stdout and stderr; an empty error means it timed out.
fn run(program: &Path, args: &[String], folder: &Path, input: String) -> Result<(std::process::ExitStatus, String, String), String> {
    let mut child = Command::new(program)
        .args(args)
        .current_dir(folder)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| e.to_string())?;

    // The prompt carries the whole catalog; written while the output is read, neither pipe can fill up and stall.
    let mut stdin = child.stdin.take().expect("piped stdin");
    let writer = std::thread::spawn(move || stdin.write_all(input.as_bytes()));
    let mut stdout = child.stdout.take().expect("piped stdout");
    let reader = std::thread::spawn(move || {
        let mut out = String::new();
        stdout.read_to_string(&mut out).map(|_| out)
    });
    let mut stderr = child.stderr.take().expect("piped stderr");
    let errors = std::thread::spawn(move || {
        let mut out = String::new();
        let _ = stderr.read_to_string(&mut out);
        out
    });

    let started = Instant::now();
    let status = loop {
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            break status;
        }
        if started.elapsed() > TIMEOUT {
            let _ = child.kill();
            let _ = child.wait();
            return Err(String::new());
        }
        std::thread::sleep(Duration::from_millis(200));
    };
    let _ = writer.join();
    let out = reader.join().map_err(|_| "stdout".to_owned())?.map_err(|e| e.to_string())?;
    Ok((status, out, errors.join().unwrap_or_default()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_source_offers_its_default_model() {
        for source in SOURCES {
            assert!(source.models.iter().any(|model| model.id == source.default_model), "{}", source.id);
            assert_eq!(source.dialect.is_cli(), source.key_url.is_none(), "{}", source.id);
        }
    }

    #[test]
    fn an_unknown_source_is_refused() {
        assert!(source("telepathy").is_err());
        assert!(key_url("claude_code").is_err());
        assert!(set_key(Path::new("unused"), "gemini_cli", "key").is_err());
    }

    #[test]
    fn each_dialect_carries_the_prompt_and_the_instructions() {
        let of = |id| body(source(id).unwrap(), "model", "hi");
        assert_eq!(of("groq")["messages"][1]["content"], "hi");
        assert_eq!(of("groq")["messages"][0]["content"], SYSTEM);
        assert_eq!(of("openai")["input"], "hi");
        assert_eq!(of("openai")["instructions"], SYSTEM);
        assert_eq!(of("google")["contents"][0]["parts"][0]["text"], "hi");
        assert_eq!(of("google")["systemInstruction"]["parts"][0]["text"], SYSTEM);
        assert_eq!(of("anthropic")["messages"][0]["content"], "hi");
        assert_eq!(of("anthropic")["system"], SYSTEM);
    }

    #[test]
    fn each_cli_names_the_model_and_codex_writes_its_answer_to_the_file() {
        let file = Path::new("answer.txt");
        for dialect in [Dialect::ClaudeCode, Dialect::Codex, Dialect::GeminiCli] {
            let args = cli_args(dialect, "the-model", file);
            assert!(args.windows(2).any(|pair| pair == ["--model", "the-model"]), "{dialect:?}");
        }
        assert!(cli_args(Dialect::Codex, "m", file).ends_with(&["answer.txt".to_owned(), "-".to_owned()]));
    }

    #[test]
    fn each_dialect_finds_its_answer_and_leaves_thoughts_out() {
        assert_eq!(answer(Dialect::Chat, &json!({ "choices": [{ "message": { "content": " {} " } }] })), "{}");
        let responses = json!({ "output": [{ "type": "reasoning", "content": [] }, { "type": "message", "content": [{ "type": "output_text", "text": "{}" }] }] });
        assert_eq!(answer(Dialect::Responses, &responses), "{}");
        let gemini = json!({ "candidates": [{ "content": { "parts": [{ "text": "hm", "thought": true }, { "text": "{}" }] } }] });
        assert_eq!(answer(Dialect::Gemini, &gemini), "{}");
        let anthropic = json!({ "content": [{ "type": "thinking", "thinking": "hm" }, { "type": "text", "text": "{}" }] });
        assert_eq!(answer(Dialect::Anthropic, &anthropic), "{}");
        assert_eq!(answer(Dialect::ClaudeCode, &json!({ "result": "{}" })), "{}");
        assert_eq!(answer(Dialect::GeminiCli, &json!({ "response": "{}" })), "{}");
        assert_eq!(answer(Dialect::Chat, &json!({ "choices": [] })), "");
    }

    #[test]
    fn a_refusal_is_read_from_each_envelope() {
        assert_eq!(refusal(&json!({ "error": { "message": "bad key" } })), Some("bad key"));
        assert_eq!(refusal(&json!({ "message": "rate limit" })), Some("rate limit"));
        assert_eq!(refusal(&json!({})), None);
    }
}
