import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";

/**
 * Open a public http(s) URL in the system browser.
 *
 * Desktop goes through the opener plugin (which is capability-scoped to the
 * known public hosts). Browser dev has no Tauri IPC, so it falls back to
 * window.open — never the other way around.
 */
export async function openExternalUrl(url: string): Promise<void> {
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    throw new Error("Invalid external URL.");
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    throw new Error("Only http(s) URLs can be opened externally.");
  }

  if (isTauri()) {
    await openUrl(url);
    return;
  }

  window.open(url, "_blank", "noopener,noreferrer");
}
