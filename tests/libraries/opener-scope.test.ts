import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ACTIVATE_URL, APP_URL, WHATSAPP_URL } from "@/libraries/config";

/**
 * The opener plugin matches scope entries with `glob::Pattern` against the raw
 * URL string (case-sensitive, `*` spans `/`). This small matcher mirrors that
 * behaviour so a new external link cannot silently escape the capability.
 */
function globToRegExp(pattern: string): RegExp {
  let out = "^";
  for (let i = 0; i < pattern.length; i += 1) {
    const char = pattern[i];
    if (char === "[" && pattern[i + 1] === "?" && pattern[i + 2] === "]") {
      out += "\\?";
      i += 2;
    } else if (char === "*") {
      out += ".*";
    } else if (char === "?") {
      out += ".";
    } else {
      out += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`${out}$`);
}

const capability = JSON.parse(
  readFileSync(
    resolve(process.cwd(), "src-tauri/capabilities/default.json"),
    "utf8",
  ),
) as {
  permissions: (string | { identifier: string; allow?: { url: string }[] })[];
};

const openUrlPermission = capability.permissions.find(
  (permission) =>
    typeof permission !== "string" &&
    permission.identifier === "opener:allow-open-url",
);
const scopes =
  openUrlPermission && typeof openUrlPermission !== "string"
    ? (openUrlPermission.allow ?? []).map((entry) => entry.url)
    : [];

const constants: Record<string, string> = {
  APP_URL,
  ACTIVATE_URL,
  WHATSAPP_URL,
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

function resolveArgument(argument: string): string | null {
  const value = argument.trim().replace(/,$/, "");
  if (/^["']/.test(value)) return value.slice(1, -1);
  if (value.startsWith("`") && value.endsWith("`")) {
    return value
      .slice(1, -1)
      .replace(/\$\{([A-Z_][A-Z0-9_]*)\}/g, (_, name: string) => {
        const constant = constants[name];
        if (!constant) throw new Error(`Unmapped URL constant: ${name}`);
        return constant;
      });
  }
  if (/^[A-Z_][A-Z0-9_]*$/.test(value)) {
    const constant = constants[value];
    if (!constant) throw new Error(`Unmapped URL constant: ${value}`);
    return constant;
  }
  // Function declarations and other non-literal arguments are not call sites.
  return null;
}

function openedUrls(): string[] {
  const urls = new Set<string>();
  for (const file of sourceFiles(resolve(process.cwd(), "src"))) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/openExternalUrl\(\s*([^)]*?)\s*\)/g)) {
      const url = resolveArgument(match[1]);
      if (url) urls.add(url);
    }
  }
  return [...urls];
}

describe("opener capability scope", () => {
  it("grants only a scoped opener permission", () => {
    expect(scopes.length).toBeGreaterThan(0);
    expect(capability.permissions).not.toContain("opener:default");
  });

  it("covers every URL the app opens with an exact scope entry", () => {
    const urls = openedUrls();
    expect(urls.sort()).toEqual(
      [ACTIVATE_URL, `${APP_URL}/privacy`, WHATSAPP_URL].sort(),
    );
    for (const url of urls) {
      expect(
        scopes.some((scope) => globToRegExp(scope).test(url)),
        `No opener scope matches ${url}`,
      ).toBe(true);
    }
  });

  it("has no dead or dangerously broad scope entries", () => {
    const urls = openedUrls();
    for (const scope of scopes) {
      expect(
        urls.some((url) => globToRegExp(scope).test(url)),
        `Unused opener scope: ${scope}`,
      ).toBe(true);
      expect(scope).not.toMatch(/^https:\/\/jambite\.app\*/);
    }
  });

  it("keeps the runtime-query Google OAuth URL on the Rust command", () => {
    for (const file of sourceFiles(resolve(process.cwd(), "src"))) {
      const source = readFileSync(file, "utf8");
      if (source.includes("accounts.google.com/o/oauth2/v2/auth")) {
        expect(source).toContain('invoke("open_url"');
        expect(source).not.toContain("openExternalUrl");
      }
    }
  });
});
