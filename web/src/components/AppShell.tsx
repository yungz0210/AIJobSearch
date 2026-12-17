"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  FileText,
  Mic,
  Radar,
  Search,
  Settings,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import type { ProviderId, ProviderKeys } from "@/lib/ai-router";
import type { JobListing, SourceStatus } from "@/lib/job-search";
import type { EmployabilityRoadmap, MarketDemandReport } from "@/lib/schemas";
import { EmployabilityView } from "./EmployabilityView";
import { InterviewView } from "./InterviewView";
import { JobSearchView } from "./JobSearchView";
import { MarketRadarView } from "./MarketRadarView";
import { SavedLibraryView } from "./SavedLibraryView";
import { SettingsModal } from "./SettingsModal";
import { StudioView } from "./StudioView";
import type {
  NavTab,
  ProviderStatusInfo,
  SavedApplication,
  SavedJob,
  StudioResult,
} from "./types";

const STORAGE_KEYS = {
  resume: "aijobsearch_base_resume",
  keys: "aijobsearch_provider_keys",
  preferred: "aijobsearch_preferred_provider",
  rapidapi: "aijobsearch_rapidapi_key",
  savedApps: "aijobsearch_saved_applications",
  savedJobs: "aijobsearch_saved_jobs",
};

const NAV_ITEMS: Array<{ id: NavTab; label: string; subtitle: string; icon: typeof FileText }> = [
  { id: "jobs", label: "Job Finder", subtitle: "JobStreet, LinkedIn & Remote", icon: Search },
  { id: "studio", label: "Application Studio", subtitle: "Tailored Resume & Cover Letter", icon: FileText },
  { id: "saved", label: "Saved Library", subtitle: "Saved Resumes & Jobs", icon: Bookmark },
  { id: "market", label: "Market Radar", subtitle: "Skill Pulse & Salary Intel", icon: Radar },
  { id: "employability", label: "Employability", subtitle: "80/20 Gaps & 30/60/90 Sprints", icon: Target },
  { id: "interview", label: "Interview Simulator", subtitle: "Tough Gap STAR Drills", icon: Mic },
];

export function AppShell() {
  const [activeTab, setActiveTab] = useState<NavTab>("studio");
  const [baseResume, setBaseResume] = useState("");
  const [selectedJobText, setSelectedJobText] = useState("");
  const [selectedJobUrl, setSelectedJobUrl] = useState("");
  const [studioResult, setStudioResult] = useState<StudioResult | null>(null);
  const [activeSavedAppId, setActiveSavedAppId] = useState<string | null>(null);
  const [jobSearchJobs, setJobSearchJobs] = useState<JobListing[]>([]);
  const [jobSearchStatuses, setJobSearchStatuses] = useState<SourceStatus[]>([]);
  const [savedApplications, setSavedApplications] = useState<SavedApplication[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [marketCorpus, setMarketCorpus] = useState("");
  const [providerKeys, setProviderKeys] = useState<ProviderKeys>({});
  const [preferredProvider, setPreferredProvider] = useState<ProviderId | "auto">("auto");
  const [rapidApiKey, setRapidApiKey] = useState("");
  const [marketReport, setMarketReport] = useState<MarketDemandReport | null>(null);
  const [roadmap, setRoadmap] = useState<EmployabilityRoadmap | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statuses, setStatuses] = useState<ProviderStatusInfo[]>([]);
  const [refreshingStatuses, setRefreshingStatuses] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage asynchronously and fetch initial provider statuses once
  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      let loadedKeys: ProviderKeys = {};
      try {
        const savedResume = localStorage.getItem(STORAGE_KEYS.resume);
        if (savedResume) setBaseResume(savedResume);

        const savedKeys = localStorage.getItem(STORAGE_KEYS.keys);
        if (savedKeys) {
          loadedKeys = JSON.parse(savedKeys) as ProviderKeys;
          setProviderKeys(loadedKeys);
        }

        const savedPref = localStorage.getItem(STORAGE_KEYS.preferred) as ProviderId | "auto" | null;
        if (savedPref) setPreferredProvider(savedPref);

        const savedRapid = localStorage.getItem(STORAGE_KEYS.rapidapi);
        if (savedRapid) setRapidApiKey(savedRapid);

        const savedAppsRaw = localStorage.getItem(STORAGE_KEYS.savedApps);
        if (savedAppsRaw) {
          const parsedApps = JSON.parse(savedAppsRaw) as SavedApplication[];
          if (Array.isArray(parsedApps)) setSavedApplications(parsedApps);
        }

        const savedJobsRaw = localStorage.getItem(STORAGE_KEYS.savedJobs);
        if (savedJobsRaw) {
          const parsedJobs = JSON.parse(savedJobsRaw) as SavedJob[];
          if (Array.isArray(parsedJobs)) setSavedJobs(parsedJobs);
        }
      } catch {
        // ignore storage errors
      } finally {
        if (active) setHydrated(true);
      }

      try {
        const res = await fetch("/api/providers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ providerKeys: loadedKeys }),
        });
        if (res.ok && active) {
          const data = (await res.json()) as { providers: ProviderStatusInfo[] };
          setStatuses(data.providers);
        }
      } catch {
        // ignore network errors during initial status check
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist to localStorage after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.resume, baseResume);
    } catch {
      // ignore
    }
  }, [baseResume, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.keys, JSON.stringify(providerKeys));
      localStorage.setItem(STORAGE_KEYS.preferred, preferredProvider);
      localStorage.setItem(STORAGE_KEYS.rapidapi, rapidApiKey);
    } catch {
      // ignore
    }
  }, [providerKeys, preferredProvider, rapidApiKey, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.savedApps, JSON.stringify(savedApplications.slice(0, 20)));
    } catch {
      // ignore storage quota errors
    }
  }, [savedApplications, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.savedJobs, JSON.stringify(savedJobs.slice(0, 50)));
    } catch {
      // ignore storage quota errors
    }
  }, [savedJobs, hydrated]);

  const saveApplication = useCallback((result: StudioResult, jobUrl?: string): string => {
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const entry: SavedApplication = {
      id,
      createdAt: new Date().toISOString(),
      jobUrl,
      jobTitle: result.jobAnalysis.title,
      company: result.jobAnalysis.company,
      matchScore: result.matchEvaluation.overall_score,
      atsScore: result.review.ats_score,
      passedAts: result.review.pass_review,
      result,
    };

    setSavedApplications((prev) => [entry, ...prev].slice(0, 20));
    setActiveSavedAppId(id);
    return id;
  }, []);

  const updateSavedApplication = useCallback((id: string, updated: StudioResult) => {
    setSavedApplications((prev) =>
      prev.map((app) =>
        app.id === id
          ? {
              ...app,
              jobTitle: updated.jobAnalysis.title,
              company: updated.jobAnalysis.company,
              result: updated,
            }
          : app
      )
    );
  }, []);

  const deleteSavedApplication = useCallback(
    (id: string) => {
      setSavedApplications((prev) => prev.filter((a) => a.id !== id));
      if (activeSavedAppId === id) {
        setActiveSavedAppId(null);
      }
    },
    [activeSavedAppId]
  );

  const toggleSaveJob = useCallback((job: JobListing) => {
    setSavedJobs((prev) => {
      const exists = prev.some((item) => item.job.id === job.id);
      if (exists) {
        return prev.filter((item) => item.job.id !== job.id);
      }
      return [{ savedAt: new Date().toISOString(), job }, ...prev].slice(0, 50);
    });
  }, []);

  const updateSavedJobDescription = useCallback((jobId: string, description: string) => {
    setSavedJobs((prev) =>
      prev.map((item) =>
        item.job.id === jobId ? { ...item, job: { ...item.job, description } } : item
      )
    );
  }, []);

  const isJobSaved = useCallback(
    (jobId: string) => savedJobs.some((item) => item.job.id === jobId),
    [savedJobs]
  );

  const refreshStatuses = useCallback(async () => {
    setRefreshingStatuses(true);
    try {
      const res = await fetch("/api/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerKeys }),
      });
      if (res.ok) {
        const data = (await res.json()) as { providers: ProviderStatusInfo[] };
        setStatuses(data.providers);
      }
    } catch {
      // ignore
    } finally {
      setRefreshingStatuses(false);
    }
  }, [providerKeys]);

  const readyCount = statuses.filter((s) => s.configuredTotal).length;
  const savedCount = savedApplications.length + savedJobs.length;

  const sharedProps = {
    baseResume,
    setBaseResume,
    selectedJobText,
    setSelectedJobText,
    selectedJobUrl,
    setSelectedJobUrl,
    studioResult,
    setStudioResult,
    activeSavedAppId,
    setActiveSavedAppId,
    jobSearchJobs,
    setJobSearchJobs,
    jobSearchStatuses,
    setJobSearchStatuses,
    savedApplications,
    saveApplication,
    updateSavedApplication,
    deleteSavedApplication,
    savedJobs,
    toggleSaveJob,
    updateSavedJobDescription,
    isJobSaved,
    marketCorpus,
    setMarketCorpus,
    navigateTo: setActiveTab,
    providerKeys,
    preferredProvider,
    rapidApiKey,
    marketReport,
    setMarketReport,
    roadmap,
    setRoadmap,
    openSettings: () => setSettingsOpen(true),
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="border-b border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between px-4 py-3.5 sm:px-5 sm:py-4 lg:border-b lg:border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold leading-tight text-slate-900">AI Job Search</p>
                <p className="text-[11px] font-medium text-slate-500">Career Acceleration Studio</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Settings className="h-3.5 w-3.5" />
              AI ({readyCount}/4)
            </button>
          </div>

          <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:gap-1.5 lg:p-4">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex shrink-0 items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition sm:gap-3 sm:px-3.5 sm:py-2.5 ${
                    active
                      ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-blue-600" : "text-slate-400"}`} />
                    <div>
                      <p className="text-xs font-semibold leading-tight sm:text-sm">{item.label}</p>
                      <p className="hidden text-[11px] text-slate-500 lg:block">{item.subtitle}</p>
                    </div>
                  </div>
                  {item.id === "saved" && savedCount > 0 && (
                    <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {savedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Desktop AI Router Status Footer */}
          <div className="hidden border-t border-slate-200 p-4 lg:block">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Zap className="h-3.5 w-3.5 text-blue-600" />
                  Free AI Fallback Router
                </span>
                <Settings className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    readyCount > 0 ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                <span className="text-xs font-medium text-slate-600">
                  {readyCount > 0
                    ? `${readyCount} of 4 free providers ready`
                    : "Click to add a free AI key"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Gemini → OpenRouter → Groq → Cerebras
              </p>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 p-3.5 sm:p-6 lg:p-8">
          {activeTab === "jobs" && <JobSearchView {...sharedProps} />}
          {activeTab === "studio" && <StudioView {...sharedProps} />}
          {activeTab === "saved" && <SavedLibraryView {...sharedProps} />}
          {activeTab === "market" && <MarketRadarView {...sharedProps} />}
          {activeTab === "employability" && <EmployabilityView {...sharedProps} />}
          {activeTab === "interview" && <InterviewView {...sharedProps} />}
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => {
          setSettingsOpen(false);
          refreshStatuses();
        }}
        providerKeys={providerKeys}
        setProviderKeys={setProviderKeys}
        preferredProvider={preferredProvider}
        setPreferredProvider={setPreferredProvider}
        rapidApiKey={rapidApiKey}
        setRapidApiKey={setRapidApiKey}
        statuses={statuses}
        onRefreshStatuses={refreshStatuses}
        refreshing={refreshingStatuses}
      />
    </div>
  );
}
