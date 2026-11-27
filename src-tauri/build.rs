fn main() {
    tauri_build::build();

    let env_path = std::path::Path::new("../.env");
    println!("cargo:rerun-if-changed={}", env_path.display());

    if let Ok(contents) = std::fs::read_to_string(env_path) {
        for line in contents.lines() {
            if let Some((key, value)) = line.split_once('=') {
                let key = key.trim();
                let value = value.trim();
                if !key.starts_with('#') && !key.is_empty() {
                    println!("cargo:rustc-env={}={}", key, value);
                }
            }
        }
    }
}
