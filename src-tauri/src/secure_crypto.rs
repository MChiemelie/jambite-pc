//! DPAPI encryption at rest for every value in `secure_store`.
//!
//! The on-disk format is `ENC1:<base64(CryptProtectData blob)>`. The marker
//! makes encrypted values distinguishable from legacy plaintext rows so they
//! can be migrated transparently on read (see `secure_store`). DPAPI is bound
//! to the current Windows user/machine, so a copied database is useless on
//! another profile. `CRYPTPROTECT_UI_FORBIDDEN` makes the API fail closed
//! instead of ever showing a UI prompt.

use base64::{engine::general_purpose::STANDARD, Engine as _};

pub const ENVELOPE_PREFIX: &str = "ENC1:";

#[cfg(windows)]
mod platform {
    use windows::core::PCWSTR;
    use windows::Win32::Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    // `LocalFree` lives in Win32_System_Memory; declare just that one symbol
    // here to keep the `windows` crate features to the required minimum.
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn LocalFree(hmem: *mut core::ffi::c_void) -> *mut core::ffi::c_void;
    }

    fn copy_out_and_free(blob: &CRYPT_INTEGER_BLOB) -> Result<Vec<u8>, String> {
        if blob.pbData.is_null() || blob.cbData == 0 {
            return Err("DPAPI returned an empty blob".to_string());
        }
        let len = blob.cbData as usize;
        let mut out = vec![0u8; len];
        // SAFETY: DPAPI allocated `cbData` readable bytes at `pbData`.
        unsafe {
            std::ptr::copy_nonoverlapping(blob.pbData, out.as_mut_ptr(), len);
            // Plaintext may be in this buffer (unprotect); scrub before free.
            std::ptr::write_bytes(blob.pbData, 0, len);
            LocalFree(blob.pbData as *mut core::ffi::c_void);
        }
        Ok(out)
    }

    pub(super) fn protect(bytes: &[u8]) -> Result<Vec<u8>, String> {
        if bytes.is_empty() || bytes.len() > u32::MAX as usize {
            return Err("DPAPI input has an invalid length".to_string());
        }
        // SAFETY: `input` points at `bytes.len()` valid bytes; `output` is a
        // zeroed OUT parameter that DPAPI allocates and we always free.
        unsafe {
            let input = CRYPT_INTEGER_BLOB {
                cbData: bytes.len() as u32,
                pbData: bytes.as_ptr() as *mut u8,
            };
            let mut output = CRYPT_INTEGER_BLOB::default();
            let result = CryptProtectData(
                &input,
                PCWSTR::null(),
                None,
                None,
                None,
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            );
            if let Err(error) = result {
                // Do not include the value or any DPAPI detail that could
                // leak key material into logs.
                let _ = error;
                return Err("DPAPI encryption failed".to_string());
            }
            copy_out_and_free(&output)
        }
    }

    pub(super) fn unprotect(blob: &[u8]) -> Result<Vec<u8>, String> {
        if blob.is_empty() || blob.len() > u32::MAX as usize {
            return Err("DPAPI input has an invalid length".to_string());
        }
        // SAFETY: `input` points at `blob.len()` valid bytes; `output` is a
        // zeroed OUT parameter that DPAPI allocates and we always free.
        unsafe {
            let input = CRYPT_INTEGER_BLOB {
                cbData: blob.len() as usize as u32,
                pbData: blob.as_ptr() as *mut u8,
            };
            let mut output = CRYPT_INTEGER_BLOB::default();
            let result = CryptUnprotectData(
                &input,
                None,
                None,
                None,
                None,
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            );
            if let Err(error) = result {
                let _ = error;
                return Err("DPAPI decryption failed".to_string());
            }
            let plaintext = copy_out_and_free(&output)?;
            Ok(plaintext)
        }
    }
}

#[cfg(not(windows))]
mod platform {
    pub(super) fn protect(_bytes: &[u8]) -> Result<Vec<u8>, String> {
        Err("DPAPI is only available on Windows".to_string())
    }

    pub(super) fn unprotect(_blob: &[u8]) -> Result<Vec<u8>, String> {
        Err("DPAPI is only available on Windows".to_string())
    }
}

/// Encrypts a UTF-8 value with Windows DPAPI. Fails closed on every error.
/// A leading format marker keeps empty values valid and rejects foreign blobs.
pub fn encrypt(value: &str) -> Result<Vec<u8>, String> {
    let mut payload = Vec::with_capacity(value.len() + 1);
    payload.push(0x01);
    payload.extend_from_slice(value.as_bytes());
    platform::protect(&payload)
}

/// Decrypts a DPAPI blob back into a UTF-8 string. Fails closed on every error.
pub fn decrypt(blob: &[u8]) -> Result<String, String> {
    let payload = platform::unprotect(blob)?;
    match payload.split_first() {
        Some((0x01, value)) => {
            String::from_utf8(value.to_vec()).map_err(|_| "DPAPI plaintext was not UTF-8".to_string())
        }
        _ => Err("DPAPI plaintext has an unexpected format".to_string()),
    }
}

/// Wraps a plaintext value into the `ENC1:<base64>` SQLite envelope.
pub fn seal(value: &str) -> Result<String, String> {
    Ok(format!(
        "{ENVELOPE_PREFIX}{}",
        STANDARD.encode(encrypt(value)?)
    ))
}

/// Opens an `ENC1:` envelope (the prefix is checked by the caller).
pub fn open(encoded: &str) -> Result<String, String> {
    let blob = STANDARD
        .decode(encoded)
        .map_err(|_| "Secure store value is not valid base64".to_string())?;
    decrypt(&blob)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[cfg(windows)]
    fn dpapi_round_trip() {
        let secret = "s3cr3t-with-unicode-β";
        let blob = encrypt(secret).expect("encrypt");
        assert!(!blob.is_empty());
        assert_ne!(blob, secret.as_bytes());
        assert_eq!(decrypt(&blob).expect("decrypt"), secret);
    }

    #[test]
    #[cfg(windows)]
    fn dpapi_rejects_tampered_blob() {
        let mut blob = encrypt("secret").expect("encrypt");
        let last = blob.len() - 1;
        blob[last] ^= 0xff;
        assert!(decrypt(&blob).is_err());
    }

    #[test]
    #[cfg(windows)]
    fn dpapi_handles_empty_value() {
        let sealed = seal("").expect("seal empty");
        let encoded = &sealed[ENVELOPE_PREFIX.len()..];
        assert_eq!(open(encoded).expect("open empty"), "");
    }

    #[test]
    #[cfg(windows)]
    fn envelope_round_trip() {
        let sealed = seal("cookie=abc123").expect("seal");
        assert!(sealed.starts_with(ENVELOPE_PREFIX));
        let encoded = &sealed[ENVELOPE_PREFIX.len()..];
        assert_eq!(open(encoded).expect("open"), "cookie=abc123");
    }

    #[test]
    #[cfg(not(windows))]
    fn dpapi_unavailable_off_windows() {
        assert!(encrypt("x").is_err());
        assert!(decrypt(&[1, 2, 3]).is_err());
    }
}
