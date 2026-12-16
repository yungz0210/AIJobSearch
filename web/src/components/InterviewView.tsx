"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Mic, Send, Sparkles } from "lucide-react";
import type { EmployabilityRoadmap, InterviewEvaluation } from "@/lib/schemas";
import { safeJson, type SharedAppProps } from "./types";

export function InterviewView({
  baseResume,
  providerKeys,
  preferredProvider,
  roadmap,
  setRoadmap,
  openSettings,
}: SharedAppProps) {
  const [customRole, setCustomRole] = useState("Senior AI & Full Stack Engineer");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [evaluating, setEvaluating] = useState<Record<number, boolean>>({});
  const [evaluations, setEvaluations] = useState<Record<number, InterviewEvaluation>>({});

  const handleGenerateQuestions = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/employability/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseResume:
            baseResume.trim() ||
            "Experienced software engineer with TypeScript, Python, SQL, and REST API experience.",
          targetRole: customRole,
          providerKeys,
          preferredProvider,
        }),
      });
      const data = await safeJson<{ roadmap: EmployabilityRoadmap }>(res);
      if (!res.ok) throw new Error(data.error || "Failed to generate gap questions");
      if (data.roadmap) setRoadmap(data.roadmap);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate gap questions");
    } finally {
      setGenerating(false);
    }
  };

  const handleEvaluate = async (idx: number) => {
    const q = roadmap?.interview_gap_questions[idx];
    const userAnswer = answers[idx]?.trim();
    if (!q || !userAnswer) return;

    setEvaluating((prev) => ({ ...prev, [idx]: true }));
    setError(null);
    try {
      const res = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q.question,
          skillGap: q.skill_gap,
          recruiterIntent: q.recruiter_intent,
          userAnswer,
          providerKeys,
          preferredProvider,
        }),
      });
      const data = await safeJson<{ evaluation: InterviewEvaluation }>(res);
      if (!res.ok) throw new Error(data.error || "Evaluation failed");
      if (data.evaluation) {
        setEvaluations((prev) => ({ ...prev, [idx]: data.evaluation }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed");
    } finally {
      setEvaluating((prev) => ({ ...prev, [idx]: false }));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tough Gap Interview Simulator</h1>
        <p className="mt-1 text-sm text-slate-600">
          Practice high-stakes questions targeting your exact missing skills, uncover recruiter intent, and get AI STAR feedback.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <p className="font-medium">{error}</p>
            {error.toLowerCase().includes("provider keys") && (
              <button onClick={openSettings} className="mt-1 text-xs font-semibold text-red-700 underline">
                Open Free AI Provider Settings →
              </button>
            )}
          </div>
        </div>
      )}

      {(!roadmap || roadmap.interview_gap_questions.length === 0) && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-slate-900">
            <Mic className="h-5 w-5 text-blue-600" />
            <h2 className="font-bold">Generate Gap Drill Questions</h2>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Run an Employability Roadmap first for resume-personalized questions, or generate a fresh set right now:
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <input
              type="text"
              value={customRole}
              onChange={(e) => setCustomRole(e.target.value)}
              className="w-full flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none sm:w-auto sm:min-w-[260px]"
            />
            <button
              onClick={handleGenerateQuestions}
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? "Generating Drills..." : "Generate Gap Drills"}
            </button>
          </div>
        </div>
      )}

      {roadmap && roadmap.interview_gap_questions.length > 0 && (
        <div className="space-y-5">
          {roadmap.interview_gap_questions.map((q, idx) => {
            const evalResult = evaluations[idx];
            return (
              <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                    Gap Probed: {q.skill_gap}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">Question #{idx + 1}</span>
                </div>

                <h3 className="text-lg font-bold text-slate-900">&ldquo;{q.question}&rdquo;</h3>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border-l-4 border-blue-500 bg-slate-50 p-3.5 text-sm">
                    <p className="font-bold text-blue-900">What the Recruiter is Really Testing</p>
                    <p className="mt-1 text-slate-700">{q.recruiter_intent}</p>
                  </div>
                  <div className="rounded-xl border-l-4 border-emerald-500 bg-emerald-50/50 p-3.5 text-sm">
                    <p className="font-bold text-emerald-900">Recommended STAR Framework</p>
                    <p className="mt-1 text-emerald-950">{q.recommended_star_response}</p>
                  </div>
                </div>

                {/* Practice Box */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Practice Your STAR Answer (Situation, Task, Action, Result):
                  </label>
                  <textarea
                    value={answers[idx] || ""}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [idx]: e.target.value }))}
                    rows={4}
                    placeholder="In my previous role, we faced... My task was... I took action by... As a result..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                  <div className="mt-2.5 flex justify-end">
                    <button
                      onClick={() => handleEvaluate(idx)}
                      disabled={evaluating[idx] || !answers[idx]?.trim()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {evaluating[idx] ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      {evaluating[idx] ? "Evaluating..." : "Evaluate My Answer"}
                    </button>
                  </div>

                  {evalResult && (
                    <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Rating: {evalResult.overall_rating}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-700">
                          {evalResult.score}/100
                        </span>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2 text-xs">
                        <div className="rounded-lg bg-emerald-50/70 p-3">
                          <p className="font-bold text-emerald-900">Strengths</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-emerald-800">
                            {evalResult.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-lg bg-amber-50/70 p-3">
                          <p className="font-bold text-amber-900">Flaws / Red Flags</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-900">
                            {evalResult.flaws_or_red_flags.map((f, i) => (
                              <li key={i}>{f}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Polished Rewrite</p>
                        <p className="mt-1">{evalResult.polished_rewrite}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
