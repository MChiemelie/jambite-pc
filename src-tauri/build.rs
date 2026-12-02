use std::path::Path;

fn main() {
    if std::env::var_os("GOOGLE_DESKTOP_CLIENT_SECRET").is_none() {
        if let Ok(contents) = std::fs::read_to_string(Path::new("../.env")) {
            for line in contents.lines() {
                if let Some(value) = line.trim().strip_prefix("GOOGLE_DESKTOP_CLIENT_SECRET=") {
                    println!(
                        "cargo:rustc-env=GOOGLE_DESKTOP_CLIENT_SECRET={}",
                        value.trim()
                    );
                    break;
                }
            }
        }
    }
    println!("cargo:rerun-if-changed=../.env");
    println!("cargo:rerun-if-env-changed=GOOGLE_DESKTOP_CLIENT_SECRET");
    tauri_build::build();
}
