"use client";

import { useEffect } from "react";
import { Briefcase, ExternalLink, RefreshCw, ShieldCheck, X, Zap } from "lucide-react";
import type { ProviderId, ProviderKeys } from "@/lib/ai-router";
import type { ProviderStatusInfo } from "./types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  providerKeys: ProviderKeys;
  setProviderKeys: (keys: ProviderKeys) => void;
  preferredProvider: ProviderId | "auto";
  setPreferredProvider: (p: ProviderId | "auto") => void;
  rapidApiKey: string;
  setRapidApiKey: (key: string) => void;
  statuses: ProviderStatusInfo[];
  onRefreshStatuses: () => void;
  refreshing: boolean;
}

export function SettingsModal({
  open,
  onClose,
  providerKeys,
  setProviderKeys,
  preferredProvider,
  setPreferredProvider,
  rapidApiKey,
  setRapidApiKey,
  statuses,
  onRefreshStatuses,
  refreshing,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const updateKey = (id: ProviderId, value: string) => {
    setProviderKeys({ ...providerKeys, [id]: value });
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4"
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Zap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                Free AI &amp; Job Board Settings
              </h2>
              <p className="text-xs text-slate-500">
                Auto-switches across free AI tiers when quota or rate limits (429) hit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">
          {/* Routing Order */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <label className="text-sm font-semibold text-slate-800">Primary Provider Preference</label>
                <p className="text-xs text-slate-500">
                  If the primary hits a rate limit, the router automatically waterfalls to the remaining configured providers.
                </p>
              </div>
              <select
                value={preferredProvider}
                onChange={(e) => setPreferredProvider(e.target.value as ProviderId | "auto")}
                className="w-full max-w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-500 focus:outline-none sm:w-auto sm:py-1.5"
              >
                <option value="auto">Auto Waterfall (Gemini → OpenRouter → Groq → Cerebras)</option>
                <option value="gemini">Prioritize Google Gemini</option>
                <option value="openrouter">Prioritize OpenRouter (:free)</option>
                <option value="groq">Prioritize Groq Free</option>
                <option value="cerebras">Prioritize Cerebras Free</option>
              </select>
            </div>
          </div>

          {/* Provider Cards */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-800">AI Provider Keys (BYOK + Server Env)</h3>
              <button
                type="button"
                onClick={onRefreshStatuses}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh Status
              </button>
            </div>

            {statuses.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200 p-3.5 sm:p-4">
                <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{p.label}</span>
                      {p.configuredTotal ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" />
                          {p.configuredOnServer ? "Server + Ready" : "BYOK Ready"} ({p.keyCount})
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                          Not configured
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{p.description}</p>
                  </div>
                  <a
                    href={p.freeSignupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                  >
                    Get free key <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <input
                  type="password"
                  value={providerKeys[p.id] || ""}
                  onChange={(e) => updateKey(p.id, e.target.value)}
                  placeholder={
                    p.id === "gemini"
                      ? "AIza... (optional: comma-separated keys for rotation)"
                      : p.id === "openrouter"
                        ? "sk-or-v1-... (uses $0 :free models only)"
                        : p.id === "groq"
                          ? "gsk_..."
                          : "csk-..."
                  }
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:text-sm"
                />

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {p.models.map((m) => {
                    const cd = p.cooldowns.find((c) => c.model === m);
                    return (
                      <span
                        key={m}
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${
                          cd
                            ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {m}
                        {cd ? ` (cooldown ${cd.secondsLeft}s)` : ""}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Optional JSearch RapidAPI Key for JobStreet MY + LinkedIn MY */}
          <div className="rounded-xl border border-slate-200 p-3.5 sm:p-4">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Briefcase className="h-4 w-4 text-blue-600" />
                  <span className="font-semibold text-slate-900">
                    JobStreet &amp; LinkedIn MY Aggregator (JSearch / RapidAPI)
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    Optional Free Tier
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pulls live JobStreet Malaysia, LinkedIn MY, and Indeed MY jobs directly inside Job Finder without Cloudflare/429 blocks.
                </p>
              </div>
              <a
                href="https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
              >
                Free JSearch Key <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <input
              type="password"
              value={rapidApiKey}
              onChange={(e) => setRapidApiKey(e.target.value)}
              placeholder="RapidAPI X-RapidAPI-Key (optional)"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:text-sm"
            />
          </div>

          <p className="text-xs text-slate-500">
            Keys entered here are saved only in your browser&apos;s <code className="rounded bg-slate-100 px-1">localStorage</code> and sent directly to your Next.js API routes. For permanent team/personal deployment, add them to Vercel Environment Variables.
          </p>
        </div>

        <div className="sticky bottom-0 z-10 flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
          >
            Save &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
}
