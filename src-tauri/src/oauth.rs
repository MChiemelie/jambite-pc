//! Temporary loopback OAuth receiver for Google sign-in.
//!
//! The desktop app cannot use Better Auth's redirect flow: the OAuth `state`
//! cookie is planted by the backend in the system browser, and the post-login
//! session cookie has to be smuggled back through a deep link. That proxy
//! endpoint is unreliable, so instead the app runs a short-lived HTTP server on
//! `127.0.0.1:<random port>` (RFC 8252 loopback redirect) and completes the
//! browser side of Google's authorization-code flow itself.
//!
//! The browser only ever talks to Google; the local server receives the
//! authorization `code`, exchanges it for an id token (PKCE, no client secret,
//! which is why a Google *Desktop* OAuth client is used), and hands the tokens
//! to the TypeScript layer, which mints the Better Auth session with
//! `signIn.social({ idToken })`.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::State;

/// Google's documented loopback redirect value is `http://127.0.0.1:port`
/// (no path); the receiver answers any GET on `/`.
const CALLBACK_PATH: &str = "/";
const TOKEN_ENDPOINT: &str = "https://oauth2.googleapis.com/token";
const ACCEPT_TIMEOUT: Duration = Duration::from_millis(50);
const CONNECT_TIMEOUT: Duration = Duration::from_secs(10);

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthOutcome {
    /// `"tokens"` or `"error"`.
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id_token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub access_token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

impl OAuthOutcome {
    fn tokens(id_token: String, access_token: String) -> Self {
        Self {
            status: "tokens".to_string(),
            id_token: Some(id_token),
            access_token: Some(access_token),
            error: None,
        }
    }

    fn error(code: &str) -> Self {
        Self {
            status: "error".to_string(),
            id_token: None,
            access_token: None,
            error: Some(code.to_string()),
        }
    }
}

/// Handle to a running loopback flow, kept in `AppState`.
pub struct OAuthFlowHandle {
    shutdown: Arc<AtomicBool>,
    outcome: Arc<Mutex<Option<OAuthOutcome>>>,
}

impl OAuthFlowHandle {
    fn stop(&self) {
        self.shutdown.store(true, Ordering::Relaxed);
    }

    fn take_outcome(&self) -> Option<OAuthOutcome> {
        self.outcome.lock().ok().and_then(|mut guard| guard.take())
    }
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: Option<String>,
    id_token: Option<String>,
    error: Option<String>,
    error_description: Option<String>,
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'%' if i + 2 < bytes.len() => {
                let hex = &input[i + 1..i + 3];
                match u8::from_str_radix(hex, 16) {
                    Ok(byte) => {
                        out.push(byte);
                        i += 3;
                    }
                    Err(_) => {
                        out.push(bytes[i]);
                        i += 1;
                    }
                }
            }
            b'+' => {
                out.push(b' ');
                i += 1;
            }
            byte => {
                out.push(byte);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn query_params(query: &str) -> HashMap<String, String> {
    let mut params = HashMap::new();
    for pair in query.split('&') {
        if pair.is_empty() {
            continue;
        }
        let (key, value) = match pair.split_once('=') {
            Some((key, value)) => (key, value),
            None => (pair, ""),
        };
        params.insert(percent_decode(key), percent_decode(value));
    }
    params
}

fn html_response(stream: &mut TcpStream, body: &str) {
    let response = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        body.len(),
        body
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

const SUCCESS_PAGE: &str = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Signed in</title></head><body style=\"font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0b0b0b;color:#fff\"><div style=\"text-align:center\"><h1>You&#39;re signed in</h1><p>You can close this tab and return to Jambite.</p></div></body></html>";

const ERROR_PAGE: &str = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Sign-in failed</title></head><body style=\"font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0b0b0b;color:#fff\"><div style=\"text-align:center\"><h1>Sign-in failed</h1><p>You can close this tab and try again in Jambite.</p></div></body></html>";

/// Exchanges the authorization code for Google tokens. Runs on the loopback
/// thread; `block_on` gives reqwest a runtime context.
async fn exchange_code(
    client_id: &str,
    code_verifier: &str,
    code: &str,
    redirect_uri: &str,
) -> Result<(String, String), String> {
    let client = reqwest::Client::builder()
        .connect_timeout(CONNECT_TIMEOUT)
        .build()
        .map_err(|e| format!("token client error: {e}"))?;

    let body = [
        ("grant_type", "authorization_code"),
        ("code", code),
        ("redirect_uri", redirect_uri),
        ("client_id", client_id),
        ("code_verifier", code_verifier),
    ];

    let response = client
        .post(TOKEN_ENDPOINT)
        .form(&body)
        .send()
        .await
        .map_err(|e| format!("token request failed: {e}"))?;

    let status = response.status();
    let raw = response
        .text()
        .await
        .map_err(|e| format!("token response error: {e}"))?;
    let parsed: TokenResponse =
        serde_json::from_str(&raw).map_err(|e| format!("token response parse error: {e}"))?;

    if !status.is_success() {
        let detail = parsed
            .error_description
            .or(parsed.error)
            .unwrap_or_else(|| format!("token endpoint returned {status}"));
        return Err(detail);
    }

    match (parsed.id_token, parsed.access_token) {
        (Some(id_token), access_token) => Ok((id_token, access_token.unwrap_or_default())),
        _ => Err("Google did not return an id token.".to_string()),
    }
}

fn handle_connection(
    mut stream: TcpStream,
    client_id: &str,
    code_verifier: &str,
    expected_state: &str,
    redirect_uri: &str,
    outcome: &Arc<Mutex<Option<OAuthOutcome>>>,
) {
    let _ = stream.set_read_timeout(Some(CONNECT_TIMEOUT));
    let mut reader = BufReader::new(match stream.try_clone() {
        Ok(clone) => clone,
        Err(_) => return,
    });

    let mut request_line = String::new();
    if reader.read_line(&mut request_line).is_err() {
        return;
    }
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("");

    // Drain headers so the client is not left with a broken response.
    loop {
        let mut header = String::new();
        match reader.read_line(&mut header) {
            Ok(0) => break,
            Ok(_) => {
                if header == "\r\n" || header == "\n" {
                    break;
                }
            }
            Err(_) => break,
        }
    }

    let path = target.split('?').next().unwrap_or("");
    let query = target.split_once('?').map(|(_, q)| q).unwrap_or("");

    if method != "GET" || path != CALLBACK_PATH {
        html_response(&mut stream, ERROR_PAGE);
        return;
    }

    let params = query_params(query);

    let result = if let Some(error) = params.get("error") {
        Err(OAuthOutcome::error(error))
    } else {
        match (params.get("code"), params.get("state")) {
            (Some(code), Some(state)) if state == expected_state => {
                let exchange = tauri::async_runtime::block_on(exchange_code(
                    client_id,
                    code_verifier,
                    code,
                    redirect_uri,
                ));
                match exchange {
                    Ok((id_token, access_token)) => {
                        Ok(OAuthOutcome::tokens(id_token, access_token))
                    }
                    Err(message) => {
                        println!("[oauth] code exchange failed: {message}");
                        Err(OAuthOutcome::error("exchange_failed"))
                    }
                }
            }
            (Some(_), Some(_)) => Err(OAuthOutcome::error("state_mismatch")),
            _ => Err(OAuthOutcome::error("missing_code")),
        }
    };

    let outcome_value = match result {
        Ok(value) => {
            html_response(&mut stream, SUCCESS_PAGE);
            value
        }
        Err(value) => {
            html_response(&mut stream, ERROR_PAGE);
            value
        }
    };

    if let Ok(mut guard) = outcome.lock() {
        *guard = Some(outcome_value);
    }
}

fn spawn_flow(
    listener: TcpListener,
    client_id: String,
    code_verifier: String,
    expected_state: String,
    redirect_uri: String,
    shutdown: Arc<AtomicBool>,
    outcome: Arc<Mutex<Option<OAuthOutcome>>>,
) {
    thread::spawn(move || {
        let _ = listener.set_nonblocking(true);
        loop {
            if shutdown.load(Ordering::Relaxed) {
                break;
            }
            match listener.accept() {
                Ok((stream, _)) => handle_connection(
                    stream,
                    &client_id,
                    &code_verifier,
                    &expected_state,
                    &redirect_uri,
                    &outcome,
                ),
                Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                    thread::sleep(ACCEPT_TIMEOUT);
                }
                Err(_) => break,
            }
        }
    });
}

/// Starts the temporary loopback receiver and returns the redirect URI the
/// browser must be sent to.
#[tauri::command]
pub async fn start_google_oauth(
    state: State<'_, crate::AppState>,
    client_id: String,
    code_verifier: String,
    oauth_state: String,
) -> Result<String, String> {
    let listener =
        TcpListener::bind("127.0.0.1:0").map_err(|e| format!("failed to bind loopback server: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("failed to read loopback address: {e}"))?
        .port();
    // Exactly Google's loopback form — no path component, so the value matches
    // the documentation byte for byte.
    let redirect_uri = format!("http://127.0.0.1:{port}");

    let shutdown = Arc::new(AtomicBool::new(false));
    let outcome = Arc::new(Mutex::new(None));

    spawn_flow(
        listener,
        client_id,
        code_verifier,
        oauth_state,
        redirect_uri.clone(),
        shutdown.clone(),
        outcome.clone(),
    );

    // Replace any flow still around from an earlier attempt.
    {
        let mut guard = state.oauth.lock().map_err(|_| "oauth lock poisoned")?;
        if let Some(previous) = guard.as_ref() {
            previous.stop();
        }
        *guard = Some(OAuthFlowHandle {
            shutdown,
            outcome,
        });
    }

    println!("[oauth] loopback receiver listening on {redirect_uri}");
    Ok(redirect_uri)
}

/// Returns (and clears) the outcome of the loopback flow, or `null` while the
/// user is still in the browser.
#[tauri::command]
pub fn google_oauth_outcome(
    state: State<'_, crate::AppState>,
) -> Result<Option<OAuthOutcome>, String> {
    let guard = state.oauth.lock().map_err(|_| "oauth lock poisoned")?;
    Ok(guard.as_ref().and_then(|flow| flow.take_outcome()))
}

/// Stops the loopback receiver (called after the outcome is collected or the
/// flow is abandoned).
#[tauri::command]
pub fn stop_google_oauth(state: State<'_, crate::AppState>) -> Result<(), String> {
    let mut guard = state.oauth.lock().map_err(|_| "oauth lock poisoned")?;
    if let Some(flow) = guard.take() {
        flow.stop();
    }
    Ok(())
}
