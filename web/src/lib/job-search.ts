import * as cheerio from "cheerio";
import { fetchLinkedInJobDetail, parseJobUrl } from "./parser";

export type JobSource = "linkedin" | "remotive" | "jobicy";

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  source: JobSource;
  url: string;
  postedAt: string;
  salary?: string;
  description: string;
  jobId?: string;
}

export interface SourceStatus {
  source: JobSource;
  count: number;
  error?: string;
}

function stripHtml(html: string): string {
  const $ = cheerio.load(html);
  $("br").replaceWith("\n");
  $("li").each((_, el) => {
    $(el).prepend("• ");
    $(el).append("\n");
  });
  $("p, div, h1, h2, h3, h4").each((_, el) => {
    $(el).append("\n");
  });
  return $.text()
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 18_000);
}

async function searchLinkedIn(
  query: string,
  location: string,
  remoteOnly: boolean,
  limit: number
): Promise<JobListing[]> {
  const params = new URLSearchParams({
    keywords: query,
    location: location || "Malaysia",
    start: "0",
  });
  if (remoteOnly) {
    params.set("f_WT", "2");
  }

  const res = await fetch(
    `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?${params.toString()}`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(12_000),
    }
  );

  if (!res.ok) {
    throw new Error(`LinkedIn returned HTTP ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const listings: JobListing[] = [];

  $("li").each((_, el) => {
    if (listings.length >= limit) return;
    const card = $(el);
    const title = card.find(".base-search-card__title").text().trim();
    const company = card.find(".base-search-card__subtitle").text().trim();
    const loc = card.find(".job-search-card__location").text().trim() || location;
    const url = card.find("a.base-card__full-link").attr("href")?.split("?")[0] || "";
    const urn = card.find(".base-card").attr("data-entity-urn") || "";
    const jobId = urn.split(":").pop();
    const postedAt = card.find("time").attr("datetime") || card.find("time").text().trim() || "Recent";
    const salary = card.find(".job-search-card__salary-info").text().trim() || undefined;

    if (title && company && url) {
      listings.push({
        id: `linkedin-${jobId || listings.length}`,
        title,
        company,
        location: loc,
        source: "linkedin",
        url,
        postedAt,
        salary,
        description: "", // Fetched on demand via /api/jobs/detail
        jobId,
      });
    }
  });

  return listings;
}

async function searchRemotive(query: string, limit: number): Promise<JobListing[]> {
  const res = await fetch(
    `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=${limit}`,
    {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    }
  );
  if (!res.ok) {
    throw new Error(`Remotive HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    jobs?: Array<{
      id: number;
      title: string;
      company_name: string;
      candidate_required_location?: string;
      url: string;
      publication_date?: string;
      salary?: string;
      description?: string;
    }>;
  };

  return (data.jobs || []).slice(0, limit).map((j) => ({
    id: `remotive-${j.id}`,
    title: j.title,
    company: j.company_name,
    location: j.candidate_required_location || "Remote (Worldwide)",
    source: "remotive",
    url: j.url,
    postedAt: j.publication_date ? j.publication_date.slice(0, 10) : "Recent",
    salary: j.salary || undefined,
    description: j.description ? stripHtml(j.description) : "",
  }));
}

async function searchJobicy(query: string, limit: number): Promise<JobListing[]> {
  const tag = query.trim().split(/\s+/)[0] || "software";
  const res = await fetch(
    `https://jobicy.com/api/v2/remote-jobs?count=${Math.min(limit, 20)}&tag=${encodeURIComponent(tag)}`,
    {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    }
  );
  if (!res.ok) {
    throw new Error(`Jobicy HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    jobs?: Array<{
      id: number;
      jobTitle: string;
      companyName: string;
      jobGeo?: string;
      url: string;
      pubDate?: string;
      annualSalaryMin?: string;
      annualSalaryMax?: string;
      salaryCurrency?: string;
      jobDescription?: string;
    }>;
  };

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const items = data.jobs || [];
  const filtered = items.filter((j) => {
    const hay = `${j.jobTitle} ${j.jobDescription || ""}`.toLowerCase();
    return words.some((w) => hay.includes(w));
  });

  return (filtered.length > 0 ? filtered : items).slice(0, limit).map((j) => ({
    id: `jobicy-${j.id}`,
    title: j.jobTitle,
    company: j.companyName,
    location: j.jobGeo || "Remote",
    source: "jobicy",
    url: j.url,
    postedAt: j.pubDate ? j.pubDate.slice(0, 10) : "Recent",
    salary:
      j.annualSalaryMin && j.annualSalaryMax
        ? `${j.salaryCurrency || "USD"} ${j.annualSalaryMin}–${j.annualSalaryMax}`
        : undefined,
    description: j.jobDescription ? stripHtml(j.jobDescription) : "",
  }));
}

export async function searchJobs(params: {
  query: string;
  location?: string;
  sources?: JobSource[];
  remoteOnly?: boolean;
  limit?: number;
}): Promise<{ jobs: JobListing[]; sourceStatuses: SourceStatus[] }> {
  const {
    query,
    location = "Kuala Lumpur, Malaysia",
    sources = ["linkedin", "remotive", "jobicy"],
    remoteOnly = false,
    limit = 10,
  } = params;

  const activeSources: JobSource[] = sources.length ? sources : ["linkedin", "remotive", "jobicy"];

  const tasks = activeSources.map(async (src): Promise<{ source: JobSource; jobs: JobListing[] }> => {
    if (src === "linkedin") {
      return { source: src, jobs: await searchLinkedIn(query, location, remoteOnly, limit) };
    }
    if (src === "remotive") {
      return { source: src, jobs: await searchRemotive(query, limit) };
    }
    return { source: src, jobs: await searchJobicy(query, limit) };
  });

  const settled = await Promise.allSettled(tasks);
  const sourceStatuses: SourceStatus[] = [];
  const allJobs: JobListing[] = [];

  settled.forEach((res, idx) => {
    const src = activeSources[idx];
    if (res.status === "fulfilled") {
      sourceStatuses.push({ source: src, count: res.value.jobs.length });
      allJobs.push(...res.value.jobs);
    } else {
      sourceStatuses.push({
        source: src,
        count: 0,
        error: res.reason instanceof Error ? res.reason.message : "Failed",
      });
    }
  });

  // Deduplicate by normalized title + company
  const seen = new Set<string>();
  const deduped = allJobs.filter((j) => {
    const key = `${j.title.toLowerCase().trim()}|${j.company.toLowerCase().trim()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { jobs: deduped, sourceStatuses };
}

export async function fetchJobDetail(params: {
  source: string;
  jobId?: string;
  url: string;
}): Promise<string> {
  if (params.source === "linkedin" && params.jobId) {
    try {
      return await fetchLinkedInJobDetail(params.jobId);
    } catch {
      // Fall back to direct HTML / Jina Reader when LinkedIn guest detail rate-limits (429)
      if (params.url) {
        return parseJobUrl(params.url);
      }
    }
  }
  return parseJobUrl(params.url);
}
