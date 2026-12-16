import * as cheerio from "cheerio";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

export async function parseResumeFile(fileName: string, buffer: Buffer): Promise<string> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }

  if (lower.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await extractText(pdf, { mergePages: true });
    return (Array.isArray(text) ? text.join("\n\n") : String(text || "")).trim();
  }

  // .txt, .md, .markdown or fallback
  return buffer.toString("utf-8").trim();
}

export function extractLinkedInJobId(url: string): string | null {
  const viewMatch = url.match(/linkedin\.com\/jobs\/view\/(?:[^/?#]*-)?(\d+)/i);
  if (viewMatch) return viewMatch[1];
  const paramMatch = url.match(/linkedin\.com\/jobs\/[^?#]*[?&]currentJobId=(\d+)/i);
  if (paramMatch) return paramMatch[1];
  return null;
}

export async function fetchLinkedInJobDetail(jobId: string): Promise<string> {
  const res = await fetch(`https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${jobId}`, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal: AbortSignal.timeout(12_000),
  });

  if (!res.ok) {
    throw new Error(`LinkedIn detail HTTP ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const title = $(".top-card-layout__title, h2.topcard__title").first().text().trim();
  const company = $(".topcard__org-name-link, .topcard__flavor").first().text().trim();
  const location = $(".topcard__flavor--bullet").first().text().trim();

  // Preserve paragraph / list line breaks inside the description
  const descEl = $(".show-more-less-html__markup, .description__text").first();
  descEl.find("br").replaceWith("\n");
  descEl.find("li").each((_, el) => {
    $(el).prepend("• ");
    $(el).append("\n");
  });
  descEl.find("p, div, h1, h2, h3, h4").each((_, el) => {
    $(el).append("\n");
  });

  const desc = descEl
    .text()
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

  if (desc.length < 60) {
    throw new Error("LinkedIn returned an empty job description.");
  }

  const headerParts = [
    title && `Title: ${title}`,
    company && `Company: ${company}`,
    location && `Location: ${location}`,
  ].filter(Boolean);

  return [...headerParts, "", desc].join("\n").slice(0, 18_000);
}

async function fetchViaDirectHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(12_000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  $("script, style, nav, header, footer, noscript, svg, iframe").remove();

  let bestText = "";
  $("div, section, article, main").each((_, el) => {
    const cls = $(el).attr("class") || "";
    const id = $(el).attr("id") || "";
    if (/(job[-_]?desc|posting|description|content|details|career|vacancy)/i.test(`${cls} ${id}`)) {
      const txt = $(el).text();
      if (txt.length > bestText.length) {
        bestText = txt;
      }
    }
  });

  const rawText = bestText.length > 200 ? bestText : $("body").text();
  return rawText
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

async function fetchViaJinaReader(url: string): Promise<string> {
  const readerUrl = `https://r.jina.ai/${url}`;
  const res = await fetch(readerUrl, {
    headers: {
      Accept: "text/plain",
      "X-No-Cache": "true",
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    throw new Error(`Reader HTTP ${res.status}`);
  }

  return (await res.text()).trim();
}

export async function parseJobUrl(rawUrl: string): Promise<string> {
  const normalized = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
  const parsed = new URL(normalized);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }

  const linkedInJobId = extractLinkedInJobId(normalized);
  if (linkedInJobId) {
    try {
      return await fetchLinkedInJobDetail(linkedInJobId);
    } catch {
      // Fall through to general extractors if guest detail fails
    }
  }

  let directErr = "";
  try {
    const directText = await fetchViaDirectHtml(normalized);
    if (
      directText.length >= 200 &&
      !/enable javascript|captcha|access denied|sign in to view/i.test(directText.slice(0, 600))
    ) {
      return directText.slice(0, 18_000);
    }
    directErr = "Page required JavaScript rendering or returned limited text";
  } catch (err) {
    directErr = err instanceof Error ? err.message : "Direct fetch blocked";
  }

  // Fallback to Jina Reader for JS-rendered / SPA job boards (JobStreet, Workday, Greenhouse, etc.)
  try {
    const readerText = await fetchViaJinaReader(normalized);
    if (readerText.length >= 150) {
      return readerText.slice(0, 18_000);
    }
  } catch {
    // fall through to clear user-facing error
  }

  throw new Error(
    `Could not load this job URL (${directErr}). Sites like JobStreet or Workday sometimes block automated scrapers — please copy & paste the job description text directly into the box below.`
  );
}
