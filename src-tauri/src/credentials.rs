//! Secrets the user hands the app, kept in the Windows credential store under a name of this app's data folder, so a
//! test run with its own folder never sees the real ones.

use std::path::Path;

use windows_sys::Win32::Security::Credentials::{CRED_PERSIST_LOCAL_MACHINE, CRED_TYPE_GENERIC, CREDENTIALW, CredDeleteW, CredFree, CredReadW, CredWriteW};

fn target(user_data: &Path, name: &str) -> Vec<u16> {
    format!("PaperclipDesk:{name}:{}", user_data.display()).encode_utf16().chain([0]).collect()
}

pub fn read(user_data: &Path, name: &str) -> Option<String> {
    let target = target(user_data, name);
    let mut credential: *mut CREDENTIALW = std::ptr::null_mut();
    unsafe {
        if CredReadW(target.as_ptr(), CRED_TYPE_GENERIC, 0, &mut credential) == 0 {
            return None;
        }
        let blob = std::slice::from_raw_parts((*credential).CredentialBlob, (*credential).CredentialBlobSize as usize);
        let secret = String::from_utf8(blob.to_vec()).ok();
        CredFree(credential.cast());
        secret.filter(|secret| !secret.is_empty())
    }
}

/// Stores the secret, or removes it when `secret` is empty.
pub fn write(user_data: &Path, name: &str, secret: &str) -> Result<(), String> {
    let mut target = target(user_data, name);
    if secret.trim().is_empty() {
        unsafe { CredDeleteW(target.as_ptr(), CRED_TYPE_GENERIC, 0) };
        return Ok(());
    }
    let mut blob = secret.trim().as_bytes().to_vec();
    let mut credential: CREDENTIALW = unsafe { std::mem::zeroed() };
    credential.Type = CRED_TYPE_GENERIC;
    credential.TargetName = target.as_mut_ptr();
    credential.CredentialBlobSize = blob.len() as u32;
    credential.CredentialBlob = blob.as_mut_ptr();
    credential.Persist = CRED_PERSIST_LOCAL_MACHINE;
    if unsafe { CredWriteW(&credential, 0) } == 0 {
        return Err(std::io::Error::last_os_error().to_string());
    }
    Ok(())
}
