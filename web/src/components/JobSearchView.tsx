"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  MapPin,
  Radar,
  Search,
  Sparkles,
} from "lucide-react";
import type { JobListing, JobSource, SourceStatus } from "@/lib/job-search";
import { FormattedJobText } from "./FormattedJobText";
import { safeJson, type SharedAppProps } from "./types";

const LOCATION_PRESETS = [
  "Kuala Lumpur, Malaysia",
  "Selangor, Malaysia",
  "Cyberjaya, Malaysia",
  "Penang, Malaysia",
  "Johor Bahru, Malaysia",
  "Malaysia",
  "Singapore",
  "APAC (Remote)",
  "United Kingdom",
  "United States",
  "Remote (Worldwide)",
];

const SOURCE_OPTIONS: Array<{ id: JobSource; label: string }> = [
  { id: "linkedin", label: "LinkedIn" },
  { id: "jsearch", label: "JobStreet & LinkedIn (JSearch)" },
  { id: "jobicy", label: "Jobicy (Regional / APAC)" },
  { id: "himalayas", label: "Himalayas (Worldwide)" },
  { id: "remotive", label: "Remotive (Region-Filtered)" },
];

function buildDirectBoardLinks(query: string, loc: string) {
  const q = query.trim() || "Software Engineer";
  const where = loc.trim() || "Kuala Lumpur";
  const roleSlug = q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const whereClean = where.split(",")[0].trim();
  const whereSlug = whereClean.replace(/\s+/g, "-");
  const isSg = /singapore/i.test(where);

  return [
    {
      label: isSg ? "JobStreet SG" : "JobStreet MY",
      url: isSg
        ? `https://sg.jobstreet.com/${roleSlug}-jobs`
        : `https://my.jobstreet.com/${roleSlug}-jobs/in-${encodeURIComponent(whereSlug)}`,
    },
    {
      label: isSg ? "LinkedIn SG" : "LinkedIn MY",
      url: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(q)}&location=${encodeURIComponent(where)}`,
    },
    {
      label: isSg ? "Indeed SG" : "Indeed MY",
      url: isSg
        ? `https://sg.indeed.com/jobs?q=${encodeURIComponent(q)}&l=${encodeURIComponent(whereClean)}`
        : `https://malaysia.indeed.com/jobs?q=${encodeURIComponent(q)}&l=${encodeURIComponent(whereClean)}`,
    },
    {
      label: "Hiredly MY",
      url: `https://my.hiredly.com/jobs?keyword=${encodeURIComponent(q)}`,
    },
  ];
}

export function JobSearchView({
  setSelectedJobText,
  setSelectedJobUrl,
  jobSearchJobs: jobs,
  setJobSearchJobs: setJobs,
  jobSearchStatuses: sourceStatuses,
  setJobSearchStatuses: setSourceStatuses,
  toggleSaveJob,
  isJobSaved,
  setMarketCorpus,
  rapidApiKey,
  openSettings,
  navigateTo,
}: SharedAppProps) {
  const [query, setQuery] = useState("Software Engineer");
  const [location, setLocation] = useState("Kuala Lumpur, Malaysia");
  const [customLocation, setCustomLocation] = useState("");
  const [sources, setSources] = useState<JobSource[]>([
    "linkedin",
    "jsearch",
    "jobicy",
    "himalayas",
    "remotive",
  ]);
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [tailoringId, setTailoringId] = useState<string | null>(null);

  const activeLocation = customLocation.trim() || location;
  const directLinks = buildDirectBoardLinks(query, activeLocation);

  const toggleSource = (src: JobSource) => {
    setSources((prev) =>
      prev.includes(src) ? (prev.length > 1 ? prev.filter((s) => s !== src) : prev) : [...prev, src]
    );
  };

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setExpandedId(null);
    try {
      const res = await fetch("/api/jobs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          location: activeLocation,
          sources,
          remoteOnly,
          limit: 10,
          rapidApiKey,
        }),
      });
      const data = await safeJson<{ jobs?: JobListing[]; sourceStatuses?: SourceStatus[] }>(res);
      if (!res.ok) throw new Error(data.error || "Job search failed");
      setJobs(data.jobs || []);
      setSourceStatuses(data.sourceStatuses || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Job search failed");
    } finally {
      setLoading(false);
    }
  };

  const ensureDescription = async (job: JobListing): Promise<string> => {
    if (job.description && job.description.trim().length > 80) {
      return job.description;
    }
    const res = await fetch("/api/jobs/detail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: job.source, jobId: job.jobId, url: job.url }),
    });
    const data = await safeJson<{ description?: string }>(res);
    if (!res.ok || !data.description) {
      throw new Error(data.error || "Could not load job description");
    }
    setJobs((prev) =>
      prev.map((j) => (j.id === job.id ? { ...j, description: data.description! } : j))
    );
    return data.description;
  };

  const handlePreview = async (job: JobListing) => {
    if (expandedId === job.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(job.id);
    if (!job.description) {
      setLoadingDetailId(job.id);
      try {
        await ensureDescription(job);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load job details");
      } finally {
        setLoadingDetailId(null);
      }
    }
  };

  const handleTailor = async (job: JobListing) => {
    setTailoringId(job.id);
    setError(null);
    try {
      const desc = await ensureDescription(job);
      const formatted = desc.includes(job.title)
        ? desc
        : `Role: ${job.title}\nCompany: ${job.company}\nLocation: ${job.location}\n\n${desc}`;
      setSelectedJobUrl(job.url);
      setSelectedJobText(formatted);
      navigateTo("studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load full job description");
    } finally {
      setTailoringId(null);
    }
  };

  const handleSendToMarketRadar = () => {
    const corpus = jobs
      .slice(0, 12)
      .map(
        (j) =>
          `Role: ${j.title} | Company: ${j.company} | Location: ${j.location}\n${
            j.description ? j.description.slice(0, 900) : ""
          }`
      )
      .join("\n---\n");
    setMarketCorpus(corpus);
    navigateTo("market");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Live Job Finder</h1>
        <p className="mt-1 text-sm text-slate-600">
          Region-filtered search across LinkedIn, JobStreet (via JSearch), APAC &amp; Worldwide boards — zero unrelated USA-only spam when searching Malaysia.
        </p>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Role / Keywords
            </label>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Software Engineer, AI Engineer, Product Manager"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Country / Region
            </label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
            >
              {LOCATION_PRESETS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Custom City / Country (Optional)
            </label>
            <input
              type="text"
              value={customLocation}
              onChange={(e) => setCustomLocation(e.target.value)}
              placeholder="Override preset, e.g. Petaling Jaya"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Boards:</span>
            {SOURCE_OPTIONS.map((opt) => (
              <label key={opt.id} className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={sources.includes(opt.id)}
                  onChange={() => toggleSource(opt.id)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                {opt.label}
              </label>
            ))}

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={remoteOnly}
                onChange={(e) => setRemoteOnly(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Remote Only
            </label>
          </div>

          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? "Searching Live Boards..." : "Search Live Jobs"}
          </button>
        </div>

        {/* 1-Click Direct Launchers for Malaysia / SG Job Boards */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs font-semibold text-slate-500">Open directly in:</span>
          {directLinks.map((lnk) => (
            <a
              key={lnk.label}
              href={lnk.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              {lnk.label} <ExternalLink className="h-3 w-3" />
            </a>
          ))}
          {!rapidApiKey && (
            <button
              type="button"
              onClick={openSettings}
              className="ml-auto text-xs font-medium text-blue-600 hover:underline"
            >
              + Enable live JobStreet MY feed (free JSearch key)
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p className="font-medium">{error}</p>
        </div>
      )}

      {/* Source Statuses & Bulk Action */}
      {sourceStatuses.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {sourceStatuses.map((st) => (
              <span
                key={st.source}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  st.error
                    ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                }`}
              >
                {st.source}: {st.error ? st.error : `${st.count} jobs`}
              </span>
            ))}
          </div>

          {jobs.length > 0 && (
            <button
              type="button"
              onClick={handleSendToMarketRadar}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Radar className="h-3.5 w-3.5 text-blue-600" />
              Analyze {jobs.length} Jobs in Market Radar
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Results List */}
      {jobs.length > 0 && (
        <div className="space-y-3">
          {jobs.map((job) => {
            const isExpanded = expandedId === job.id;
            const isLoadingDetail = loadingDetailId === job.id;
            const isTailoring = tailoringId === job.id;
            const badgeColor =
              job.source === "linkedin" || job.source === "jsearch"
                ? "bg-blue-50 text-blue-700"
                : job.source === "remotive"
                  ? "bg-purple-50 text-purple-700"
                  : job.source === "himalayas"
                    ? "bg-indigo-50 text-indigo-700"
                    : "bg-teal-50 text-teal-700";

            return (
              <div key={job.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${badgeColor}`}>
                        {job.publisher || job.source}
                      </span>
                      <span className="text-xs text-slate-400">{job.postedAt}</span>
                      {job.salary && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          {job.salary}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-900">{job.title}</h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        {job.company}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {job.location}
                      </span>
                    </div>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <button
                      type="button"
                      onClick={() => toggleSaveJob(job)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        isJobSaved(job.id)
                          ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {isJobSaved(job.id) ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          Saved
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5" />
                          Save
                        </>
                      )}
                    </button>

                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Apply <ExternalLink className="h-3 w-3" />
                    </a>

                    <button
                      type="button"
                      onClick={() => handlePreview(job)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Preview JD
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTailor(job)}
                      disabled={isTailoring}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:flex-initial"
                    >
                      {isTailoring ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {isTailoring ? "Loading..." : "Tailor Resume & Cover Letter"}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    {isLoadingDetail ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading full job description...
                      </div>
                    ) : (
                      <FormattedJobText text={job.description} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!loading && jobs.length === 0 && sourceStatuses.length > 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Briefcase className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            No matching openings found for &ldquo;{activeLocation}&rdquo; right now
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try opening <strong>JobStreet MY</strong> or <strong>LinkedIn MY</strong> directly above and pasting any job link/description into Application Studio, or add a free JSearch key in Settings.
          </p>
        </div>
      )}

      {!loading && jobs.length === 0 && sourceStatuses.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Briefcase className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">Ready to search live job boards</p>
          <p className="mt-1 text-xs text-slate-500">
            Select Kuala Lumpur, Singapore, or Remote and click Search Live Jobs — or launch JobStreet MY / LinkedIn MY directly above.
          </p>
        </div>
      )}
    </div>
  );
}
