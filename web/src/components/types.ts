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
  jobSearchJobs: JobListing[];
  setJobSearchJobs: React.Dispatch<React.SetStateAction<JobListing[]>>;
  jobSearchStatuses: SourceStatus[];
  setJobSearchStatuses: (s: SourceStatus[]) => void;
  savedApplications: SavedApplication[];
  saveApplication: (result: StudioResult, jobUrl?: string) => void;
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
    // Mobile browsers often block pop-ups; fall back to HTML download
    triggerDownload(fallbackFilename, html, "text/html");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
}
