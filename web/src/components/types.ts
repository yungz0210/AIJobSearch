import type React from "react";
import type { ProviderId, ProviderKeys, RouterMeta } from "@/lib/ai-router";
import type { JobListing, SourceStatus } from "@/lib/job-search";
import type {
  CoverLetterPayload,
  EmployabilityRoadmap,
  JobAnalysis,
  MarketDemandReport,
  MatchEvaluation,
  ReviewFeedback,
  TailoredResumePayload,
} from "@/lib/schemas";

export type NavTab = "jobs" | "studio" | "saved" | "market" | "employability" | "interview";

export interface ProviderStatusInfo {
  id: ProviderId;
  label: string;
  description: string;
  freeSignupUrl: string;
  models: string[];
  configuredOnServer: boolean;
  configuredTotal: boolean;
  keyCount: number;
  cooldowns: Array<{ model: string; secondsLeft: number; reason: string }>;
}

export interface StepTrace {
  step: string;
  meta: RouterMeta;
}

export interface StudioResult {
  jobAnalysis: JobAnalysis;
  matchEvaluation: MatchEvaluation;
  tailoredResume: TailoredResumePayload;
  coverLetter: CoverLetterPayload;
  review: ReviewFeedback;
  resumeHtml: string;
  coverLetterHtml: string;
  resumeMarkdown: string;
  coverLetterMarkdown: string;
  traces: StepTrace[];
}

export interface SavedApplication {
  id: string;
  createdAt: string;
  jobUrl?: string;
  jobTitle: string;
  company: string;
  matchScore: number;
  atsScore: number;
  passedAts: boolean;
  result: StudioResult;
}

export interface SavedJob {
  savedAt: string;
  job: JobListing;
}

export interface SharedAppProps {
  baseResume: string;
  setBaseResume: (val: string) => void;
  selectedJobText: string;
  setSelectedJobText: (val: string) => void;
  selectedJobUrl: string;
  setSelectedJobUrl: (val: string) => void;
  studioResult: StudioResult | null;
  setStudioResult: (r: StudioResult | null) => void;
  activeSavedAppId: string | null;
  setActiveSavedAppId: (id: string | null) => void;
  jobSearchJobs: JobListing[];
  setJobSearchJobs: React.Dispatch<React.SetStateAction<JobListing[]>>;
  jobSearchStatuses: SourceStatus[];
  setJobSearchStatuses: (s: SourceStatus[]) => void;
  savedApplications: SavedApplication[];
  saveApplication: (result: StudioResult, jobUrl?: string) => string;
  updateSavedApplication: (id: string, updated: StudioResult) => void;
  deleteSavedApplication: (id: string) => void;
  savedJobs: SavedJob[];
  toggleSaveJob: (job: JobListing) => void;
  updateSavedJobDescription: (jobId: string, description: string) => void;
  isJobSaved: (jobId: string) => boolean;
  marketCorpus: string;
  setMarketCorpus: (val: string) => void;
  navigateTo: (tab: NavTab) => void;
  providerKeys: ProviderKeys;
  preferredProvider: ProviderId | "auto";
  rapidApiKey: string;
  marketReport: MarketDemandReport | null;
  setMarketReport: (r: MarketDemandReport | null) => void;
  roadmap: EmployabilityRoadmap | null;
  setRoadmap: (r: EmployabilityRoadmap | null) => void;
  openSettings: () => void;
}

export async function safeJson<T>(res: Response): Promise<T & { error?: string }> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T & { error?: string };
  } catch {
    throw new Error(`Server returned HTTP ${res.status}: ${text.slice(0, 180) || res.statusText}`);
  }
}

export function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function openPrintWindow(html: string, fallbackFilename: string) {
  const win = window.open("", "_blank", "width=900,height=1050");
  if (!win) {
    triggerDownload(fallbackFilename, html, "text/html");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
}

export function formatPlainCoverLetter(cl: CoverLetterPayload): string {
  return [
    `Dear ${cl.recipient_name || "Hiring Team"},`,
    "",
    cl.opening_paragraph,
    "",
    ...(cl.body_paragraphs || []).flatMap((p) => [p, ""]),
    cl.call_to_action,
    "",
    "Sincerely,",
    cl.sender_name,
  ].join("\n");
}

export function formatPlainResume(r: TailoredResumePayload): string {
  const c = r.contact_info;
  const contacts = [c.email, c.phone, c.location, c.linkedin, c.github, c.website].filter(Boolean);
  const lines: string[] = [c.full_name, contacts.join(" | "), ""];

  if (r.summary) {
    lines.push("PROFESSIONAL SUMMARY", r.summary, "");
  }
  if (r.work_experience?.length) {
    lines.push("EXPERIENCE");
    for (const exp of r.work_experience) {
      lines.push(`${exp.role} | ${exp.company}${exp.location ? ` (${exp.location})` : ""} — ${exp.dates}`);
      for (const b of exp.achievements || []) lines.push(`• ${b}`);
      lines.push("");
    }
  }
  if (r.technical_skills?.length) {
    lines.push("SKILLS");
    for (const s of r.technical_skills) {
      lines.push(`${s.category}: ${s.skills.join(", ")}`);
    }
    lines.push("");
  }
  if (r.education?.length) {
    lines.push("EDUCATION");
    for (const e of r.education) {
      lines.push(`${e.degree} — ${e.institution} (${e.graduation_year})${e.details ? ` | ${e.details}` : ""}`);
    }
    lines.push("");
  }
  if (r.certifications_or_projects?.length) {
    lines.push("PROJECTS & CERTIFICATIONS");
    for (const p of r.certifications_or_projects) {
      lines.push(`${p.name}: ${p.description}${p.url ? ` (${p.url})` : ""}`);
    }
  }
  return lines.join("\n").trim();
}
