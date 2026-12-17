"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  Globe,
  Loader2,
  Pencil,
  Printer,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import type { RouterMeta } from "@/lib/ai-router";
import {
  renderCoverLetterHtml,
  renderCoverLetterMarkdown,
  renderResumeHtml,
  renderResumeMarkdown,
} from "@/lib/renderer";
import type {
  CoverLetterPayload,
  JobAnalysis,
  MatchEvaluation,
  ReviewFeedback,
  TailoredResumePayload,
} from "@/lib/schemas";
import { CoverLetterEditor, ResumeEditor } from "./DocumentEditor";
import {
  formatPlainCoverLetter,
  formatPlainResume,
  openPrintWindow,
  safeJson,
  triggerDownload,
  type SharedAppProps,
  type StepTrace,
  type StudioResult,
} from "./types";

export function StudioView({
  baseResume,
  setBaseResume,
  selectedJobText: jobInput,
  setSelectedJobText: setJobInput,
  selectedJobUrl: jobUrl,
  setSelectedJobUrl: setJobUrl,
  studioResult: result,
  setStudioResult: setResult,
  activeSavedAppId,
  saveApplication,
  updateSavedApplication,
  navigateTo,
  providerKeys,
  preferredProvider,
  openSettings,
}: SharedAppProps) {
  const [urlNotice, setUrlNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [maxRefinements, setMaxRefinements] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ label: string; pct: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"resume" | "cover" | "analysis">("resume");
  const [editingMode, setEditingMode] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const handleCopyPlain = async () => {
    if (!result || previewTab === "analysis") return;
    const text =
      previewTab === "resume"
        ? formatPlainResume(result.tailoredResume)
        : formatPlainCoverLetter(result.coverLetter);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      setError("Could not access clipboard — please copy from Markdown download.");
    }
  };

  const handleSaveEditedResume = (updatedResume: TailoredResumePayload) => {
    if (!result) return;
    const updatedResult: StudioResult = {
      ...result,
      tailoredResume: updatedResume,
      resumeHtml: renderResumeHtml(updatedResume),
      resumeMarkdown: renderResumeMarkdown(updatedResume),
    };
    setResult(updatedResult);
    if (activeSavedAppId) {
      updateSavedApplication(activeSavedAppId, updatedResult);
    }
    setEditingMode(false);
  };

  const handleSaveEditedCoverLetter = (updatedCover: CoverLetterPayload) => {
    if (!result) return;
    const updatedResult: StudioResult = {
      ...result,
      coverLetter: updatedCover,
      coverLetterHtml: renderCoverLetterHtml(updatedCover),
      coverLetterMarkdown: renderCoverLetterMarkdown(updatedCover),
    };
    setResult(updatedResult);
    if (activeSavedAppId) {
      updateSavedApplication(activeSavedAppId, updatedResult);
    }
    setEditingMode(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/parse", { method: "POST", body: form });
      const data = await safeJson<{ text: string }>(res);
      if (!res.ok) throw new Error(data.error || "Failed to parse resume file");
      setBaseResume(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const fetchJobFromUrl = async (targetUrl: string): Promise<string> => {
    setScraping(true);
    setUrlNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl.trim() }),
      });
      const data = await safeJson<{ text: string; charCount: number }>(res);
      if (!res.ok) throw new Error(data.error || "Failed to scrape job URL");
      setJobInput(data.text);
      setUrlNotice({
        type: "ok",
        text: `Loaded ${data.charCount.toLocaleString()} characters from URL.`,
      });
      return data.text;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "URL extraction failed";
      setUrlNotice({ type: "err", text: msg });
      throw new Error(msg);
    } finally {
      setScraping(false);
    }
  };

  const handleScrapeUrl = async () => {
    if (!jobUrl.trim()) return;
    try {
      await fetchJobFromUrl(jobUrl.trim());
    } catch {
      // already shown in urlNotice
    }
  };

  const callStep = async <T,>(payload: Record<string, unknown>): Promise<T> => {
    const res = await fetch("/api/studio/step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        providerKeys,
        preferredProvider,
      }),
    });
    const data = await safeJson<T>(res);
    if (!res.ok) {
      throw new Error(data.error || `Step ${String(payload.step)} failed`);
    }
    return data;
  };

  const handleRunPipeline = async () => {
    setError(null);

    if (!baseResume.trim()) {
      setError("Please upload or paste your base resume in Box 1 first.");
      return;
    }

    let resolvedJobText = jobInput.trim();
    if (!resolvedJobText && jobUrl.trim()) {
      setRunning(true);
      setProgress({ label: "Fetching job posting from URL...", pct: 8 });
      try {
        resolvedJobText = await fetchJobFromUrl(jobUrl.trim());
      } catch (err) {
        setRunning(false);
        setProgress(null);
        setError(err instanceof Error ? err.message : "Could not load job URL.");
        return;
      }
    }

    if (!resolvedJobText) {
      setError("Please paste a job description (or enter a job URL) in Box 2 first.");
      return;
    }

    // If user pasted a bare URL directly into the textarea, fetch it automatically
    if (/^https?:\/\/\S+$/i.test(resolvedJobText)) {
      setRunning(true);
      setProgress({ label: "Fetching job posting from URL...", pct: 8 });
      try {
        resolvedJobText = await fetchJobFromUrl(resolvedJobText);
      } catch (err) {
        setRunning(false);
        setProgress(null);
        setError(err instanceof Error ? err.message : "Could not load job URL.");
        return;
      }
    }

    setRunning(true);
    const traces: StepTrace[] = [];

    try {
      // Step 1: Analyze Job
      setProgress({ label: "[1/5] Analyzing target job requirements...", pct: 18 });
      const step1 = await callStep<{ jobAnalysis: JobAnalysis; meta: RouterMeta }>({
        step: "analyze",
        jobText: resolvedJobText,
      });
      traces.push({ step: "Pass 1A: Job Analysis", meta: step1.meta });

      // Step 2: Evaluate Match
      setProgress({ label: "[2/5] Evaluating candidate match & alignment strategy...", pct: 36 });
      const step2 = await callStep<{ matchEvaluation: MatchEvaluation; meta: RouterMeta }>({
        step: "match",
        jobAnalysis: step1.jobAnalysis,
        baseResume,
      });
      traces.push({ step: "Pass 1B: Match Evaluation", meta: step2.meta });

      // Step 3: Draft Resume
      setProgress({ label: "[3/5] Drafting ATS-optimized 1-page resume...", pct: 56 });
      let step3 = await callStep<{
        tailoredResume: TailoredResumePayload;
        resumeHtml: string;
        resumeMarkdown: string;
        meta: RouterMeta;
      }>({
        step: "resume",
        jobAnalysis: step1.jobAnalysis,
        matchEvaluation: step2.matchEvaluation,
        baseResume,
      });
      traces.push({ step: "Pass 2A: Draft Resume", meta: step3.meta });

      // Step 4: Draft Cover Letter
      setProgress({ label: "[4/5] Drafting tailored cover letter...", pct: 74 });
      let step4 = await callStep<{
        coverLetter: CoverLetterPayload;
        coverLetterHtml: string;
        coverLetterMarkdown: string;
        meta: RouterMeta;
      }>({
        step: "cover",
        jobAnalysis: step1.jobAnalysis,
        matchEvaluation: step2.matchEvaluation,
        tailoredResume: step3.tailoredResume,
      });
      traces.push({ step: "Pass 2B: Draft Cover Letter", meta: step4.meta });

      // Step 5: ATS Review
      setProgress({ label: "[5/5] Running ATS recruiter validation...", pct: 88 });
      let step5 = await callStep<{ review: ReviewFeedback; meta: RouterMeta }>({
        step: "review",
        jobAnalysis: step1.jobAnalysis,
        tailoredResume: step3.tailoredResume,
        coverLetter: step4.coverLetter,
      });
      traces.push({ step: "Pass 3: ATS Review", meta: step5.meta });

      // Optional Refinement Loop
      let iteration = 0;
      while ((!step5.review.pass_review || step5.review.ats_score < 85) && iteration < maxRefinements) {
        iteration++;
        setProgress({
          label: `Refining application from ATS feedback (${step5.review.ats_score}% → target 85%+, pass ${iteration}/${maxRefinements})...`,
          pct: 92,
        });
        step3 = await callStep({
          step: "resume",
          jobAnalysis: step1.jobAnalysis,
          matchEvaluation: step2.matchEvaluation,
          baseResume,
          feedback: step5.review,
        });
        traces.push({ step: `Refinement ${iteration}: Resume`, meta: step3.meta });

        step4 = await callStep({
          step: "cover",
          jobAnalysis: step1.jobAnalysis,
          matchEvaluation: step2.matchEvaluation,
          tailoredResume: step3.tailoredResume,
          feedback: step5.review,
        });
        traces.push({ step: `Refinement ${iteration}: Cover Letter`, meta: step4.meta });

        step5 = await callStep({
          step: "review",
          jobAnalysis: step1.jobAnalysis,
          tailoredResume: step3.tailoredResume,
          coverLetter: step4.coverLetter,
        });
        traces.push({ step: `Refinement ${iteration}: ATS Review`, meta: step5.meta });
      }

      const finalResult: StudioResult = {
        jobAnalysis: step1.jobAnalysis,
        matchEvaluation: step2.matchEvaluation,
        tailoredResume: step3.tailoredResume,
        coverLetter: step4.coverLetter,
        review: step5.review,
        resumeHtml: step3.resumeHtml,
        coverLetterHtml: step4.coverLetterHtml,
        resumeMarkdown: step3.resumeMarkdown,
        coverLetterMarkdown: step4.coverLetterMarkdown,
        traces,
      };
      setResult(finalResult);
      saveApplication(finalResult, jobUrl.trim() || undefined);
      setSavedNotice(true);
      setPreviewTab("resume");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pipeline failed");
    } finally {
      setRunning(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Application Studio</h1>
        <p className="mt-1 text-sm text-slate-600">
          3-Pass Multi-Agent Pipeline: Job Extraction → Match Strategy → XYZ Resume &amp; Cover Letter → ATS Validation Loop.
        </p>
      </div>

      {/* Inputs Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Resume Card */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-600" />
              <h2 className="font-semibold text-slate-900">1. Your Base Resume</h2>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {uploading ? "Parsing..." : "Upload PDF / DOCX / MD"}
              <input type="file" accept=".pdf,.docx,.md,.txt" className="hidden" onChange={handleFileUpload} />
            </label>
          </div>
          <textarea
            value={baseResume}
            onChange={(e) => setBaseResume(e.target.value)}
            rows={10}
            placeholder="Paste your base resume or CV here, or upload a .pdf / .docx / .md file above..."
            className="w-full flex-1 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          <p className="mt-2 text-xs text-slate-400">
            {baseResume.length.toLocaleString()} characters loaded (shared across all views)
          </p>
        </div>

        {/* Job Card */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-blue-600" />
              <h2 className="font-semibold text-slate-900">2. Target Job Posting</h2>
            </div>
            <button
              type="button"
              onClick={() => navigateTo("jobs")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Search className="h-3.5 w-3.5" />
              Search Live Jobs →
            </button>
          </div>

          <div className="mb-2 flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={jobUrl}
              onChange={(e) => {
                setJobUrl(e.target.value);
                if (urlNotice) setUrlNotice(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleScrapeUrl();
                }
              }}
              placeholder="Optional: Paste JobStreet, Greenhouse, Lever, or career URL..."
              className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleScrapeUrl}
              disabled={scraping || !jobUrl.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {scraping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Fetch URL"}
            </button>
          </div>

          {urlNotice && (
            <p
              className={`mb-2 rounded-lg px-3 py-1.5 text-xs font-medium ${
                urlNotice.type === "ok"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
              }`}
            >
              {urlNotice.text}
            </p>
          )}

          <textarea
            value={jobInput}
            onChange={(e) => setJobInput(e.target.value)}
            rows={8}
            placeholder="Paste the full job description here (or enter a URL above and click Fetch URL)..."
            className="w-full flex-1 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              ATS Refinement Passes:
              <select
                value={maxRefinements}
                onChange={(e) => setMaxRefinements(Number(e.target.value))}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
              >
                <option value={0}>0 (Fastest)</option>
                <option value={1}>1 (Balanced)</option>
                <option value={2}>2 (Max ATS Polish)</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleRunPipeline}
              disabled={running}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Tailored Application
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Live Step Progress */}
      {progress && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              {progress.label}
            </span>
            <span>{progress.pct}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-blue-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Inline Error Banner (placed right below the inputs & Run button so it's always visible) */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div className="flex-1">
            <p className="font-medium">{error}</p>
            {(error.toLowerCase().includes("provider keys") ||
              error.toLowerCase().includes("exhausted") ||
              error.toLowerCase().includes("api")) && (
              <button
                type="button"
                onClick={openSettings}
                className="mt-1.5 text-xs font-semibold text-red-700 underline"
              >
                Open Free AI Provider Settings →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-5">
          {/* Scorecards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Target Role</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{result.jobAnalysis.title}</p>
              <p className="text-xs text-slate-600">
                {result.jobAnalysis.company} • {result.jobAnalysis.experience_level}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Initial Match Score</p>
              <p className="mt-1 text-2xl font-bold text-blue-600">{result.matchEvaluation.overall_score}%</p>
              <p className="text-xs text-slate-500">
                {result.matchEvaluation.matching_qualifications.length} matches •{" "}
                {result.matchEvaluation.missing_gaps.length} gaps identified
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">ATS Validator Score</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-2xl font-bold text-emerald-600">{result.review.ats_score}%</span>
                {result.review.pass_review && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">{result.traces.length} AI passes completed</p>
            </div>
          </div>

          {/* Preview & Export Container */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-3.5 py-3 sm:px-5">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["resume", "Tailored 1-Page Resume"],
                    ["cover", "Cover Letter"],
                    ["analysis", "Match & ATS Critique"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPreviewTab(id);
                      setEditingMode(false);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      previewTab === id
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {previewTab !== "analysis" && (
                <div className="flex flex-wrap items-center gap-2">
                  {savedNotice && (
                    <button
                      type="button"
                      onClick={() => navigateTo("saved")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      Auto-saved to Library →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingMode((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      editingMode
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {editingMode ? (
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
                    onClick={handleCopyPlain}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedNotice ? (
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
                        previewTab === "resume" ? result.resumeHtml : result.coverLetterHtml,
                        previewTab === "resume" ? "tailored_resume.html" : "cover_letter.html"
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
                        previewTab === "resume" ? "tailored_resume.html" : "cover_letter.html",
                        previewTab === "resume" ? result.resumeHtml : result.coverLetterHtml,
                        "text/html"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> HTML
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        previewTab === "resume" ? "tailored_resume.md" : "cover_letter.md",
                        previewTab === "resume" ? result.resumeMarkdown : result.coverLetterMarkdown,
                        "text/markdown"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Markdown
                  </button>
                </div>
              )}
            </div>

            <div className="p-3 sm:p-5">
              {previewTab === "resume" &&
                (editingMode ? (
                  <ResumeEditor
                    value={result.tailoredResume}
                    onSave={handleSaveEditedResume}
                    onCancel={() => setEditingMode(false)}
                  />
                ) : (
                  <iframe
                    title="Tailored Resume Preview"
                    srcDoc={result.resumeHtml}
                    className="h-[500px] w-full rounded-xl border border-slate-200 bg-white sm:h-[740px]"
                  />
                ))}

              {previewTab === "cover" &&
                (editingMode ? (
                  <CoverLetterEditor
                    value={result.coverLetter}
                    onSave={handleSaveEditedCoverLetter}
                    onCancel={() => setEditingMode(false)}
                  />
                ) : (
                  <iframe
                    title="Cover Letter Preview"
                    srcDoc={result.coverLetterHtml}
                    className="h-[460px] w-full rounded-xl border border-slate-200 bg-white sm:h-[660px]"
                  />
                ))}

              {previewTab === "analysis" && (
                <div className="space-y-5">
                  <div className="rounded-xl bg-slate-50 p-4">
                    <h3 className="text-sm font-bold text-slate-900">Alignment Strategy</h3>
                    <p className="mt-1 text-sm text-slate-700">{result.matchEvaluation.alignment_strategy}</p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                      <h3 className="text-sm font-bold text-emerald-900">Matching Qualifications</h3>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-emerald-800">
                        {result.matchEvaluation.matching_qualifications.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                      <h3 className="text-sm font-bold text-amber-900">Identified Skill Gaps</h3>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-amber-900">
                        {result.matchEvaluation.missing_gaps.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4">
                    <h3 className="text-sm font-bold text-slate-900">Recruiter / ATS Critique</h3>
                    <p className="mt-1 text-sm text-slate-700">{result.review.critique}</p>
                    {result.review.suggestions.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                        {result.review.suggestions.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Free AI Router Execution Trace
                    </h3>
                    <div className="mt-2 space-y-1.5">
                      {result.traces.map((t, i) => (
                        <div
                          key={i}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 text-xs ring-1 ring-slate-200"
                        >
                          <span className="font-semibold text-slate-800">{t.step}</span>
                          <span className="font-mono text-slate-600">
                            {t.meta.provider} / {t.meta.model} ({(t.meta.latencyMs / 1000).toFixed(1)}s
                            {t.meta.fallbacksUsed > 0 ? `, ${t.meta.fallbacksUsed} fallback` : ""})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
