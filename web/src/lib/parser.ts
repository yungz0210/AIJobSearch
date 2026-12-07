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

export async function parseJobUrl(url: string): Promise<string> {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }

  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch URL (HTTP ${res.status}). Some job boards block automated scraping — paste the job text directly instead.`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  $("script, style, nav, header, footer, noscript, svg, iframe").remove();

  // Prioritize likely job description containers
  let bestText = "";
  $("div, section, article").each((_, el) => {
    const cls = $(el).attr("class") || "";
    const id = $(el).attr("id") || "";
    if (/(job[-_]?desc|posting|description|content|details|career)/i.test(`${cls} ${id}`)) {
      const txt = $(el).text();
      if (txt.length > bestText.length) {
        bestText = txt;
      }
    }
  });

  const rawText = bestText.length > 200 ? bestText : $("body").text();
  const cleaned = rawText
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

  if (cleaned.length < 80) {
    throw new Error("Could not extract enough job text from this URL (it may require login or JS rendering). Please paste the job description text directly.");
  }

  return cleaned.slice(0, 18_000);
}
