"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  Code2,
  ExternalLink,
  Loader2,
  Target,
} from "lucide-react";
import type { RouterMeta } from "@/lib/ai-router";
import type { EmployabilityRoadmap } from "@/lib/schemas";
import { safeJson, type SharedAppProps } from "./types";

function resolveResourceHref(rawUrl: string, fallbackTitle: string): string {
  const trimmed = rawUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) return `https://${trimmed}`;
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed || fallbackTitle)}`;
}

export function EmployabilityView({
  baseResume,
  providerKeys,
  preferredProvider,
  marketReport,
  roadmap,
  setRoadmap,
  openSettings,
}: SharedAppProps) {
  const [targetRole, setTargetRole] = useState(marketReport?.query || "Senior Full Stack & AI Engineer");
  const [hoursPerWeek, setHoursPerWeek] = useState(10);
  const [budgetPreference, setBudgetPreference] = useState("All Tiers (Free + Budget + Subsidized)");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<RouterMeta | null>(null);

  const handleGenerate = async () => {
    if (!baseResume.trim()) {
      setError("Please upload or paste your base resume in Application Studio first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/employability/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseResume,
          targetRole,
          marketReport,
          budgetPreference,
          hoursPerWeek,
          providerKeys,
          preferredProvider,
        }),
      });
      const data = await safeJson<{ roadmap: EmployabilityRoadmap; meta: RouterMeta }>(res);
      if (!res.ok) throw new Error(data.error || "Roadmap generation failed");
      setRoadmap(data.roadmap);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Roadmap generation failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Employability &amp; Upskilling Navigator</h1>
        <p className="mt-1 text-sm text-slate-600">
          Pareto 80/20 skill gap diagnosis, budget-adaptive learning pathways (including Malaysian HRD Corp / MDEC subsidies), 30/60/90-day sprints, and portfolio blueprints.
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

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Target Role
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Budget Focus
            </label>
            <select
              value={budgetPreference}
              onChange={(e) => setBudgetPreference(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option>All Tiers (Free + Budget + Subsidized)</option>
              <option>Free / RM0 Only</option>
              <option>Budget (&lt; RM150 / $30)</option>
              <option>Malaysian Subsidized (HRD Corp / MDEC / 42KL)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Study Time: {hoursPerWeek} hrs/week
            </label>
            <input
              type="range"
              min={3}
              max={30}
              value={hoursPerWeek}
              onChange={(e) => setHoursPerWeek(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {marketReport ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                Grounded in Market Radar: {marketReport.query} ({marketReport.location})
              </span>
            ) : (
              <span>Tip: Run Market Radar first for role-specific benchmarks.</span>
            )}
            {meta && (
              <span className="ml-2 font-mono text-slate-400">
                [{meta.provider}/{meta.model}]
              </span>
            )}
          </div>

          <button
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
            {loading ? "Diagnosing Employability..." : "Generate 80/20 Roadmap"}
          </button>
        </div>
      </div>

      {roadmap && (
        <div className="space-y-6">
          {/* Top Summary */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current Readiness</p>
              <p className="mt-1 text-3xl font-bold text-blue-600">{roadmap.current_readiness_score}%</p>
              <p className="mt-1 text-xs text-slate-500">Target: {roadmap.target_role}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Time to 85%+ Ready</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{roadmap.time_to_ready_estimate}</p>
              <p className="mt-1 text-xs text-slate-500">{roadmap.skill_gaps.length} prioritized gaps</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Interview Prep Ready</p>
              <p className="mt-1 text-xl font-bold text-emerald-600">
                {roadmap.interview_gap_questions.length} Gap Drills
              </p>
              <p className="mt-1 text-xs text-slate-500">Available now in Interview Simulator tab</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Executive Diagnosis</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{roadmap.executive_summary}</p>
          </div>

          {/* Skill Gaps & Learning Pathways */}
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <BookOpen className="h-5 w-5 text-blue-600" /> Prioritized Skill Gaps &amp; Learning Paths
            </h2>
            {roadmap.skill_gaps.map((gap, idx) => {
              const isTier1 = gap.tier.toLowerCase().includes("tier 1") || gap.tier.toLowerCase().includes("deal");
              const isTier2 = gap.tier.toLowerCase().includes("tier 2");
              const badgeCls = isTier1
                ? "bg-rose-100 text-rose-800"
                : isTier2
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-100 text-emerald-800";
              return (
                <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">{gap.skill}</h3>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeCls}`}>{gap.tier}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">{gap.why_it_matters}</p>

                  {gap.learning_pathway.length > 0 && (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {gap.learning_pathway.map((res, rIdx) => (
                        <div key={rIdx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-slate-900">{res.title}</p>
                            {(res.search_url || res.title) && (
                              <a
                                href={resolveResourceHref(res.search_url || "", `${res.title} ${res.provider}`)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 text-blue-600 hover:text-blue-800"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {res.provider} • {res.estimated_duration}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                              {res.cost_tier}
                            </span>
                            {res.malaysia_subsidy_eligible && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                <Award className="h-3 w-3" /> MY Subsidy Eligible
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 30 / 60 / 90 Day Sprints */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
              <Calendar className="h-5 w-5 text-blue-600" /> 30 / 60 / 90-Day Career Sprints
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { label: "Days 1–30 (Deal-Breakers)", items: roadmap.sprint_30_days, accent: "border-rose-200 bg-rose-50/40" },
                { label: "Days 31–60 (High-Leverage + Build)", items: roadmap.sprint_60_days, accent: "border-amber-200 bg-amber-50/40" },
                { label: "Days 61–90 (Interviews & Apply)", items: roadmap.sprint_90_days, accent: "border-emerald-200 bg-emerald-50/40" },
              ].map((sprint, i) => (
                <div key={i} className={`rounded-xl border p-4 ${sprint.accent}`}>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">{sprint.label}</h3>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                    {sprint.items.map((item, j) => (
                      <li key={j}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Portfolio Blueprints */}
          {roadmap.portfolio_projects.length > 0 && (
            <div className="space-y-4">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Code2 className="h-5 w-5 text-blue-600" /> Proof-of-Work Portfolio Blueprints
              </h2>
              {roadmap.portfolio_projects.map((proj, idx) => (
                <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">{proj.title}</h3>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {proj.target_industry}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{proj.problem_statement}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {proj.tech_stack.map((tech, tIdx) => (
                      <span key={tIdx} className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                        {tech}
                      </span>
                    ))}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">Architecture: </span>
                    {proj.architecture_overview}
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-sm text-emerald-900">
                    <span className="font-semibold">Ready-to-Use XYZ Resume Bullet: </span>
                    {proj.resume_bullet_point}
                  </div>
                  <details className="rounded-xl border border-slate-200 p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-slate-700">
                      View Starter GitHub README.md
                    </summary>
                    <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                      {proj.github_readme_starter}
                    </pre>
                  </details>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
