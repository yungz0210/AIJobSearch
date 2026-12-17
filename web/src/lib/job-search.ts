import * as cheerio from "cheerio";
import { fetchLinkedInJobDetail, parseJobUrl } from "./parser";

export type JobSource = "linkedin" | "jsearch" | "remotive" | "jobicy" | "himalayas";

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  source: JobSource;
  publisher?: string;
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

interface RegionInfo {
  region: "my" | "sg" | "apac" | "uk" | "eu" | "us" | "global";
  countryCode: string;
  jobicyGeo: string;
  allowWorldwide: boolean;
  includeRegex: RegExp;
  excludeRegex: RegExp | null;
}

function detectRegion(location: string): RegionInfo {
  const loc = (location || "").toLowerCase();

  if (/(malaysia|kuala lumpur|\bkl\b|selangor|cyberjaya|petaling jaya|penang|johor|sarawak|sabah|putrajaya)/i.test(loc)) {
    return {
      region: "my",
      countryCode: "my",
      jobicyGeo: "apac",
      allowWorldwide: true,
      includeRegex: /(malaysia|kuala lumpur|selangor|penang|johor|apac|asia|southeast asia|\bsea\b|worldwide|anywhere|global)/i,
      excludeRegex: /(\busa\b|united states|\bu\.s\.?\b|north america|canada|\blatam\b|south america|\buk\b|united kingdom|europe|\bemea\b|germany|france|australia only|us only|us remote|americas)/i,
    };
  }

  if (/singapore/i.test(loc)) {
    return {
      region: "sg",
      countryCode: "sg",
      jobicyGeo: "apac",
      allowWorldwide: true,
      includeRegex: /(singapore|apac|asia|southeast asia|\bsea\b|worldwide|anywhere|global)/i,
      excludeRegex: /(\busa\b|united states|\bu\.s\.?\b|north america|canada|\blatam\b|south america|\buk\b|united kingdom|europe|\bemea\b|germany|france|us only|us remote|americas)/i,
    };
  }

  if (/(apac|asia|japan|india|indonesia|philippines|thailand|vietnam|australia)/i.test(loc)) {
    return {
      region: "apac",
      countryCode: "sg",
      jobicyGeo: "apac",
      allowWorldwide: true,
      includeRegex: /(apac|asia|australia|worldwide|anywhere|global)/i,
      excludeRegex: /(\busa\b|united states|\bu\.s\.?\b|north america|canada|\blatam\b|europe|\bemea\b|us only|us remote|americas)/i,
    };
  }

  if (/(\buk\b|united kingdom|london)/i.test(loc)) {
    return {
      region: "uk",
      countryCode: "gb",
      jobicyGeo: "uk",
      allowWorldwide: true,
      includeRegex: /(\buk\b|united kingdom|london|europe|emea|worldwide|anywhere|global)/i,
      excludeRegex: /(\busa\b|united states|north america|canada|us only|us remote|apac only)/i,
    };
  }

  if (/(europe|\beu\b|germany|france|netherlands|berlin|amsterdam)/i.test(loc)) {
    return {
      region: "eu",
      countryCode: "de",
      jobicyGeo: "europe",
      allowWorldwide: true,
      includeRegex: /(europe|\beu\b|emea|germany|france|netherlands|worldwide|anywhere|global)/i,
      excludeRegex: /(\busa\b|united states|north america|us only|us remote|apac only)/i,
    };
  }

  if (/(\busa\b|united states|new york|san francisco|remote.*us)/i.test(loc)) {
    return {
      region: "us",
      countryCode: "us",
      jobicyGeo: "usa",
      allowWorldwide: true,
      includeRegex: /(\busa\b|united states|north america|americas|worldwide|anywhere|global)/i,
      excludeRegex: /(europe only|uk only|apac only|asia only)/i,
    };
  }

  return {
    region: "global",
    countryCode: "us",
    jobicyGeo: "anywhere",
    allowWorldwide: true,
    includeRegex: /(worldwide|anywhere|global|remote)/i,
    excludeRegex: null,
  };
}

function isLocationCompatible(jobLocation: string, info: RegionInfo): boolean {
  const loc = (jobLocation || "").trim();
  if (!loc) return info.allowWorldwide;
  if (info.includeRegex.test(loc)) return true;
  if (info.excludeRegex && info.excludeRegex.test(loc)) return false;
  // For strict regional searches (MY/SG/APAC/UK/EU), require explicit inclusion or worldwide
  if (info.region !== "global" && info.region !== "us") {
    return false;
  }
  return true;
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
    location: location || "Kuala Lumpur, Malaysia",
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
        "Accept-Language": "en-MY,en;q=0.9",
      },
      signal: AbortSignal.timeout(12_000),
    }
  );

  if (!res.ok) {
    throw new Error(`LinkedIn rate-limited (HTTP ${res.status})`);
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
        publisher: "LinkedIn",
        url,
        postedAt,
        salary,
        description: "",
        jobId,
      });
    }
  });

  return listings;
}

async function searchJSearch(
  query: string,
  location: string,
  regionInfo: RegionInfo,
  remoteOnly: boolean,
  limit: number,
  rapidApiKey?: string
): Promise<JobListing[]> {
  const apiKey = (rapidApiKey || process.env.RAPIDAPI_KEY || "").trim();
  if (!apiKey) {
    throw new Error("Add a free RapidAPI JSearch key in Settings to fetch JobStreet & LinkedIn MY");
  }

  const params = new URLSearchParams({
    query: `${query} in ${location}`,
    page: "1",
    num_pages: "1",
    country: regionInfo.countryCode,
  });
  if (remoteOnly) {
    params.set("remote_jobs_only", "true");
  }

  const res = await fetch(`https://jsearch.p.rapidapi.com/search?${params.toString()}`, {
    headers: {
      "X-RapidAPI-Key": apiKey,
      "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    throw new Error(`JSearch HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    data?: Array<{
      job_id: string;
      job_title: string;
      employer_name: string;
      job_publisher?: string;
      job_city?: string;
      job_state?: string;
      job_country?: string;
      job_is_remote?: boolean;
      job_apply_link?: string;
      job_google_link?: string;
      job_posted_at_datetime_utc?: string;
      job_min_salary?: number;
      job_max_salary?: number;
      job_salary_currency?: string;
      job_description?: string;
    }>;
  };

  return (json.data || []).slice(0, limit).map((j) => {
    const locParts = [j.job_city, j.job_state, j.job_country].filter(Boolean);
    const loc = locParts.length ? locParts.join(", ") : j.job_is_remote ? "Remote" : location;
    const salary =
      j.job_min_salary && j.job_max_salary
        ? `${j.job_salary_currency || ""} ${j.job_min_salary}–${j.job_max_salary}`.trim()
        : undefined;

    return {
      id: `jsearch-${j.job_id}`,
      title: j.job_title,
      company: j.employer_name || "Company",
      location: loc,
      source: "jsearch",
      publisher: j.job_publisher || "JobStreet / Aggregator",
      url: j.job_apply_link || j.job_google_link || "",
      postedAt: j.job_posted_at_datetime_utc ? j.job_posted_at_datetime_utc.slice(0, 10) : "Recent",
      salary,
      description: j.job_description ? j.job_description.trim().slice(0, 18_000) : "",
    };
  });
}

async function searchRemotive(
  query: string,
  regionInfo: RegionInfo,
  limit: number
): Promise<JobListing[]> {
  const res = await fetch(
    `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=40`,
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

  return (data.jobs || [])
    .filter((j) => isLocationCompatible(j.candidate_required_location || "Worldwide", regionInfo))
    .slice(0, limit)
    .map((j) => ({
      id: `remotive-${j.id}`,
      title: j.title,
      company: j.company_name,
      location: j.candidate_required_location || "Worldwide (Remote)",
      source: "remotive",
      publisher: "Remotive",
      url: j.url,
      postedAt: j.publication_date ? j.publication_date.slice(0, 10) : "Recent",
      salary: j.salary || undefined,
      description: j.description ? stripHtml(j.description) : "",
    }));
}

async function searchJobicy(
  query: string,
  regionInfo: RegionInfo,
  limit: number
): Promise<JobListing[]> {
  const tag = query.trim().split(/\s+/)[0] || "software";
  const params = new URLSearchParams({
    count: "20",
    tag,
  });
  if (regionInfo.jobicyGeo && regionInfo.jobicyGeo !== "anywhere") {
    params.set("geo", regionInfo.jobicyGeo);
  }

  const res = await fetch(`https://jobicy.com/api/v2/remote-jobs?${params.toString()}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(12_000),
  });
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
  const regionFiltered = (data.jobs || []).filter((j) =>
    isLocationCompatible(j.jobGeo || "", regionInfo)
  );
  const keywordMatched = regionFiltered.filter((j) => {
    const hay = `${j.jobTitle} ${j.jobDescription || ""}`.toLowerCase();
    return words.some((w) => hay.includes(w));
  });

  return (keywordMatched.length > 0 ? keywordMatched : regionFiltered)
    .slice(0, limit)
    .map((j) => ({
      id: `jobicy-${j.id}`,
      title: j.jobTitle,
      company: j.companyName,
      location: j.jobGeo || "APAC / Remote",
      source: "jobicy",
      publisher: "Jobicy",
      url: j.url,
      postedAt: j.pubDate ? j.pubDate.slice(0, 10) : "Recent",
      salary:
        j.annualSalaryMin && j.annualSalaryMax
          ? `${j.salaryCurrency || "USD"} ${j.annualSalaryMin}–${j.annualSalaryMax}`
          : undefined,
      description: j.jobDescription ? stripHtml(j.jobDescription) : "",
    }));
}

async function searchHimalayas(
  query: string,
  regionInfo: RegionInfo,
  limit: number
): Promise<JobListing[]> {
  const res = await fetch(
    `https://himalayas.app/jobs/api/search?q=${encodeURIComponent(query)}&worldwide=true`,
    {
      headers: { Accept: "application/json", "User-Agent": "AIJobSearchStudio/1.0" },
      signal: AbortSignal.timeout(12_000),
    }
  );
  if (!res.ok) {
    throw new Error(`Himalayas HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    jobs?: Array<{
      guid?: string;
      title: string;
      companyName: string;
      locationRestrictions?: string[];
      applicationLink?: string;
      pubDate?: number;
      minSalary?: number;
      maxSalary?: number;
      currency?: string;
      description?: string;
    }>;
  };

  return (data.jobs || [])
    .filter((j) => {
      const locs = j.locationRestrictions?.length ? j.locationRestrictions.join(", ") : "Worldwide";
      return isLocationCompatible(locs, regionInfo);
    })
    .slice(0, limit)
    .map((j, idx) => {
      const locs = j.locationRestrictions?.length ? j.locationRestrictions.join(", ") : "Worldwide (Remote)";
      return {
        id: `himalayas-${j.guid || idx}`,
        title: j.title,
        company: j.companyName,
        location: locs,
        source: "himalayas",
        publisher: "Himalayas",
        url: j.applicationLink || "https://himalayas.app/jobs",
        postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString().slice(0, 10) : "Recent",
        salary:
          j.minSalary && j.maxSalary
            ? `${j.currency || "USD"} ${j.minSalary}–${j.maxSalary}`
            : undefined,
        description: j.description ? stripHtml(j.description) : "",
      };
    });
}

export async function searchJobs(params: {
  query: string;
  location?: string;
  sources?: JobSource[];
  remoteOnly?: boolean;
  limit?: number;
  rapidApiKey?: string;
}): Promise<{ jobs: JobListing[]; sourceStatuses: SourceStatus[]; region: string }> {
  const {
    query,
    location = "Kuala Lumpur, Malaysia",
    sources = ["linkedin", "jobicy", "remotive", "himalayas"],
    remoteOnly = false,
    limit = 10,
    rapidApiKey,
  } = params;

  const regionInfo = detectRegion(location);
  const activeSources: JobSource[] = sources.length
    ? sources
    : ["linkedin", "jobicy", "remotive", "himalayas"];

  const tasks = activeSources.map(async (src): Promise<{ source: JobSource; jobs: JobListing[] }> => {
    if (src === "linkedin") {
      return { source: src, jobs: await searchLinkedIn(query, location, remoteOnly, limit) };
    }
    if (src === "jsearch") {
      return {
        source: src,
        jobs: await searchJSearch(query, location, regionInfo, remoteOnly, limit, rapidApiKey),
      };
    }
    if (src === "remotive") {
      return { source: src, jobs: await searchRemotive(query, regionInfo, limit) };
    }
    if (src === "himalayas") {
      return { source: src, jobs: await searchHimalayas(query, regionInfo, limit) };
    }
    return { source: src, jobs: await searchJobicy(query, regionInfo, limit) };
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

  // Prioritize local board hits (JSearch / LinkedIn) above global remote feeds
  const rank: Record<JobSource, number> = {
    jsearch: 0,
    linkedin: 1,
    jobicy: 2,
    himalayas: 3,
    remotive: 4,
  };
  deduped.sort((a, b) => rank[a.source] - rank[b.source]);

  return { jobs: deduped, sourceStatuses, region: regionInfo.region };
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
      if (params.url) {
        return parseJobUrl(params.url);
      }
    }
  }
  return parseJobUrl(params.url);
}
