import { invoke } from "@tauri-apps/api/core";

const FEED_URL = "https://www.merriam-webster.com/wotd/feed/rss2";

function escapeTag(tag: string) {
  return tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function decodeEntities(value: string) {
  return value
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&#8230;/g, "...")
    .replace(/&nbsp;/g, " ");
}

function stripHtml(value: string) {
  return decodeEntities(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(xml: string, tag: string) {
  const match = xml.match(
    new RegExp(`<${escapeTag(tag)}>([\\s\\S]*?)</${escapeTag(tag)}>`, "i"),
  );
  return match?.[1] ? stripHtml(match[1]) : "";
}

function extractAttribute(xml: string, tag: string, attribute: string) {
  const match = xml.match(
    new RegExp(`<${escapeTag(tag)}[^>]*${escapeTag(attribute)}="([^"]+)"`, "i"),
  );
  return match?.[1] ? decodeEntities(match[1]) : "";
}

function parseSummary(summary: string, title: string) {
  const paragraphMatches = Array.from(
    summary.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi),
  ).map((m) => m[1]);

  let definitionPart = "";
  let examplePart = "";

  const examplesHtmlMatch = summary.match(
    /<strong[^>]*>\s*Examples:\s*<\/strong>[\s\S]*?(?=<strong|<\/font>|$)/i,
  );

  if (paragraphMatches.length > 0) {
    let defIdx = paragraphMatches.findIndex((p) => {
      const txt = stripHtml(p);
      if (txt.length < 10) return false;
      if (/Merriam-Webster's Word of the Day/i.test(txt)) return false;
      if (title && new RegExp(`\\b${escapeTag(title)}\\b`, "i").test(txt))
        return true;
      if (/\\[^\\]+\\/.test(txt)) return true;
      return txt.length > 40;
    });

    if (defIdx === -1) defIdx = 0;
    definitionPart = stripHtml(paragraphMatches[defIdx]);

    if (examplesHtmlMatch) {
      examplePart = stripHtml(
        examplesHtmlMatch[0].replace(/<strong[^>]*>[^<]*<\/strong>/i, ""),
      );
    } else {
      const candidate = paragraphMatches
        .slice(defIdx + 1)
        .map(stripHtml)
        .find(
          (s) => /[“"'\u201C\u201D]/.test(s) || s.length > 60 || /—/.test(s),
        );
      if (candidate) {
        examplePart = candidate;
      } else {
        examplePart = paragraphMatches.slice(defIdx + 1).join(" ");
        examplePart = stripHtml(examplePart);
      }
    }
  } else {
    const cleaned = stripHtml(summary);

    const examplesTextMatch = cleaned.match(
      /Examples?:?\s*([\s\S]*?)(?:Did you know\?|$)/i,
    );
    if (examplesTextMatch) {
      examplePart = examplesTextMatch[1].trim();
    }

    const defBeforeExamples = cleaned.split(/Examples?:/i)[0].trim();
    definitionPart =
      defBeforeExamples.split(/\s\/\/\s/)[0] ?? defBeforeExamples;

    if (!examplePart) {
      const parts = cleaned.split(/\s\/\/\s/);
      examplePart = parts.slice(1).join(" // ");
    }
  }

  if (!definitionPart) {
    const cleanedSummary = stripHtml(summary);
    definitionPart = cleanedSummary.split(/\s\/\/\s/)[0] ?? cleanedSummary;
  }
  if (!examplePart) {
    const cleanedSummary = stripHtml(summary);
    const parts = cleanedSummary.split(/\s\/\/\s/);
    examplePart = parts.slice(1).join(" // ").trim();
  }

  const pronunciationMatch = definitionPart.match(/\\([^\\]+)\\/);
  const pronunciation = pronunciationMatch
    ? `\\${pronunciationMatch[1]}\\`
    : null;

  const partOfSpeechMatch = definitionPart.match(
    /\b(noun|verb|adjective|adverb|interjection|preposition|conjunction)\b/i,
  );
  const nounTypeMatch = definitionPart.match(/\b(plural|singular|mass)\b/i);

  let meaning = "";

  if (partOfSpeechMatch) {
    const regex = new RegExp(
      `(?:${partOfSpeechMatch[0]})\\s*(?:,?\\s*(?:plural|singular|mass)\\s*)?[:\\-\\s]+(.+?)(?:\\.\\s|$)`,
      "i",
    );
    meaning = definitionPart.match(regex)?.[1]?.trim() ?? "";
  }

  if (!meaning) {
    meaning =
      definitionPart
        .split(/\.\s+/)
        .find(
          (sentence) => sentence.length > 20 && !sentence.includes("Podcast"),
        ) ?? "";
  }

  return {
    word: title || "Word of the day",
    pronunciation,
    partOfSpeech: partOfSpeechMatch?.[0]?.toLowerCase() ?? null,
    nounType: nounTypeMatch?.[0]?.toLowerCase() ?? null,
    meaning: meaning || null,
    example: examplePart || null,
    audioUrl: null,
    pubDate: null,
  };
}

export async function getWordFeed(limit = 5) {
  try {
    const xml = await invoke<string>("fetch_rss", { url: FEED_URL });
    const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/gi) ?? [];

    return itemMatches.slice(0, limit).map((itemXml) => {
      const title = extractTag(itemXml, "title");
      const summary =
        extractTag(itemXml, "description") ||
        extractTag(itemXml, "itunes:summary");
      const pubDateRaw = extractTag(itemXml, "pubDate");
      const audioUrl =
        extractAttribute(itemXml, "enclosure", "url") ||
        extractAttribute(itemXml, "media:content", "url") ||
        null;
      const parsed = parseSummary(summary, title);

      const pubDate = pubDateRaw
        ? new Intl.DateTimeFormat("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          }).format(new Date(pubDateRaw))
        : null;

      return { ...parsed, audioUrl, pubDate };
    });
  } catch (error) {
    console.error("getWordFeed error", error);
    return [];
  }
}

async function _debugWordFeed() {
  try {
    const xml = await invoke<string>("fetch_rss", { url: FEED_URL });
    return xml;
  } catch (error) {
    console.error("debugWordFeed error", error);
    return null;
  }
}
