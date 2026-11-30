//! Temporary loopback OAuth receiver for Google sign-in (RFC 8252 / 7636).
//!
//! The app runs a short-lived HTTP server on `127.0.0.1:<ephemeral port>` and
//! completes the browser side of Google's authorization-code flow itself. The
//! token exchange uses PKCE and **no client secret** (Google desktop clients
//! are public clients). The resulting id token is handed to the TypeScript
//! layer, which mints the Better Auth session with `signIn.social({ idToken })`.
//!
//! Hardening: loopback-only bind, strict `Host` validation (DNS-rebinding
//! defence), constant-time `state` comparison, exactly one callback per flow,
//! per-flow ids so concurrent flows are isolated, no tokens/code in the
//! callback HTML, and a 120 s listener lifetime.

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use subtle::ConstantTimeEq;
use tauri::State;
use url::Url;

const AUTHORIZATION_ENDPOINT: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const CALLBACK_HOST: &str = "127.0.0.1";
const CALLBACK_PATH: &str = "/";
const TOKEN_ENDPOINT: &str = "https://oauth2.googleapis.com/token";
const SCOPES: &str = "openid email profile";
const ACCEPT_TIMEOUT: Duration = Duration::from_millis(50);
const CONNECT_TIMEOUT: Duration = Duration::from_secs(10);
// 120 s, down from 3 minutes: authorization codes and PKCE verifiers are
// short-lived, and RFC 8252 §7.3 requires the loopback listener to exist only
// for the duration of the flow. A bounded lifetime stops a forgotten flow from
// holding a local port open (and gives an attacker a much smaller window).
const FLOW_TIMEOUT: Duration = Duration::from_secs(120);

pub const STATUS_PENDING: &str = "pending";
pub const STATUS_TOKENS: &str = "tokens";
pub const STATUS_CANCELLED: &str = "cancelled";
pub const STATUS_GOOGLE_FAILED: &str = "google_or_token_exchange_failed";
pub const STATUS_SERVER_FAILED: &str = "better_auth_or_server_failed";

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthTokens {
    pub id_token: String,
    pub access_token: String,
}

/// Wire shape of `google_oauth_outcome({flowId}) -> {status, tokens?, error?}`.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GoogleOAuthOutcome {
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tokens: Option<OAuthTokens>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

impl GoogleOAuthOutcome {
    fn pending() -> Self {
        Self {
            status: STATUS_PENDING.to_string(),
            tokens: None,
            error: None,
        }
    }

    fn typed(status: &str) -> Self {
        Self {
            status: status.to_string(),
            tokens: None,
            error: None,
        }
    }
}

/// Wire shape of `start_google_oauth(...) -> {flowId, port, url}`.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StartOAuthResult {
    pub flow_id: String,
    pub port: u16,
    pub url: String,
}

#[derive(Clone)]
struct FlowConfig {
    client_id: String,
    code_verifier: String,
    expected_state: String,
    redirect_uri: String,
    port: u16,
}

/// Handle to one running loopback flow.
pub struct OAuthFlowHandle {
    shutdown: Arc<AtomicBool>,
    outcome: Arc<Mutex<Option<GoogleOAuthOutcome>>>,
    authorization_url: String,
}

impl OAuthFlowHandle {
    fn stop(&self) {
        self.shutdown.store(true, Ordering::SeqCst);
    }

    fn set_outcome(&self, value: GoogleOAuthOutcome) {
        if let Ok(mut guard) = self.outcome.lock() {
            if guard.is_none() {
                *guard = Some(value);
            }
        }
    }

    fn take_outcome(&self) -> Option<GoogleOAuthOutcome> {
        self.outcome.lock().ok().and_then(|mut guard| guard.take())
    }

    fn matches_auth_url(&self, url: &str) -> bool {
        self.authorization_url == url
    }
}

/// Per-flow registry. Every command addresses a single `flowId`; no command
/// can stop or consume another flow's outcome.
#[derive(Default)]
pub struct OAuthFlowRegistry {
    flows: Mutex<HashMap<String, OAuthFlowHandle>>,
    last_flow_id: Mutex<Option<String>>,
}

impl OAuthFlowRegistry {
    fn try_insert(&self, id: String, handle: OAuthFlowHandle) -> Result<(), String> {
        let mut flows = self.flows.lock().map_err(|_| "oauth lock poisoned")?;
        // Flow ids are random; a collision means we would overwrite a live
        // flow, so reject rather than letting one flow stop another.
        if flows.contains_key(&id) {
            return Err("OAuth flow id collision".to_string());
        }
        flows.insert(id.clone(), handle);
        if let Ok(mut last) = self.last_flow_id.lock() {
            *last = Some(id);
        }
        Ok(())
    }

    fn resolve(&self, flow_id: Option<&str>) -> Result<String, String> {
        match flow_id {
            Some(id) => Ok(id.to_string()),
            // Legacy callers that do not pass a flow id get the most recent
            // flow; this never touches any other flow.
            None => self
                .last_flow_id
                .lock()
                .ok()
                .and_then(|guard| guard.clone())
                .ok_or_else(|| "No Google OAuth flow is active".to_string()),
        }
    }

    pub fn outcome(&self, flow_id: Option<&str>) -> Result<GoogleOAuthOutcome, String> {
        let id = self.resolve(flow_id)?;
        let mut flows = self.flows.lock().map_err(|_| "oauth lock poisoned")?;
        let handle = flows.get(&id).ok_or_else(|| "Unknown OAuth flow".to_string())?;
        let value = match handle.take_outcome() {
            Some(value) => value,
            None => GoogleOAuthOutcome::pending(),
        };
        // A finished flow is removed so its outcome cannot be consumed twice.
        if value.status != STATUS_PENDING {
            flows.remove(&id);
        }
        Ok(value)
    }

    pub fn cancel(&self, flow_id: Option<&str>) -> Result<(), String> {
        let id = self.resolve(flow_id)?;
        let flows = self.flows.lock().map_err(|_| "oauth lock poisoned")?;
        let handle = flows.get(&id).ok_or_else(|| "Unknown OAuth flow".to_string())?;
        handle.stop();
        handle.set_outcome(GoogleOAuthOutcome::typed(STATUS_CANCELLED));
        Ok(())
    }

    /// Only the canonical Google authorization endpoint or an exact URL this
    /// app generated for a live flow may be opened in the system browser.
    pub fn is_allowed_open_url(&self, raw: &str) -> bool {
        if raw.is_empty()
            || raw
                .bytes()
                .any(|b| b <= 0x20 || b == b'"' || b == b'\\' || b == 0x7f)
        {
            return false;
        }
        let Ok(parsed) = Url::parse(raw) else {
            return false;
        };
        if parsed.scheme() != "https" {
            return false;
        }
        if let Ok(flows) = self.flows.lock() {
            if flows.values().any(|flow| flow.matches_auth_url(raw)) {
                return true;
            }
        }
        parsed.host_str() == Some("accounts.google.com") && parsed.path() == "/o/oauth2/v2/auth"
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
                match u8::from_str_radix(&input[i + 1..i + 3], 16) {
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

/// Constant-time state comparison. Both sides are hashed first so the
/// comparison itself is over a fixed 32 bytes and leaks no length information.
pub fn state_matches(actual: &str, expected: &str) -> bool {
    let a = Sha256::digest(actual.as_bytes());
    let b = Sha256::digest(expected.as_bytes());
    bool::from(a.ct_eq(&b))
}

/// Strict check against the exact `127.0.0.1:<port>` value we bound.
pub fn host_header_matches(host: &str, port: u16) -> bool {
    host.trim() == format!("{CALLBACK_HOST}:{port}")
}

fn html_response(stream: &mut TcpStream, status_line: &str, body: &str) {
    let response = format!(
        "HTTP/1.1 {status_line}\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        body.len(),
        body
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

// Deliberately static: no code, token, state or referrer-bearing content.
const SUCCESS_PAGE: &str = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Signed in</title></head><body style=\"font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0b0b0b;color:#fff\"><div style=\"text-align:center\"><h1>You&#39;re signed in</h1><p>You can close this tab and return to Jambite.</p></div></body></html>";
const ERROR_PAGE: &str = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Sign-in failed</title></head><body style=\"font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0b0b0b;color:#fff\"><div style=\"text-align:center\"><h1>Sign-in failed</h1><p>You can close this tab and try again in Jambite.</p></div></body></html>";

async fn exchange_code(
    client_id: &str,
    code_verifier: &str,
    code: &str,
    redirect_uri: &str,
) -> Result<OAuthTokens, ()> {
    let client = reqwest::Client::builder()
        .connect_timeout(CONNECT_TIMEOUT)
        .build()
        .map_err(|_| ())?;

    // Public desktop client: client_id + PKCE verifier, never client_secret.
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
        .map_err(|_| ())?;
    let status = response.status();
    let raw = response.text().await.map_err(|_| ())?;
    let parsed: TokenResponse = serde_json::from_str(&raw).map_err(|_| ())?;
    if !status.is_success() {
        // `parsed` may echo request data; never log or surface it.
        let _ = (parsed.error, parsed.error_description);
        return Err(());
    }
    let id_token = parsed.id_token.ok_or(())?;
    Ok(OAuthTokens {
        id_token,
        access_token: parsed.access_token.unwrap_or_default(),
    })
}

/// Returns `true` when this connection consumed the one-shot callback.
fn handle_connection(
    mut stream: TcpStream,
    config: &FlowConfig,
    outcome: &Arc<Mutex<Option<GoogleOAuthOutcome>>>,
) -> bool {
    let _ = stream.set_read_timeout(Some(CONNECT_TIMEOUT));
    let mut reader = BufReader::new(match stream.try_clone() {
        Ok(clone) => clone,
        Err(_) => return false,
    });

    let mut request_line = String::new();
    if reader.read_line(&mut request_line).is_err() {
        return false;
    }
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("");

    let mut host = String::new();
    loop {
        let mut header = String::new();
        match reader.read_line(&mut header) {
            Ok(0) => break,
            Ok(_) => {
                if header == "\r\n" || header == "\n" {
                    break;
                }
                if let Some((name, value)) = header.split_once(':') {
                    if name.trim().eq_ignore_ascii_case("host") {
                        host = value.trim().to_string();
                    }
                }
            }
            Err(_) => break,
        }
    }

    if !host_header_matches(&host, config.port) {
        // DNS rebinding / wrong-port probe: reject without consuming the flow.
        html_response(&mut stream, "400 Bad Request", ERROR_PAGE);
        return false;
    }

    let path = target.split('?').next().unwrap_or("");
    let query = target.split_once('?').map(|(_, q)| q).unwrap_or("");
    if method != "GET" || path != CALLBACK_PATH {
        html_response(&mut stream, "400 Bad Request", ERROR_PAGE);
        return false;
    }

    let params = query_params(query);
    let result = if let Some(error) = params.get("error") {
        if error == "access_denied" {
            GoogleOAuthOutcome::typed(STATUS_CANCELLED)
        } else {
            GoogleOAuthOutcome::typed(STATUS_GOOGLE_FAILED)
        }
    } else {
        match (params.get("code"), params.get("state")) {
            (Some(code), Some(state)) if state_matches(state, &config.expected_state) => {
                match tauri::async_runtime::block_on(exchange_code(
                    &config.client_id,
                    &config.code_verifier,
                    code,
                    &config.redirect_uri,
                )) {
                    Ok(tokens) => GoogleOAuthOutcome {
                        status: STATUS_TOKENS.to_string(),
                        tokens: Some(tokens),
                        error: None,
                    },
                    Err(_) => GoogleOAuthOutcome::typed(STATUS_GOOGLE_FAILED),
                }
            }
            (Some(_), Some(_)) => GoogleOAuthOutcome::typed(STATUS_GOOGLE_FAILED),
            _ => GoogleOAuthOutcome::typed(STATUS_GOOGLE_FAILED),
        }
    };

    let success = result.status == STATUS_TOKENS;
    html_response(
        &mut stream,
        if success { "200 OK" } else { "400 Bad Request" },
        if success { SUCCESS_PAGE } else { ERROR_PAGE },
    );
    if let Ok(mut guard) = outcome.lock() {
        if guard.is_none() {
            *guard = Some(result);
        }
    }
    true
}

fn run_flow(
    listener: TcpListener,
    config: FlowConfig,
    shutdown: Arc<AtomicBool>,
    outcome: Arc<Mutex<Option<GoogleOAuthOutcome>>>,
    timeout: Duration,
) {
    let deadline = Instant::now() + timeout;
    let _ = listener.set_nonblocking(true);
    loop {
        if shutdown.load(Ordering::SeqCst) {
            break;
        }
        if Instant::now() >= deadline {
            let mut guard = outcome.lock().expect("oauth outcome lock poisoned");
            if guard.is_none() {
                *guard = Some(GoogleOAuthOutcome::typed(STATUS_SERVER_FAILED));
            }
            break;
        }
        match listener.accept() {
            Ok((stream, _)) => {
                // Exactly one callback per flow; then this listener is dropped.
                if handle_connection(stream, &config, &outcome) {
                    break;
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                thread::sleep(ACCEPT_TIMEOUT);
            }
            Err(_) => break,
        }
    }
}

fn random_token(bytes: usize) -> Result<String, String> {
    let mut buffer = vec![0u8; bytes];
    getrandom::fill(&mut buffer).map_err(|_| "Secure random source unavailable".to_string())?;
    Ok(URL_SAFE_NO_PAD.encode(buffer))
}

/// Starts the loopback receiver. `redirect_uri` is accepted for API
/// compatibility but the listener is always an ephemeral loopback port chosen
/// by this process (RFC 8252 §6.2); caller-supplied listen addresses would be
/// an SSRF/DNS-rebinding footgun. PKCE and state are generated here when the
/// caller does not supply them, so the returned `url` is the exact URL to open.
#[tauri::command]
pub async fn start_google_oauth(
    state: State<'_, crate::AppState>,
    client_id: String,
    redirect_uri: Option<String>,
    code_verifier: Option<String>,
    oauth_state: Option<String>,
    code_challenge: Option<String>,
) -> Result<StartOAuthResult, String> {
    if client_id.trim().is_empty() {
        return Err("A Google client id is required".to_string());
    }
    let _ = redirect_uri; // loopback URI is always derived from the bound port

    let listener = TcpListener::bind((CALLBACK_HOST, 0))
        .map_err(|_| "Failed to bind loopback server".to_string())?;
    let port = listener
        .local_addr()
        .map_err(|_| "Failed to read loopback address".to_string())?
        .port();
    let generated_redirect = format!("http://{CALLBACK_HOST}:{port}");

    let verifier = match code_verifier {
        Some(value) if !value.is_empty() => value,
        _ => random_token(32)?,
    };
    let expected_state = match oauth_state {
        Some(value) if !value.is_empty() => value,
        _ => random_token(32)?,
    };
    let challenge = match code_challenge {
        Some(value) if !value.is_empty() => value,
        _ => URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes())),
    };

    let mut authorization_url = Url::parse(AUTHORIZATION_ENDPOINT)
        .map_err(|_| "Invalid authorization endpoint".to_string())?;
    authorization_url
        .query_pairs_mut()
        .append_pair("client_id", &client_id)
        .append_pair("redirect_uri", &generated_redirect)
        .append_pair("response_type", "code")
        .append_pair("scope", SCOPES)
        .append_pair("state", &expected_state)
        .append_pair("code_challenge", &challenge)
        .append_pair("code_challenge_method", "S256")
        .append_pair("access_type", "online");
    let url = authorization_url.to_string();

    let config = FlowConfig {
        client_id,
        code_verifier: verifier,
        expected_state,
        redirect_uri: generated_redirect,
        port,
    };
    let shutdown = Arc::new(AtomicBool::new(false));
    let outcome = Arc::new(Mutex::new(None));
    let flow_id = random_token(16)?;

    let handle = OAuthFlowHandle {
        shutdown: shutdown.clone(),
        outcome: outcome.clone(),
        authorization_url: url.clone(),
    };
    state.oauth.try_insert(flow_id.clone(), handle)?;

    let thread_shutdown = shutdown.clone();
    let thread_outcome = outcome.clone();
    thread::spawn(move || {
        run_flow(listener, config, thread_shutdown, thread_outcome, FLOW_TIMEOUT)
    });

    Ok(StartOAuthResult { flow_id, port, url })
}

/// `google_oauth_outcome({flowId}) -> {status, tokens?, error?}`.
/// `flowId` is optional only for legacy callers; new callers must pass it.
#[tauri::command]
pub fn google_oauth_outcome(
    state: State<'_, crate::AppState>,
    flow_id: Option<String>,
) -> Result<GoogleOAuthOutcome, String> {
    state.oauth.outcome(flow_id.as_deref())
}

/// Stops only the addressed flow (legacy alias of `cancel_google_oauth`).
#[tauri::command]
pub fn stop_google_oauth(
    state: State<'_, crate::AppState>,
    flow_id: Option<String>,
) -> Result<(), String> {
    state.oauth.cancel(flow_id.as_deref())
}

/// `cancel_google_oauth({flowId})` stops only that flow's loopback server and
/// records a typed `cancelled` outcome for it; other flows are untouched.
#[tauri::command]
pub fn cancel_google_oauth(
    state: State<'_, crate::AppState>,
    flow_id: Option<String>,
) -> Result<(), String> {
    state.oauth.cancel(flow_id.as_deref())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    fn handle(_port: u16, url: &str) -> OAuthFlowHandle {
        OAuthFlowHandle {
            shutdown: Arc::new(AtomicBool::new(false)),
            outcome: Arc::new(Mutex::new(None)),
            authorization_url: url.to_string(),
        }
    }

    #[test]
    fn host_header_is_strict() {
        assert!(host_header_matches("127.0.0.1:12345", 12345));
        assert!(host_header_matches(" 127.0.0.1:12345 ", 12345));
        assert!(!host_header_matches("localhost:12345", 12345));
        assert!(!host_header_matches("evil.example:12345", 12345));
        assert!(!host_header_matches("127.0.0.1:9999", 12345));
        assert!(!host_header_matches("127.0.0.1", 12345));
    }

    #[test]
    fn state_compare_is_exact_and_sensitive() {
        assert!(state_matches("abcDEF123_", "abcDEF123_"));
        assert!(!state_matches("abcDEF123_", "abcDEF124_"));
        assert!(!state_matches("", "abcDEF123_"));
    }

    #[test]
    fn flows_are_isolated_and_cancel_is_per_flow() {
        let registry = OAuthFlowRegistry::default();
        registry
            .try_insert(
                "a".into(),
                handle(1111, "https://accounts.google.com/o/oauth2/v2/auth?flow=a"),
            )
            .unwrap();
        registry
            .try_insert(
                "b".into(),
                handle(2222, "https://accounts.google.com/o/oauth2/v2/auth?flow=b"),
            )
            .unwrap();

        registry.cancel(Some("a")).unwrap();
        let flows = registry.flows.lock().unwrap();
        assert!(flows["a"].shutdown.load(Ordering::SeqCst));
        assert!(!flows["b"].shutdown.load(Ordering::SeqCst));
        drop(flows);

        assert_eq!(registry.outcome(Some("a")).unwrap().status, STATUS_CANCELLED);
        assert_eq!(registry.outcome(Some("b")).unwrap().status, STATUS_PENDING);
        // Consumed flow is gone; a second read cannot steal the outcome.
        assert!(registry.outcome(Some("a")).is_err());
        assert!(registry.outcome(Some("missing")).is_err());
    }

    #[test]
    fn open_url_allowlist() {
        let registry = OAuthFlowRegistry::default();
        let exact = "https://accounts.google.com/o/oauth2/v2/auth?client_id=x&state=y";
        registry
            .try_insert("a".into(), handle(1111, exact))
            .unwrap();
        assert!(registry.is_allowed_open_url(exact));
        assert!(registry.is_allowed_open_url("https://accounts.google.com/o/oauth2/v2/auth?foo=bar"));
        assert!(!registry.is_allowed_open_url("https://evil.example/o/oauth2/v2/auth"));
        assert!(!registry.is_allowed_open_url("http://accounts.google.com/o/oauth2/v2/auth"));
        assert!(!registry.is_allowed_open_url("https://accounts.google.com/other"));
        assert!(!registry.is_allowed_open_url(
            "https://accounts.google.com/o/oauth2/v2/auth?a=1\"&b=2"
        ));
    }

    fn read_response(stream: &mut TcpStream) -> String {
        let mut buffer = [0u8; 4096];
        let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
        let count = stream.read(&mut buffer).unwrap_or(0);
        String::from_utf8_lossy(&buffer[..count]).into_owned()
    }

    #[test]
    fn loopback_rejects_bad_host_then_accepts_one_callback_and_closes() {
        let listener = TcpListener::bind((CALLBACK_HOST, 0)).unwrap();
        let port = listener.local_addr().unwrap().port();
        let config = FlowConfig {
            client_id: "client".into(),
            code_verifier: "verifier".into(),
            expected_state: "expected-state".into(),
            redirect_uri: format!("http://{CALLBACK_HOST}:{port}"),
            port,
        };
        let shutdown = Arc::new(AtomicBool::new(false));
        let outcome = Arc::new(Mutex::new(None));
        let thread_shutdown = shutdown.clone();
        let thread_outcome = outcome.clone();
        let server = thread::spawn(move || {
            run_flow(
                listener,
                config,
                thread_shutdown,
                thread_outcome,
                Duration::from_secs(3),
            )
        });

        let mut bad = TcpStream::connect((CALLBACK_HOST, port)).unwrap();
        bad.write_all(b"GET /?error=access_denied HTTP/1.1\r\nHost: evil.example\r\n\r\n")
            .unwrap();
        let response = read_response(&mut bad);
        assert!(response.contains("400 Bad Request"));
        assert!(
            outcome.lock().unwrap().is_none(),
            "bad Host must not set an outcome"
        );

        let mut callback = TcpStream::connect((CALLBACK_HOST, port)).unwrap();
        let request = format!(
            "GET /?error=access_denied&state=expected-state HTTP/1.1\r\nHost: {CALLBACK_HOST}:{port}\r\n\r\n"
        );
        callback.write_all(request.as_bytes()).unwrap();
        let response = read_response(&mut callback);
        assert!(response.contains("Cache-Control: no-store"));
        assert!(response.contains("Referrer-Policy: no-referrer"));
        assert!(!response.contains("access_denied"));

        server.join().unwrap();
        assert_eq!(
            outcome.lock().unwrap().as_ref().unwrap().status,
            STATUS_CANCELLED
        );
        assert!(
            TcpStream::connect((CALLBACK_HOST, port)).is_err(),
            "server must be closed"
        );
    }
}
