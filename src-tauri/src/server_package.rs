use crate::i18n;
use std::cmp::Ordering;
use std::io::{BufRead, BufReader, Read, Seek, SeekFrom, Write};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use base64::Engine;
use minisign_verify::{PublicKey, Signature};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

/// The Paperclip server this build of the app is tested with, as pinned in package.json.
pub const VERSION: &str = env!("PAPERCLIP_SERVER_VERSION");
/// The pinned package's SHA-256; only a release build knows it.
const SHA256: Option<&str> = option_env!("PAPERCLIP_SERVER_SHA256");
/// The public half of the key that signs the list of server versions, from `server-catalog.pub`.
const PUBLIC_KEY: &str = env!("PAPERCLIPDESK_SERVER_CATALOG_PUBKEY");
const RELEASES: &str = "https://github.com/T-AI-Labs/PaperclipStudio/releases/download";
const CATALOG: &str = "server-catalog/server-versions.json";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// A server package the app may download, with the SHA-256 the download must have.
#[derive(Deserialize, Serialize, Clone, Debug, PartialEq)]
pub struct Package {
    pub version: String,
    pub sha256: String,
    /// Paperclip's release notes of this version, signed with the list that carries them.
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Deserialize)]
struct Catalog {
    versions: Vec<Package>,
}

/// Where a version of the server lives once it has been downloaded.
pub fn installed_dir(packages: &Path, version: &str) -> PathBuf {
    packages.join(version)
}

/// The version to run: the one the user chose, unless this build is tested with a newer one. Never an older one, which
/// would not start on a database a newer server has migrated.
pub fn wanted(chosen: Option<&str>) -> String {
    chosen.filter(|chosen| is_newer(chosen, VERSION)).unwrap_or(VERSION).to_owned()
}

pub fn is_newer(version: &str, than: &str) -> bool {
    let parts = |version: &str| version.split('.').map(|part| part.parse::<u64>().unwrap_or(0)).collect::<Vec<_>>();
    parts(version).cmp(&parts(than)) == Ordering::Greater
}

/// A version as Paperclip's releases name them, with nothing in it that leaves a URL or a folder.
pub fn is_version(version: &str) -> bool {
    version.split('.').all(|part| !part.is_empty() && part.chars().all(|c| c.is_ascii_digit()))
}

/// The pinned package, which a release build can fetch without asking GitHub for its checksum.
pub fn pinned_package() -> Option<Package> {
    SHA256.map(|sha256| Package { version: VERSION.to_owned(), sha256: sha256.to_owned(), notes: None })
}

/// The server versions published for the app, from the list signed with the key in `server-catalog.pub`.
pub fn catalog() -> Result<Vec<Package>, String> {
    let failed = |e: &dyn std::fmt::Display| i18n::f("Die Liste der Server-Versionen ließ sich nicht laden: {}", &[&e]);
    let fetch = |path: &str| ureq::get(format!("{RELEASES}/{path}")).call().map_err(|e| failed(&e))?.body_mut().read_to_string().map_err(|e| failed(&e));
    let list = fetch(CATALOG)?;
    verify(&list, &fetch(&format!("{CATALOG}.sig"))?, PUBLIC_KEY)?;
    let catalog: Catalog = serde_json::from_str(&list).map_err(|e| failed(&e))?;
    Ok(catalog.versions.into_iter().filter(|package| is_version(&package.version)).collect())
}

/// Checks a minisign signature the way the updater does: key and signature are base64 of minisign's own text form.
fn verify(data: &str, signature: &str, public_key: &str) -> Result<(), String> {
    let decode = |text: &str| base64::engine::general_purpose::STANDARD.decode(text.trim()).ok().and_then(|bytes| String::from_utf8(bytes).ok());
    let key = decode(public_key).and_then(|key| PublicKey::decode(&key).ok());
    let signature = decode(signature).and_then(|signature| Signature::decode(&signature).ok());
    match (key, signature) {
        (Some(key), Some(signature)) if key.verify(data.as_bytes(), &signature, true).is_ok() => Ok(()),
        _ => Err(i18n::t("Die Liste der Server-Versionen ist nicht richtig signiert.").to_owned()),
    }
}

fn url(version: &str) -> String {
    format!("{RELEASES}/server-v{version}/paperclip-server-{version}-win-x64.zip")
}

/// How far an install is.
pub enum Progress {
    /// Bytes so far and in all.
    Downloading(u64, Option<u64>),
    /// Entries of the archive so far and in all; unpacking takes about as long as the download.
    Unpacking(u64, Option<u64>),
}

/// Downloads the server package, checks it against its checksum and unpacks it; the other versions go afterwards.
/// `cancelled` ends either step early.
pub fn install(packages: &Path, package: &Package, progress: impl Fn(Progress), cancelled: impl Fn() -> bool) -> Result<(), String> {
    let version = &package.version;
    std::fs::create_dir_all(packages).map_err(|e| format!("{}: {e}", packages.display()))?;
    let archive = packages.join(format!("{version}.zip.part"));
    let unpacking = packages.join(format!("{version}.unpacking"));

    let result = download(&url(version), &archive, &PATIENCE, &|done, total| progress(Progress::Downloading(done, total)), &cancelled).and_then(|digest| {
        if !digest.eq_ignore_ascii_case(&package.sha256) {
            return Err(i18n::t("Das heruntergeladene Server-Paket ist beschädigt (Prüfsumme stimmt nicht).").to_string());
        }
        let entries = zip_entries(&archive);
        progress(Progress::Unpacking(0, entries));
        unpack_watching(&archive, &unpacking, &|done| progress(Progress::Unpacking(done, entries)), &cancelled).map_err(|e| i18n::f("Das Server-Paket ließ sich nicht entpacken: {}", &[&e]))?;
        let installed = installed_dir(packages, version);
        // What is there is incomplete, else it would have been started: e.g. the long paths an uninstaller could not delete.
        let _ = std::fs::remove_dir_all(&installed);
        std::fs::rename(&unpacking, &installed).map_err(|e| i18n::f("Das Server-Paket ließ sich nicht entpacken: {}", &[&e]))
    });
    let _ = std::fs::remove_file(&archive);
    let _ = std::fs::remove_dir_all(&unpacking);
    result?;
    remove_other_versions(packages, version);
    Ok(())
}

/// How long one connection may run, and how a download goes on after it ended. A connection to GitHub can fall to a
/// hundredth of what the line gives and stay there until it is replaced, which was seen at 0.2 MB/s on a 6.6 MB/s line;
/// going on where it stopped costs about a second.
struct Patience {
    connection: Duration,
    /// How often the speed is compared with the best so far.
    window: Duration,
    pause: Duration,
    attempts: u32,
}

const PATIENCE: Patience = Patience { connection: Duration::from_secs(60), window: Duration::from_secs(10), pause: Duration::from_secs(2), attempts: 5 };
/// Measured against the download's own best, so a line that is simply slow is left alone.
const CRAWLING: f64 = 0.25;

/// What arrived so far; the checksum covers it, so a new connection only has to go on from `done`.
struct Received {
    file: std::fs::File,
    hasher: Sha256,
    done: u64,
    total: Option<u64>,
    /// The best speed so far, in bytes per second.
    best: f64,
}

fn download(url: &str, archive: &Path, patience: &Patience, progress: &impl Fn(u64, Option<u64>), cancelled: &impl Fn() -> bool) -> Result<String, String> {
    let failed = |e: &dyn std::fmt::Display| i18n::f("Der Paperclip-Server ließ sich nicht herunterladen: {}", &[&e]);
    let agent: ureq::Agent = ureq::Agent::config_builder().timeout_global(Some(patience.connection)).build().into();
    let mut received = Received { file: std::fs::File::create(archive).map_err(|e| failed(&e))?, hasher: Sha256::new(), done: 0, total: None, best: 0.0 };
    let mut fruitless = 0;
    loop {
        let before = received.done;
        let error = match connection(&agent, url, patience.window, &mut received, progress, cancelled) {
            Ok(true) => return Ok(received.hasher.finalize().iter().map(|byte| format!("{byte:02x}")).collect()),
            Ok(false) => None,
            Err(Stop::Cancelled) => return Err(i18n::t("Abgebrochen.").into()),
            Err(Stop::Refused(error)) => return Err(failed(&error)),
            Err(Stop::Broken(error)) => Some(error),
        };
        // Only a connection that brought nothing counts: a long download on a poor line may need many of them.
        fruitless = if received.done > before { 0 } else { fruitless + 1 };
        if fruitless >= patience.attempts {
            return Err(failed(&error.unwrap_or_else(|| i18n::t("Die Verbindung liefert nichts mehr.").to_owned())));
        }
        tracing::info!(done = received.done, error = error.as_deref().unwrap_or("crawling"), "the server package download goes on over a new connection");
        std::thread::sleep(if fruitless > 0 { patience.pause } else { Duration::ZERO });
    }
}

enum Stop {
    Cancelled,
    /// The server said no, which another connection would not change.
    Refused(String),
    Broken(String),
}

fn crawling(best: &mut f64, speed: f64) -> bool {
    *best = best.max(speed);
    speed < *best * CRAWLING
}

/// One connection's worth of the download; `true` when the file is complete, `false` when it ended early or crawls.
fn connection(agent: &ureq::Agent, url: &str, window: Duration, received: &mut Received, progress: &impl Fn(u64, Option<u64>), cancelled: &impl Fn() -> bool) -> Result<bool, Stop> {
    let broken = |e: &dyn std::fmt::Display| Stop::Broken(e.to_string());
    let request = agent.get(url);
    let request = if received.done > 0 { request.header("Range", format!("bytes={}-", received.done)) } else { request };
    let mut response = request.call().map_err(|e| match e {
        ureq::Error::StatusCode(code) if (400..500).contains(&code) => Stop::Refused(e.to_string()),
        e => Stop::Broken(e.to_string()),
    })?;
    let length = response.headers().get("content-length").and_then(|value| value.to_str().ok()).and_then(|value| value.parse::<u64>().ok());
    if response.status() == 206 {
        let from = response.headers().get("content-range").and_then(|value| value.to_str().ok()).and_then(|value| value.strip_prefix("bytes ")?.split('-').next()?.parse::<u64>().ok());
        if from != Some(received.done) {
            return Err(Stop::Broken(format!("content-range starts at {from:?}, not at {}", received.done)));
        }
    } else {
        // A server that ignores the range sends the whole file again.
        received.file.set_len(0).map_err(|e| broken(&e))?;
        received.file.seek(SeekFrom::Start(0)).map_err(|e| broken(&e))?;
        received.hasher = Sha256::new();
        received.done = 0;
        received.total = length;
    }
    let mut reader = response.body_mut().with_config().limit(u64::MAX).reader();
    let mut buffer = vec![0u8; 256 * 1024];
    let (mut measured_at, mut measured) = (Instant::now(), received.done);
    loop {
        if cancelled() {
            return Err(Stop::Cancelled);
        }
        if measured_at.elapsed() >= window {
            if crawling(&mut received.best, (received.done - measured) as f64 / measured_at.elapsed().as_secs_f64()) {
                return Ok(false);
            }
            (measured_at, measured) = (Instant::now(), received.done);
        }
        let read = reader.read(&mut buffer).map_err(|e| broken(&e))?;
        if read == 0 {
            return Ok(received.total.is_none_or(|total| received.done >= total));
        }
        received.hasher.update(&buffer[..read]);
        received.file.write_all(&buffer[..read]).map_err(|e| broken(&e))?;
        received.done += read as u64;
        progress(received.done, received.total);
    }
}

/// Windows' own tar reads zip archives; naming it by path keeps another `tar` on the PATH out of it. The error says only
/// what went wrong, the caller says with what.
pub fn unpack(archive: &Path, target: &Path) -> Result<(), String> {
    unpack_watching(archive, target, &|_| {}, &|| false)
}

/// `unpack` that tells how many entries are out, for which tar names each one on its error output, and can be stopped.
fn unpack_watching(archive: &Path, target: &Path, unpacked: &impl Fn(u64), cancelled: &impl Fn() -> bool) -> Result<(), String> {
    let _ = std::fs::remove_dir_all(target);
    std::fs::create_dir_all(target).map_err(|e| format!("{}: {e}", target.display()))?;
    let tar = PathBuf::from(std::env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into())).join("System32").join("tar.exe");
    let mut child = Command::new(tar).arg("-xvf").arg(archive).arg("-C").arg(target).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::piped()).creation_flags(CREATE_NO_WINDOW).spawn().map_err(|e| e.to_string())?;
    crate::server::join_server_job(&child);
    let names = BufReader::new(child.stderr.take().expect("piped stderr"));
    let mut done = 0;
    for _ in names.split(b'\n') {
        if cancelled() {
            let _ = child.kill();
            let _ = child.wait();
            return Err(i18n::t("Abgebrochen.").into());
        }
        done += 1;
        unpacked(done);
    }
    match child.wait() {
        Ok(status) if status.success() => Ok(()),
        Ok(status) => Err(status.to_string()),
        Err(e) => Err(e.to_string()),
    }
}

/// How many entries a zip archive holds, from its end record; the zip64 one when the plain one's 16 bits do not suffice.
fn zip_entries(archive: &Path) -> Option<u64> {
    const MAX_END_RECORD: u64 = 22 + 65_535;
    let mut file = std::fs::File::open(archive).ok()?;
    let tail = file.metadata().ok()?.len().min(MAX_END_RECORD);
    file.seek(SeekFrom::End(-(tail as i64))).ok()?;
    let mut bytes = vec![0u8; tail as usize];
    file.read_exact(&mut bytes).ok()?;
    let end = bytes.windows(4).rposition(|window| window == b"PK\x05\x06")?;
    let entries = u16::from_le_bytes(bytes.get(end + 10..end + 12)?.try_into().ok()?);
    if entries != u16::MAX {
        return Some(entries.into());
    }
    let locator = bytes.get(end.checked_sub(20)?..end)?;
    if &locator[..4] != b"PK\x06\x07" {
        return None;
    }
    file.seek(SeekFrom::Start(u64::from_le_bytes(locator[8..16].try_into().ok()?))).ok()?;
    let mut record = [0u8; 40];
    file.read_exact(&mut record).ok()?;
    (&record[..4] == b"PK\x06\x06").then(|| u64::from_le_bytes(record[32..40].try_into().expect("eight bytes")))
}

fn remove_other_versions(packages: &Path, keep: &str) {
    for entry in std::fs::read_dir(packages).into_iter().flatten().flatten() {
        if entry.file_name() != keep {
            let _ = if entry.path().is_dir() { std::fs::remove_dir_all(entry.path()) } else { std::fs::remove_file(entry.path()) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_package_is_named_after_its_version() {
        assert!(url("2026.1023.0").ends_with("/server-v2026.1023.0/paperclip-server-2026.1023.0-win-x64.zip"));
        assert_eq!(installed_dir(Path::new(r"C:\data"), "2026.1023.0"), Path::new(r"C:\data").join("2026.1023.0"));
    }

    #[test]
    fn versions_compare_by_their_numbers_and_never_go_back() {
        assert!(is_newer("2026.1023.0", "2026.916.1"));
        assert!(is_newer("2026.1001.1", "2026.1001.0"));
        assert!(!is_newer("2026.1001.0", "2026.1001.0"));
        assert_eq!(wanted(None), VERSION);
        assert_eq!(wanted(Some("2020.1.0")), VERSION);
        assert_eq!(wanted(Some("9999.1.0")), "9999.1.0");
    }

    #[test]
    fn only_plain_version_numbers_are_versions() {
        assert!(is_version("2026.1023.0"));
        for wrong in ["", "2026..0", "2026.1023.0-beta.1", "../2026", "2026/1023", "v2026.1023.0"] {
            assert!(!is_version(wrong), "{wrong}");
        }
    }

    #[test]
    fn the_list_must_carry_a_signature_of_the_catalog_key() {
        // Both made with `tauri signer sign`: one by the key in server-catalog.pub, one by a throwaway key.
        let signed = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVSTE5ZOXNzTmRCTFJ1dlRtVkc5dW9ucFk1MEcwMlZGd3VmK0wxOUs4TUs3MW1qQi9IaldvQm9SRGdMVTNtWHVSTlJ1VE9peTdaQW8vcTdoQ2pKR0t6c3crbWx4c0VUVXdrPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzkyOTkzNjcwCWZpbGU6cmVhbC5qc29uCmUvb0hKNEtzOUYxbERhemJtYVA0RkQ4YkdYRC85Z3RYTmJhbjl2US9zQlhCRlNPUnJYam1PbEVPU05QVXBMeTlMUTBzZ3phdE5UUHFTS3ZEdVBHWURRPT0K";
        let other_key = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVRU0YrSnNJdTA1elNwb2JMeWFMZk9SNmdoL1hMMm9CeHFjbW5pSmptM2gvaGp1Vk9FSFg2TGQrS0cvQ1FFdmVzdERKU1ZYWFQ0R1ZpRmpaenNQK3FrMGZaUlB0c05ZSFFFPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzkyOTkyNjk1CWZpbGU6bGlzdC5qc29uCjZ0MmtjbTZDTmd3ZFo3NTRDd2hqWTdNNVRkQ3JYRGdNS3RqVWprZ2NwbDM3NkM4REEzUmdQa3lOL1haT281M21uY0taMGRsUnN4TFpkZUpGS3BqakFBPT0K";
        let list = r#"{"versions":[{"version":"2026.1023.0","sha256":"ab"}]}"#;
        assert!(verify(list, signed, PUBLIC_KEY).is_ok());
        assert!(verify(&list.replace("ab", "cd"), signed, PUBLIC_KEY).is_err());
        assert!(verify(list, other_key, PUBLIC_KEY).is_err());
        assert!(verify(list, "not base64", PUBLIC_KEY).is_err());
    }

    type Answer = Box<dyn FnOnce(&mut std::net::TcpStream) + Send>;

    /// Answers each connection with what its answer writes, one after the other, and tells what each request asked for.
    fn server(answers: Vec<Answer>) -> (String, std::sync::mpsc::Receiver<String>) {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = format!("http://{}/package.zip", listener.local_addr().unwrap());
        let (sent, requests) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            for answer in answers {
                let (mut stream, request) = loop {
                    let Ok((mut stream, _)) = listener.accept() else { return };
                    let mut request = Vec::new();
                    let mut byte = [0u8; 1];
                    while !request.ends_with(b"\r\n\r\n") && stream.read(&mut byte).unwrap_or(0) == 1 {
                        request.push(byte[0]);
                    }
                    // Another test's search for a free port walks over the ports beside its own and only connects.
                    if request.starts_with(b"GET ") {
                        break (stream, request);
                    }
                };
                let _ = sent.send(String::from_utf8_lossy(&request).to_lowercase());
                // Beside the others: a stalling answer must not keep the next connection waiting.
                std::thread::spawn(move || answer(&mut stream));
            }
        });
        (address, requests)
    }

    fn fetch(address: &str, connection: Duration) -> (Result<String, String>, Vec<u8>) {
        let archive = std::env::temp_dir().join(format!("paperclipdesk-download-{}", uuid::Uuid::new_v4()));
        let patience = Patience { connection, window: Duration::from_secs(60), pause: Duration::from_millis(10), attempts: 3 };
        let result = download(address, &archive, &patience, &|_, _| {}, &|| false);
        let bytes = std::fs::read(&archive).unwrap_or_default();
        let _ = std::fs::remove_file(&archive);
        (result, bytes)
    }

    fn digest(data: &[u8]) -> String {
        Sha256::digest(data).iter().map(|byte| format!("{byte:02x}")).collect()
    }

    const DATA: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";

    fn partial(from: usize) -> String {
        format!("HTTP/1.1 206 Partial Content\r\ncontent-length: {}\r\ncontent-range: bytes {from}-{}/{}\r\nconnection: close\r\n\r\n", DATA.len() - from, DATA.len() - 1, DATA.len())
    }

    fn whole() -> String {
        format!("HTTP/1.1 200 OK\r\ncontent-length: {}\r\nconnection: close\r\n\r\n", DATA.len())
    }

    #[test]
    fn a_broken_connection_goes_on_where_it_stopped() {
        let (address, requests) = server(vec![
            Box::new(|stream| {
                let _ = stream.write_all(whole().as_bytes());
                let _ = stream.write_all(&DATA[..10]);
            }),
            Box::new(|stream| {
                let _ = stream.write_all(partial(10).as_bytes());
                let _ = stream.write_all(&DATA[10..]);
            }),
        ]);
        let (result, bytes) = fetch(&address, Duration::from_secs(5));
        assert_eq!(result.as_deref(), Ok(digest(DATA).as_str()));
        assert_eq!(bytes, DATA);
        assert!(!requests.recv().unwrap().contains("range:"));
        assert!(requests.recv().unwrap().contains("range: bytes=10-"));
    }

    #[test]
    fn a_connection_that_stalls_is_replaced() {
        let (address, requests) = server(vec![
            Box::new(|stream| {
                let _ = stream.write_all(whole().as_bytes());
                let _ = stream.write_all(&DATA[..10]);
                let _ = stream.flush();
                std::thread::sleep(Duration::from_secs(8));
            }),
            Box::new(|stream| {
                let _ = stream.write_all(partial(10).as_bytes());
                let _ = stream.write_all(&DATA[10..]);
            }),
        ]);
        let started = std::time::Instant::now();
        let (result, bytes) = fetch(&address, Duration::from_secs(1));
        assert_eq!(result.as_deref(), Ok(digest(DATA).as_str()));
        assert_eq!(bytes, DATA);
        assert!(started.elapsed() < Duration::from_secs(7), "{:?}", started.elapsed());
        assert!(requests.recv().is_ok());
    }

    fn temporary(name: &str) -> PathBuf {
        let folder = std::env::temp_dir().join(format!("paperclipdesk-{name}-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&folder).unwrap();
        folder
    }

    #[test]
    fn the_entries_of_an_archive_are_read_from_its_end() {
        let folder = temporary("zip");
        let archive = folder.join("plain.zip");
        let mut plain = b"something first".to_vec();
        plain.extend_from_slice(b"PK\x05\x06\0\0\0\0\x07\0\x07\0\0\0\0\0\0\0\0\0\x03\0abc");
        std::fs::write(&archive, plain).unwrap();
        assert_eq!(zip_entries(&archive), Some(7));

        let archive = folder.join("large.zip");
        let mut large = b"before".to_vec();
        let at = large.len() as u64;
        large.extend_from_slice(b"PK\x06\x06");
        large.extend_from_slice(&[0; 28]);
        large.extend_from_slice(&94_004u64.to_le_bytes());
        large.extend_from_slice(&[0; 16]);
        large.extend_from_slice(b"PK\x06\x07\0\0\0\0");
        large.extend_from_slice(&at.to_le_bytes());
        large.extend_from_slice(&[1, 0, 0, 0]);
        large.extend_from_slice(b"PK\x05\x06\0\0\0\0\xff\xff\xff\xff\0\0\0\0\0\0\0\0\0\0");
        std::fs::write(&archive, large).unwrap();
        assert_eq!(zip_entries(&archive), Some(94_004));

        let archive = folder.join("none.zip");
        std::fs::write(&archive, "not an archive").unwrap();
        assert_eq!(zip_entries(&archive), None);
        std::fs::remove_dir_all(&folder).unwrap();
    }

    /// A real archive, made by the same tar that unpacks it.
    fn real_archive(folder: &Path, files: usize) -> PathBuf {
        let source = folder.join("source");
        std::fs::create_dir_all(&source).unwrap();
        for index in 0..files {
            std::fs::write(source.join(format!("{index}.txt")), "x").unwrap();
        }
        let archive = folder.join("real.zip");
        assert!(Command::new("tar").arg("-a").arg("-cf").arg(&archive).arg("-C").arg(&source).arg(".").status().unwrap().success());
        archive
    }

    #[test]
    fn unpacking_counts_every_entry_of_the_archive() {
        let folder = temporary("unpack");
        let archive = real_archive(&folder, 40);
        let target = folder.join("target");
        let counted = std::sync::atomic::AtomicU64::new(0);
        unpack_watching(&archive, &target, &|done| counted.store(done, std::sync::atomic::Ordering::SeqCst), &|| false).unwrap();
        assert!(target.join("39.txt").is_file());
        assert_eq!(Some(counted.into_inner()), zip_entries(&archive));
        std::fs::remove_dir_all(&folder).unwrap();
    }

    #[test]
    fn unpacking_stops_when_cancelled() {
        let folder = temporary("unpack-cancel");
        let archive = real_archive(&folder, 40);
        let result = unpack_watching(&archive, &folder.join("target"), &|_| {}, &|| true);
        assert_eq!(result, Err("Abgebrochen.".to_owned()));
        std::fs::remove_dir_all(&folder).unwrap();
    }

    /// Sends `burst` bytes of `data` at once and the rest as a trickle, for as long as the other side reads.
    fn burst_then_trickle(stream: &mut std::net::TcpStream, data: &[u8], burst: usize) {
        let _ = stream.write_all(whole_of(data).as_bytes());
        let _ = stream.write_all(&data[..burst]);
        for byte in &data[burst..] {
            if stream.write_all(&[*byte]).is_err() {
                return;
            }
            std::thread::sleep(Duration::from_millis(40));
        }
    }

    fn whole_of(data: &[u8]) -> String {
        format!("HTTP/1.1 200 OK\r\ncontent-length: {}\r\nconnection: close\r\n\r\n", data.len())
    }

    fn fetch_watching_speed(address: &str, window: Duration) -> (Result<String, String>, Vec<u8>) {
        let archive = std::env::temp_dir().join(format!("paperclipdesk-download-{}", uuid::Uuid::new_v4()));
        let patience = Patience { connection: Duration::from_secs(20), window, pause: Duration::from_millis(10), attempts: 3 };
        let result = download(address, &archive, &patience, &|_, _| {}, &|| false);
        let bytes = std::fs::read(&archive).unwrap_or_default();
        let _ = std::fs::remove_file(&archive);
        (result, bytes)
    }

    #[test]
    fn a_connection_that_crawls_is_replaced_long_before_it_would_end() {
        let data: Vec<u8> = (0..400_000u32).map(|i| i as u8).collect();
        let (first, second, expected) = (data.clone(), data.clone(), data.clone());
        let (address, requests) = server(vec![
            Box::new(move |stream| burst_then_trickle(stream, &first, 300_000)),
            Box::new(move |stream| {
                let _ = stream.write_all(whole_of(&second).as_bytes());
                let _ = stream.write_all(&second);
            }),
        ]);
        let started = Instant::now();
        let (result, bytes) = fetch_watching_speed(&address, Duration::from_millis(250));
        assert_eq!(result.as_deref(), Ok(digest(&expected).as_str()));
        assert_eq!(bytes, expected);
        // The trickle alone would take over an hour.
        assert!(started.elapsed() < Duration::from_secs(5), "{:?}", started.elapsed());
        assert!(!requests.recv().unwrap().contains("range:"));
        assert!(requests.recv().unwrap().contains("range: bytes="));
    }

    #[test]
    fn only_a_fall_from_the_download_s_own_best_counts_as_crawling() {
        let run = |speeds: &[f64]| {
            let mut best = 0.0;
            speeds.iter().map(|speed| crawling(&mut best, *speed)).collect::<Vec<_>>()
        };
        // The fall that was measured on a 6.6 MB/s line, and the recovery after it.
        assert_eq!(run(&[6.6e6, 6.7e6, 0.18e6, 6.5e6]), [false, false, true, false]);
        // A slow line is steady at any speed, and its ups and downs are no fall.
        assert_eq!(run(&[0.2e6, 0.18e6, 0.21e6, 0.1e6]), [false, false, false, false]);
    }

    #[test]
    fn a_server_that_ignores_the_range_starts_the_file_over() {
        let (address, _requests) = server(vec![
            Box::new(|stream| {
                let _ = stream.write_all(whole().as_bytes());
                let _ = stream.write_all(&DATA[..10]);
            }),
            Box::new(|stream| {
                let _ = stream.write_all(whole().as_bytes());
                let _ = stream.write_all(DATA);
            }),
        ]);
        let (result, bytes) = fetch(&address, Duration::from_secs(5));
        assert_eq!(result.as_deref(), Ok(digest(DATA).as_str()));
        assert_eq!(bytes, DATA);
    }

    #[test]
    fn a_missing_package_is_not_asked_for_again() {
        let (address, requests) = server(vec![Box::new(|stream| {
            let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\ncontent-length: 0\r\nconnection: close\r\n\r\n");
        })]);
        assert!(fetch(&address, Duration::from_secs(5)).0.is_err());
        assert!(requests.recv().is_ok());
        assert!(requests.try_recv().is_err());
    }

    #[test]
    fn a_range_answered_from_elsewhere_is_not_appended() {
        let wrong = format!("HTTP/1.1 206 Partial Content\r\ncontent-length: 5\r\ncontent-range: bytes 3-7/{}\r\nconnection: close\r\n\r\n34567", DATA.len());
        let answers: Vec<Answer> = vec![
            Box::new(|stream| {
                let _ = stream.write_all(whole().as_bytes());
                let _ = stream.write_all(&DATA[..10]);
            }),
            Box::new(move |stream| {
                let _ = stream.write_all(wrong.as_bytes());
            }),
            Box::new(|stream| {
                let _ = stream.write_all(partial(10).as_bytes());
                let _ = stream.write_all(&DATA[10..]);
            }),
        ];
        let (address, _requests) = server(answers);
        let (result, bytes) = fetch(&address, Duration::from_secs(5));
        assert_eq!(result.as_deref(), Ok(digest(DATA).as_str()));
        assert_eq!(bytes, DATA);
    }

    #[test]
    fn a_connection_that_brings_nothing_ends_the_download_after_some_attempts() {
        let silent = || -> Answer { Box::new(|stream| {
                let _ = stream.write_all(b"HTTP/1.1 500 Oops\r\ncontent-length: 0\r\nconnection: close\r\n\r\n");
            }) };
        let (address, requests) = server(vec![silent(), silent(), silent(), silent()]);
        assert!(fetch(&address, Duration::from_secs(5)).0.is_err());
        for _ in 0..3 {
            assert!(requests.recv().is_ok());
        }
        assert!(requests.try_recv().is_err());
    }

    #[test]
    fn other_versions_are_removed_after_an_install() {
        let packages = std::env::temp_dir().join(format!("paperclipdesk-packages-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(packages.join("2020.1.0").join("server")).unwrap();
        std::fs::create_dir_all(installed_dir(&packages, VERSION)).unwrap();
        std::fs::write(packages.join("old.zip.part"), "x").unwrap();
        remove_other_versions(&packages, VERSION);
        assert_eq!(std::fs::read_dir(&packages).unwrap().count(), 1);
        assert!(installed_dir(&packages, VERSION).is_dir());
        std::fs::remove_dir_all(&packages).unwrap();
    }
}
