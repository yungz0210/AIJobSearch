"use client";

import { useState } from "react";
import { AlertTriangle, Building2, Loader2, Radar, TrendingUp, Wallet } from "lucide-react";
import type { RouterMeta } from "@/lib/ai-router";
import type { MarketDemandReport } from "@/lib/schemas";
import { safeJson, type SharedAppProps } from "./types";

const LOCATION_PRESETS = [
  "Kuala Lumpur, Malaysia",
  "Selangor / Cyberjaya, Malaysia",
  "Penang, Malaysia",
  "Johor Bahru, Malaysia",
  "Singapore",
  "Remote (Global / APAC)",
];

export function MarketRadarView({
  marketCorpus,
  setMarketCorpus,
  providerKeys,
  preferredProvider,
  marketReport,
  setMarketReport,
  openSettings,
}: SharedAppProps) {
  const [query, setQuery] = useState("AI & Full Stack Engineer");
  const [location, setLocation] = useState("Kuala Lumpur, Malaysia");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<RouterMeta | null>(null);

  const handleScan = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/market/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          location,
          sampleSize: 15,
          marketCorpus,
          providerKeys,
          preferredProvider,
        }),
      });
      const data = await safeJson<{ report: MarketDemandReport; meta: RouterMeta }>(res);
      if (!res.ok) throw new Error(data.error || "Market scan failed");
      setMarketReport(data.report);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Market scan failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Market Radar &amp; Skill Pulse</h1>
        <p className="mt-1 text-sm text-slate-600">
          Synthesize in-demand hard skills, emerging tools, seniority bands, and compensation benchmarks for Malaysia &amp; global hubs.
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
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Target Role / Track
            </label>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Senior Backend Engineer, AI Engineer, Product Manager"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Geographic Hub
            </label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {LOCATION_PRESETS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Optional: Paste Raw Job Postings Corpus (leave blank to use 2026 market benchmarks)
          </label>
          <textarea
            value={marketCorpus}
            onChange={(e) => setMarketCorpus(e.target.value)}
            rows={3}
            placeholder="Paste 2-5 job postings separated by --- if you want synthesis grounded in specific listings..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {meta ? (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-600">
              Last run: {meta.provider}/{meta.model} ({(meta.latencyMs / 1000).toFixed(1)}s
              {meta.fallbacksUsed > 0 ? `, ${meta.fallbacksUsed} fallback` : ""})
            </span>
          ) : (
            <span className="text-xs text-slate-400">Report is shared automatically with Employability Navigator</span>
          )}
          <button
            onClick={handleScan}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
            {loading ? "Synthesizing Market Pulse..." : "Run Market Radar"}
          </button>
        </div>
      </div>

      {marketReport && (
        <div className="space-y-5">
          {/* Executive Overview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">
              {marketReport.query} — {marketReport.location}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{marketReport.market_summary}</p>
          </div>

          {/* Skill Demand Heatmap Bars */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">Hard Skill Demand Intensity (0–100%)</h3>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700">Core / Must-Have</span>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">High-Demand</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">Emerging</span>
              </div>
            </div>

            <div className="space-y-3">
              {[...marketReport.top_hard_skills]
                .sort((a, b) => b.frequency_score - a.frequency_score)
                .map((s, idx) => {
                  const isCore = s.importance.toLowerCase().includes("core") || s.importance.toLowerCase().includes("must");
                  const isEmerging = s.importance.toLowerCase().includes("emerging");
                  const barColor = isCore ? "bg-rose-500" : isEmerging ? "bg-emerald-500" : "bg-blue-600";
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">{s.skill_name}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">
                            {s.category}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-700">{s.frequency_score}%</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${Math.min(100, Math.max(4, s.frequency_score))}%` }}
                        />
                      </div>
                      {s.sample_use_cases.length > 0 && (
                        <p className="text-xs text-slate-500">{s.sample_use_cases.slice(0, 2).join(" • ")}</p>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Salary, Emerging, Companies */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-slate-900">
                <Wallet className="h-4 w-4 text-emerald-600" />
                <h3 className="font-bold">Compensation Insights</h3>
              </div>
              <p className="mt-2 text-sm text-slate-700">{marketReport.salary_insights}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-slate-900">
                <TrendingUp className="h-4 w-4 text-blue-600" />
                <h3 className="font-bold">Emerging Trends</h3>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                {marketReport.emerging_trends.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-slate-900">
                <Building2 className="h-4 w-4 text-indigo-600" />
                <h3 className="font-bold">Active Hiring Companies</h3>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {marketReport.top_hiring_companies.map((c, i) => (
                  <span key={i} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Experience Bands */}
          {marketReport.experience_expectations.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 font-bold text-slate-900">Experience Tier Expectations</h3>
              <div className="grid gap-3 md:grid-cols-3">
                {marketReport.experience_expectations.map((tier, i) => (
                  <div key={i} className="rounded-xl bg-slate-50 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-blue-700">{tier.band}</p>
                    <p className="mt-1 text-sm text-slate-700">{tier.expectation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
