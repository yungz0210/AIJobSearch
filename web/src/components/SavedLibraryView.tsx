"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Loader2,
  MapPin,
  Pencil,
  Printer,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { JobListing } from "@/lib/job-search";
import {
  renderCoverLetterHtml,
  renderCoverLetterMarkdown,
  renderResumeHtml,
  renderResumeMarkdown,
} from "@/lib/renderer";
import type { CoverLetterPayload, TailoredResumePayload } from "@/lib/schemas";
import { CoverLetterEditor, ResumeEditor } from "./DocumentEditor";
import { FormattedJobText } from "./FormattedJobText";
import {
  formatPlainCoverLetter,
  formatPlainResume,
  openPrintWindow,
  safeJson,
  triggerDownload,
  type SavedApplication,
  type SharedAppProps,
  type StudioResult,
} from "./types";

export function SavedLibraryView({
  savedApplications,
  updateSavedApplication,
  deleteSavedApplication,
  setStudioResult,
  setActiveSavedAppId,
  savedJobs,
  toggleSaveJob,
  updateSavedJobDescription,
  setSelectedJobText,
  setSelectedJobUrl,
  navigateTo,
}: SharedAppProps) {
  const [libraryTab, setLibraryTab] = useState<"applications" | "jobs">("applications");
  const [expandedAppId, setExpandedAppId] = useState<string | null>(
    savedApplications[0]?.id ?? null
  );
  const [docTab, setDocTab] = useState<Record<string, "resume" | "cover" | "analysis">>({});
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [tailoringId, setTailoringId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCopyPlain = async (app: SavedApplication, which: "resume" | "cover") => {
    const text =
      which === "resume"
        ? formatPlainResume(app.result.tailoredResume)
        : formatPlainCoverLetter(app.result.coverLetter);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(`${app.id}-${which}`);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError("Could not access clipboard — please use Markdown download.");
    }
  };

  const handleSaveEditedResume = (app: SavedApplication, updatedResume: TailoredResumePayload) => {
    const updatedResult: StudioResult = {
      ...app.result,
      tailoredResume: updatedResume,
      resumeHtml: renderResumeHtml(updatedResume),
      resumeMarkdown: renderResumeMarkdown(updatedResume),
    };
    updateSavedApplication(app.id, updatedResult);
    setEditingAppId(null);
  };

  const handleSaveEditedCoverLetter = (app: SavedApplication, updatedCover: CoverLetterPayload) => {
    const updatedResult: StudioResult = {
      ...app.result,
      coverLetter: updatedCover,
      coverLetterHtml: renderCoverLetterHtml(updatedCover),
      coverLetterMarkdown: renderCoverLetterMarkdown(updatedCover),
    };
    updateSavedApplication(app.id, updatedResult);
    setEditingAppId(null);
  };

  const fetchSavedJobDescription = async (job: JobListing): Promise<string> => {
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
    updateSavedJobDescription(job.id, data.description);
    return data.description;
  };

  const handlePreviewJob = async (job: JobListing) => {
    if (expandedJobId === job.id) {
      setExpandedJobId(null);
      return;
    }
    setExpandedJobId(job.id);
    if (!job.description) {
      setLoadingDetailId(job.id);
      setError(null);
      try {
        await fetchSavedJobDescription(job);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load job details");
      } finally {
        setLoadingDetailId(null);
      }
    }
  };

  const handleTailorSavedJob = async (job: JobListing) => {
    setTailoringId(job.id);
    setError(null);
    try {
      const desc = await fetchSavedJobDescription(job);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Saved Library</h1>
          <p className="mt-1 text-sm text-slate-600">
            View, edit on the go, copy text, or export your saved 1-page tailored resumes, cover letters, and bookmarked jobs.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setLibraryTab("applications")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              libraryTab === "applications"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Applications ({savedApplications.length})
          </button>
          <button
            type="button"
            onClick={() => setLibraryTab("jobs")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              libraryTab === "jobs"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            Saved Jobs ({savedJobs.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p className="font-medium">{error}</p>
        </div>
      )}

      {/* Saved Applications Tab */}
      {libraryTab === "applications" && (
        <div className="space-y-4">
          {savedApplications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">No saved applications yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Every resume and cover letter you generate in Application Studio is automatically saved here in full formatted layout.
              </p>
              <button
                type="button"
                onClick={() => navigateTo("studio")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Go to Application Studio
              </button>
            </div>
          ) : (
            savedApplications.map((app) => {
              const isExpanded = expandedAppId === app.id;
              const activeDocTab = docTab[app.id] || "resume";
              const isEditingThis = editingAppId === app.id;
              const safeSlug = `${app.company}_${app.jobTitle}`
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "_")
                .replace(/^_|_$/g, "")
                .slice(0, 48);

              return (
                <div key={app.id} className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                          Match {app.matchScore}%
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                          {app.passedAts && <CheckCircle2 className="h-3 w-3" />}
                          ATS {app.atsScore}%
                        </span>
                        <span className="text-xs text-slate-400">
                          {new Date(app.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{app.jobTitle}</h3>
                      <p className="text-xs font-medium text-slate-600">{app.company}</p>
                    </div>

                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedAppId(isExpanded ? null : app.id);
                          setEditingAppId(null);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 sm:flex-initial"
                      >
                        {isExpanded ? "Hide Preview" : "Preview / Edit"}
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStudioResult(app.result);
                          setActiveSavedAppId(app.id);
                          if (app.jobUrl) setSelectedJobUrl(app.jobUrl);
                          navigateTo("studio");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        Open in Studio
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteSavedApplication(app.id)}
                        aria-label="Delete saved application"
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-200">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              ["resume", "Formatted Resume"],
                              ["cover", "Formatted Cover Letter"],
                              ["analysis", "Match & ATS Critique"],
                            ] as const
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setDocTab((prev) => ({ ...prev, [app.id]: id }));
                                setEditingAppId(null);
                              }}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                activeDocTab === id
                                  ? "bg-slate-900 text-white"
                                  : "text-slate-600 hover:bg-slate-200/70"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        {activeDocTab !== "analysis" && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingAppId(isEditingThis ? null : app.id)}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                isEditingThis
                                  ? "border-slate-900 bg-slate-900 text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {isEditingThis ? (
                                <>
                                  <Eye className="h-3.5 w-3.5" /> Preview
                                </>
                              ) : (
                                <>
                                  <Pencil className="h-3.5 w-3.5" /> Edit
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyPlain(app, activeDocTab)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {copiedId === `${app.id}-${activeDocTab}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" /> Copy Text
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openPrintWindow(
                                  activeDocTab === "resume"
                                    ? app.result.resumeHtml
                                    : app.result.coverLetterHtml,
                                  `${safeSlug}_${activeDocTab === "resume" ? "resume" : "cover_letter"}.html`
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              Print / Save PDF
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                triggerDownload(
                                  `${safeSlug}_${activeDocTab === "resume" ? "resume" : "cover_letter"}.html`,
                                  activeDocTab === "resume"
                                    ? app.result.resumeHtml
                                    : app.result.coverLetterHtml,
                                  "text/html"
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" /> HTML
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                triggerDownload(
                                  `${safeSlug}_${activeDocTab === "resume" ? "resume" : "cover_letter"}.md`,
                                  activeDocTab === "resume"
                                    ? app.result.resumeMarkdown
                                    : app.result.coverLetterMarkdown,
                                  "text/markdown"
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" /> Markdown
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="p-3 sm:p-5">
                        {activeDocTab === "resume" &&
                          (isEditingThis ? (
                            <ResumeEditor
                              value={app.result.tailoredResume}
                              onSave={(updated) => handleSaveEditedResume(app, updated)}
                              onCancel={() => setEditingAppId(null)}
                            />
                          ) : (
                            <iframe
                              title={`Resume preview for ${app.jobTitle}`}
                              srcDoc={app.result.resumeHtml}
                              className="h-[500px] w-full rounded-xl border border-slate-200 bg-white sm:h-[720px]"
                            />
                          ))}
                        {activeDocTab === "cover" &&
                          (isEditingThis ? (
                            <CoverLetterEditor
                              value={app.result.coverLetter}
                              onSave={(updated) => handleSaveEditedCoverLetter(app, updated)}
                              onCancel={() => setEditingAppId(null)}
                            />
                          ) : (
                            <iframe
                              title={`Cover letter preview for ${app.jobTitle}`}
                              srcDoc={app.result.coverLetterHtml}
                              className="h-[460px] w-full rounded-xl border border-slate-200 bg-white sm:h-[640px]"
                            />
                          ))}
                        {activeDocTab === "analysis" && (
                          <div className="space-y-4">
                            <div className="rounded-xl bg-slate-50 p-4">
                              <h4 className="text-sm font-bold text-slate-900">Alignment Strategy</h4>
                              <p className="mt-1 text-sm text-slate-700">
                                {app.result.matchEvaluation.alignment_strategy}
                              </p>
                            </div>
                            <div className="rounded-xl border border-slate-200 p-4">
                              <h4 className="text-sm font-bold text-slate-900">Recruiter / ATS Critique</h4>
                              <p className="mt-1 text-sm text-slate-700">{app.result.review.critique}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Saved Jobs Tab */}
      {libraryTab === "jobs" && (
        <div className="space-y-3">
          {savedJobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Bookmark className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">No saved jobs yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Bookmark interesting roles in Job Finder to revisit them or generate tailored applications later.
              </p>
              <button
                type="button"
                onClick={() => navigateTo("jobs")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Search className="h-3.5 w-3.5" />
                Search Live Jobs
              </button>
            </div>
          ) : (
            savedJobs.map(({ savedAt, job }) => {
              const isExpanded = expandedJobId === job.id;
              const isLoadingDetail = loadingDetailId === job.id;
              const isTailoring = tailoringId === job.id;

              return (
                <div key={job.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                          {job.publisher || job.source}
                        </span>
                        <span className="text-xs text-slate-400">
                          Saved {new Date(savedAt).toLocaleDateString()}
                        </span>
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
                        onClick={() => handlePreviewJob(job)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Preview JD
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTailorSavedJob(job)}
                        disabled={isTailoring}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:flex-initial"
                      >
                        {isTailoring ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                        {isTailoring ? "Loading..." : "Tailor Resume & Cover Letter"}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleSaveJob(job)}
                        aria-label="Remove saved job"
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
            })
          )}
        </div>
      )}
    </div>
  );
}
