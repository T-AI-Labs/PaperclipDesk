use std::io::{Read, Write};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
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
    /// OpenAI's `chat/completions`, which Groq and Mistral speak too.
    Chat,
    /// OpenAI's `responses`, the only API its newest models are documented for.
    Responses,
    Gemini,
    Anthropic,
}

/// Where the assistant's answers come from.
#[derive(Debug)]
pub struct Source {
    id: &'static str,
    label: &'static str,
    dialect: Dialect,
    /// Gemini names the model in the path, at `{model}`.
    endpoint: &'static str,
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

/// The sources the settings offer, in their order: the subscription without a key first, then the providers with a free key.
pub const SOURCES: &[Source] = &[
    Source { id: "claude_code", label: "Claude Code", dialect: Dialect::ClaudeCode, endpoint: "", models: CLAUDE_MODELS, default_model: "claude-sonnet-5-5", key_url: None, free_key: false },
    Source {
        id: "google",
        label: "Google AI",
        dialect: Dialect::Gemini,
        endpoint: "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        models: &[
            Model { id: "gemini-4-carbon", label: "Gemini 4 Carbon", free: false },
            Model { id: "gemini-4-neon", label: "Gemini 4 Neon", free: false },
            Model { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen", free: true },
            Model { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", free: true },
            Model { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", free: true },
        ],
        default_model: "gemini-3.8-flash",
        key_url: Some("https://aistudio.google.com/api-keys"),
        free_key: true,
    },
    Source {
        id: "groq",
        label: "Groq",
        dialect: Dialect::Chat,
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        models: &[Model { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B", free: true }, Model { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B", free: true }],
        default_model: "openai/gpt-oss-120b",
        key_url: Some("https://console.groq.com/keys"),
        free_key: true,
    },
    Source {
        id: "openai",
        label: "OpenAI",
        dialect: Dialect::Responses,
        endpoint: "https://api.openai.com/v1/responses",
        models: &[
            Model { id: "gpt-6.2-astra", label: "GPT-6.2 Astra", free: false },
            Model { id: "gpt-6.2-sol", label: "GPT-6.2 Sol", free: false },
            Model { id: "gpt-6.1-terra", label: "GPT-6.1 Terra", free: false },
            Model { id: "gpt-6-luna", label: "GPT-6 Luna", free: false },
        ],
        default_model: "gpt-6.2-sol",
        key_url: Some("https://platform.openai.com/api-keys"),
        free_key: false,
    },
    Source {
        id: "anthropic",
        label: "Anthropic",
        dialect: Dialect::Anthropic,
        endpoint: "https://api.anthropic.com/v1/messages",
        models: CLAUDE_MODELS,
        default_model: "claude-sonnet-5-5",
        key_url: Some("https://console.anthropic.com/settings/keys"),
        free_key: false,
    },
    Source {
        id: "mistral",
        label: "Mistral",
        dialect: Dialect::Chat,
        endpoint: "https://api.mistral.ai/v1/chat/completions",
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
    /// Claude Code is installed, or the provider's key is stored.
    ready: bool,
}

pub fn sources(user_data: &Path) -> Vec<SourceInfo> {
    SOURCES
        .iter()
        .map(|source| {
            let needs_key = source.dialect != Dialect::ClaudeCode;
            let ready = if needs_key { crate::credentials::read(user_data, &key_name(source.id)).is_some() } else { find().is_some() };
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
    if source.dialect == Dialect::ClaudeCode {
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
    if source.dialect == Dialect::ClaudeCode {
        let claude = find().ok_or_else(|| i18n::t("Claude Code wurde nicht gefunden. Installiere es und melde dich mit deinem Claude-Abo an.").to_owned())?;
        return ask_claude_code(&claude, model, prompt);
    }
    let key = crate::credentials::read(user_data, &key_name(source.id)).ok_or_else(|| i18n::f("Für {} ist kein API-Schlüssel gespeichert.", &[&source.label]))?;
    ask_provider(source, &key, model, prompt)
}

fn body(source: &Source, model: &str, prompt: &str) -> Value {
    match source.dialect {
        Dialect::ClaudeCode => Value::Null,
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
        Dialect::ClaudeCode => String::new(),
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
    let request = agent.post(source.endpoint.replace("{model}", model)).header("User-Agent", "PaperclipStudio");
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

/// The Claude Code CLI of this machine, as its native installer puts it: on the PATH or in ~/.local/bin.
pub fn find() -> Option<PathBuf> {
    let path = std::env::var_os("PATH").map(|path| std::env::split_paths(&path).collect::<Vec<_>>()).unwrap_or_default();
    path.into_iter().chain(dirs::home_dir().map(|home| home.join(".local").join("bin"))).map(|dir| dir.join("claude.exe")).find(|exe| exe.is_file())
}

#[derive(Deserialize)]
struct Answer {
    #[serde(default)]
    is_error: bool,
    #[serde(default)]
    result: String,
}

/// Asks Claude through the user's signed-in Claude Code and returns its answer. It runs without tools, without the user's
/// settings and hooks, and in an empty folder, so it sees nothing but the prompt; it counts against the user's subscription.
fn ask_claude_code(claude: &Path, model: &str, prompt: &str) -> Result<String, String> {
    let failed = |e: &dyn std::fmt::Display| i18n::f("Claude Code antwortet nicht: {}", &[&e]);
    let folder = std::env::temp_dir().join("paperclipdesk-assistant");
    std::fs::create_dir_all(&folder).map_err(|e| failed(&e))?;
    let mut child = Command::new(claude)
        .args(["-p", "--output-format", "json", "--no-session-persistence", "--tools", "", "--setting-sources", "", "--model", model, "--system-prompt", SYSTEM])
        .current_dir(&folder)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| failed(&e))?;

    // The prompt carries the whole catalog; written while the output is read, neither pipe can fill up and stall.
    let mut stdin = child.stdin.take().expect("piped stdin");
    let prompt = prompt.to_owned();
    let writer = std::thread::spawn(move || stdin.write_all(prompt.as_bytes()));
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
        if let Some(status) = child.try_wait().map_err(|e| failed(&e))? {
            break status;
        }
        if started.elapsed() > TIMEOUT {
            let _ = child.kill();
            let _ = child.wait();
            return Err(i18n::t("Claude Code hat nicht rechtzeitig geantwortet.").to_owned());
        }
        std::thread::sleep(Duration::from_millis(200));
    };
    let _ = writer.join();
    let out = reader.join().map_err(|_| failed(&"stdout"))?.map_err(|e| failed(&e))?;
    let errors = errors.join().unwrap_or_default();
    let answer: Answer = serde_json::from_str(out.trim()).map_err(|_| failed(&if errors.trim().is_empty() { status.to_string() } else { errors.trim().to_owned() }))?;
    if answer.is_error || !status.success() {
        return Err(failed(&if answer.result.is_empty() { errors.trim().to_owned() } else { answer.result }));
    }
    Ok(answer.result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_source_offers_its_default_model() {
        for source in SOURCES {
            assert!(source.models.iter().any(|model| model.id == source.default_model), "{}", source.id);
            assert_eq!(source.dialect == Dialect::ClaudeCode, source.key_url.is_none(), "{}", source.id);
        }
    }

    #[test]
    fn an_unknown_source_is_refused() {
        assert!(source("telepathy").is_err());
        assert!(key_url("claude_code").is_err());
        assert!(set_key(Path::new("unused"), "claude_code", "key").is_err());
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
    fn each_dialect_finds_its_answer_and_leaves_thoughts_out() {
        assert_eq!(answer(Dialect::Chat, &json!({ "choices": [{ "message": { "content": " {} " } }] })), "{}");
        let responses = json!({ "output": [{ "type": "reasoning", "content": [] }, { "type": "message", "content": [{ "type": "output_text", "text": "{}" }] }] });
        assert_eq!(answer(Dialect::Responses, &responses), "{}");
        let gemini = json!({ "candidates": [{ "content": { "parts": [{ "text": "hm", "thought": true }, { "text": "{}" }] } }] });
        assert_eq!(answer(Dialect::Gemini, &gemini), "{}");
        let anthropic = json!({ "content": [{ "type": "thinking", "thinking": "hm" }, { "type": "text", "text": "{}" }] });
        assert_eq!(answer(Dialect::Anthropic, &anthropic), "{}");
        assert_eq!(answer(Dialect::Chat, &json!({ "choices": [] })), "");
    }

    /// Answers one request on a local port as a provider would and hands back what arrived: head and body.
    fn provider(status: u16, reply: Value) -> (String, std::thread::JoinHandle<(String, Value)>) {
        use std::io::BufRead;
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        let handle = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut reader = std::io::BufReader::new(stream.try_clone().unwrap());
            let mut head = String::new();
            loop {
                let mut line = String::new();
                reader.read_line(&mut line).unwrap();
                if line.trim().is_empty() {
                    break;
                }
                head.push_str(&line.to_ascii_lowercase());
            }
            let length = head.lines().find_map(|line| line.strip_prefix("content-length:")).map_or(0, |value| value.trim().parse().unwrap());
            let mut body = vec![0; length];
            reader.read_exact(&mut body).unwrap();
            let text = reply.to_string();
            write!(stream, "HTTP/1.1 {status} X\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{text}", text.len()).unwrap();
            (head, serde_json::from_slice(&body).unwrap())
        });
        (url, handle)
    }

    fn local(of: &str, url: &str, path: &str) -> Source {
        let known = source(of).unwrap();
        Source { endpoint: Box::leak(format!("{url}{path}").into_boxed_str()), ..*known }
    }

    #[test]
    fn each_provider_gets_its_key_model_and_prompt_and_its_answer_is_read() {
        let cases = [
            ("groq", "/chat", json!({ "choices": [{ "message": { "content": "{\"ok\":1}" } }] }), "authorization: bearer the-key"),
            ("openai", "/responses", json!({ "output": [{ "type": "message", "content": [{ "type": "output_text", "text": "{\"ok\":1}" }] }] }), "authorization: bearer the-key"),
            ("google", "/models/{model}:generateContent", json!({ "candidates": [{ "content": { "parts": [{ "text": "{\"ok\":1}" }] } }] }), "x-goog-api-key: the-key"),
            ("anthropic", "/messages", json!({ "content": [{ "type": "text", "text": "{\"ok\":1}" }] }), "x-api-key: the-key"),
        ];
        for (id, path, reply, auth) in cases {
            let (url, request) = provider(200, reply);
            let source = local(id, &url, path);
            assert_eq!(ask_provider(&source, "the-key", source.default_model, "the prompt").unwrap(), "{\"ok\":1}", "{id}");
            let (head, body) = request.join().unwrap();
            assert!(head.contains(auth), "{id}: {head}");
            assert!(body.to_string().contains("the prompt"), "{id}");
            if id == "google" {
                assert!(head.contains(&format!("/models/{}:generatecontent", source.default_model)), "{head}");
            } else {
                assert_eq!(body["model"], source.default_model, "{id}");
            }
        }
    }

    #[test]
    fn a_refusal_names_the_provider_and_never_the_key() {
        let (url, request) = provider(401, json!({ "error": { "message": "Invalid key sk-secret-1" } }));
        let error = ask_provider(&local("openai", &url, "/responses"), "sk-secret-1", "gpt-6.2-sol", "hi").unwrap_err();
        request.join().unwrap();
        assert!(error.contains("OpenAI") && error.contains("Invalid key ***") && !error.contains("sk-secret-1"), "{error}");

        let (url, request) = provider(200, json!({ "choices": [] }));
        assert!(ask_provider(&local("mistral", &url, "/chat"), "key", "mistral-large-4-0", "hi").is_err());
        request.join().unwrap();
    }

    #[test]
    fn a_refusal_is_read_from_each_envelope() {
        assert_eq!(refusal(&json!({ "error": { "message": "bad key" } })), Some("bad key"));
        assert_eq!(refusal(&json!({ "message": "rate limit" })), Some("rate limit"));
        assert_eq!(refusal(&json!({})), None);
    }
}
