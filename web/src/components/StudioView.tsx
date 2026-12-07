"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  Globe,
  Loader2,
  Printer,
  Sparkles,
  Upload,
  AlertTriangle,
} from "lucide-react";
import type { SharedAppProps, StudioResult } from "./types";

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function openPrintWindow(html: string) {
  const win = window.open("", "_blank", "width=900,height=1050");
  if (!win) {
    alert("Please allow pop-ups to print or save as PDF.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
}

export function StudioView({
  baseResume,
  setBaseResume,
  providerKeys,
  preferredProvider,
  openSettings,
}: SharedAppProps) {
  const [jobInput, setJobInput] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [maxRefinements, setMaxRefinements] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StudioResult | null>(null);
  const [previewTab, setPreviewTab] = useState<"resume" | "cover" | "analysis">("resume");

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/parse", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to parse resume file");
      setBaseResume(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleScrapeUrl = async () => {
    if (!jobUrl.trim()) return;
    setScraping(true);
    setError(null);
    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: jobUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to scrape job URL");
      setJobInput(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "URL extraction failed");
    } finally {
      setScraping(false);
    }
  };

  const handleRunPipeline = async () => {
    if (!baseResume.trim() || !jobInput.trim()) {
      setError("Please provide both your base resume and a target job description (or URL).");
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/studio/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseResume,
          jobInput,
          maxRefinements,
          providerKeys,
          preferredProvider,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Pipeline failed");
      setResult(data as StudioResult);
      setPreviewTab("resume");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pipeline failed");
    } finally {
      setRunning(false);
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

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div className="flex-1">
            <p className="font-medium">{error}</p>
            {error.toLowerCase().includes("provider keys") && (
              <button onClick={openSettings} className="mt-1.5 text-xs font-semibold text-red-700 underline">
                Open Free AI Provider Settings →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inputs Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Resume Card */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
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
          <p className="mt-2 text-xs text-slate-400">{baseResume.length.toLocaleString()} characters loaded (shared across all views)</p>
        </div>

        {/* Job Card */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-600" />
            <h2 className="font-semibold text-slate-900">2. Target Job Posting</h2>
          </div>

          <div className="mb-3 flex gap-2">
            <input
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="Optional: Paste JobStreet, Greenhouse, Lever, or career URL..."
              className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
            <button
              onClick={handleScrapeUrl}
              disabled={scraping || !jobUrl.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {scraping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Fetch URL"}
            </button>
          </div>

          <textarea
            value={jobInput}
            onChange={(e) => setJobInput(e.target.value)}
            rows={8}
            placeholder="Paste the full job description here (or fetch from URL above)..."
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
              onClick={handleRunPipeline}
              disabled={running}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running Multi-Agent Pipeline...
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
              <p className="text-xs text-slate-500">
                {result.traces.length} AI passes completed
              </p>
            </div>
          </div>

          {/* Preview & Export Container */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
              <div className="flex gap-1">
                {(
                  [
                    ["resume", "Tailored 1-Page Resume"],
                    ["cover", "Cover Letter"],
                    ["analysis", "Match & ATS Critique"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setPreviewTab(id)}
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
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      openPrintWindow(previewTab === "resume" ? result.resumeHtml : result.coverLetterHtml)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print / Save PDF
                  </button>
                  <button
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

            <div className="p-5">
              {previewTab === "resume" && (
                <iframe
                  title="Tailored Resume Preview"
                  srcDoc={result.resumeHtml}
                  className="h-[780px] w-full rounded-xl border border-slate-200 bg-white"
                />
              )}

              {previewTab === "cover" && (
                <iframe
                  title="Cover Letter Preview"
                  srcDoc={result.coverLetterHtml}
                  className="h-[680px] w-full rounded-xl border border-slate-200 bg-white"
                />
              )}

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

                  {/* Router Fallback Trace */}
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
