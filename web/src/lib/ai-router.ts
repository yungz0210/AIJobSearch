import { z } from "zod";

export type ProviderId = "gemini" | "openrouter" | "groq" | "cerebras";

export interface ProviderKeys {
  gemini?: string; // Supports comma-separated rotation pool
  openrouter?: string; // OpenRouter API key (uses :free models)
  groq?: string; // Groq free-tier API key
  cerebras?: string; // Cerebras Inference API key (replaces retired GitHub Models)
}

export interface RouterOptions {
  providerKeys?: ProviderKeys;
  preferredProvider?: ProviderId | "auto";
  temperature?: number;
}

export interface AttemptTrace {
  provider: ProviderId;
  model: string;
  status: "success" | "cooldown_skipped" | "rate_limited" | "timeout" | "auth_error" | "parse_error" | "error";
  detail?: string;
  latencyMs?: number;
}

export interface RouterMeta {
  provider: ProviderId;
  model: string;
  latencyMs: number;
  fallbacksUsed: number;
  attempts: AttemptTrace[];
}

export interface ProviderDefinition {
  id: ProviderId;
  label: string;
  description: string;
  freeSignupUrl: string;
  models: string[];
}

export const PROVIDER_CATALOG: ProviderDefinition[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    description: "Free tier via Google AI Studio (supports comma-separated key rotation)",
    freeSignupUrl: "https://aistudio.google.com/app/apikey",
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.8-flash"],
  },
  {
    id: "openrouter",
    label: "OpenRouter Free",
    description: "Auto-routes across OpenRouter's zero-cost :free model pool",
    freeSignupUrl: "https://openrouter.ai/keys",
    models: [
      "openrouter/free",
      "google/gemma-4-31b-it:free",
      "qwen/qwen3.8-27b:free",
      "nvidia/nemotron-3-ultra-550b-a55b:free",
    ],
  },
  {
    id: "groq",
    label: "Groq Free",
    description: "Ultra-fast LPU inference on open-weight production models",
    freeSignupUrl: "https://console.groq.com/keys",
    models: [
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant",
    ],
  },
  {
    id: "cerebras",
    label: "Cerebras Free",
    description: "High-speed free inference fallback (replaces retired GitHub Models)",
    freeSignupUrl: "https://cloud.cerebras.ai/",
    models: ["gpt-oss-120b", "qwen-3.8-27b"],
  },
];

// ---------------------------------------------------------------------------
// In-Memory Cooldown Store (persists across warm serverless invocations)
// ---------------------------------------------------------------------------

interface CooldownEntry {
  until: number;
  reason: string;
}

const cooldownMap = new Map<string, CooldownEntry>();
let geminiKeyCursor = 0;

function cooldownKey(provider: ProviderId, model: string): string {
  return `${provider}:${model}`;
}

function setCooldown(provider: ProviderId, model: string, durationMs: number, reason: string) {
  cooldownMap.set(cooldownKey(provider, model), {
    until: Date.now() + durationMs,
    reason,
  });
}

function getCooldown(provider: ProviderId, model: string): CooldownEntry | null {
  const entry = cooldownMap.get(cooldownKey(provider, model));
  if (!entry) return null;
  if (Date.now() >= entry.until) {
    cooldownMap.delete(cooldownKey(provider, model));
    return null;
  }
  return entry;
}

// ---------------------------------------------------------------------------
// Key Resolution
// ---------------------------------------------------------------------------

function resolveKeys(byok?: ProviderKeys): Record<ProviderId, string[]> {
  const splitKeys = (raw?: string) =>
    (raw || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const geminiKeys = [
    ...splitKeys(byok?.gemini),
    ...splitKeys(process.env.GEMINI_API_KEYS),
    ...splitKeys(process.env.GEMINI_API_KEY),
  ];

  const openrouterKeys = [
    ...splitKeys(byok?.openrouter),
    ...splitKeys(process.env.OPENROUTER_API_KEY),
  ];

  const groqKeys = [
    ...splitKeys(byok?.groq),
    ...splitKeys(process.env.GROQ_API_KEY),
  ];

  const cerebrasKeys = [
    ...splitKeys(byok?.cerebras),
    ...splitKeys(process.env.CEREBRAS_API_KEY),
  ];

  const dedupe = (arr: string[]) => Array.from(new Set(arr));

  return {
    gemini: dedupe(geminiKeys),
    openrouter: dedupe(openrouterKeys),
    groq: dedupe(groqKeys),
    cerebras: dedupe(cerebrasKeys),
  };
}

export function getProviderStatuses(byok?: ProviderKeys) {
  const resolved = resolveKeys(byok);
  const envOnly = resolveKeys(undefined);

  return PROVIDER_CATALOG.map((def) => {
    const activeCooldowns = def.models
      .map((m) => {
        const cd = getCooldown(def.id, m);
        return cd
          ? { model: m, secondsLeft: Math.ceil((cd.until - Date.now()) / 1000), reason: cd.reason }
          : null;
      })
      .filter(Boolean);

    return {
      id: def.id,
      label: def.label,
      description: def.description,
      freeSignupUrl: def.freeSignupUrl,
      models: def.models,
      configuredOnServer: envOnly[def.id].length > 0,
      configuredTotal: resolved[def.id].length > 0,
      keyCount: resolved[def.id].length,
      cooldowns: activeCooldowns,
    };
  });
}

// ---------------------------------------------------------------------------
// Low-Level HTTP Clients
// ---------------------------------------------------------------------------

class ProviderHttpError extends Error {
  status: number;
  retryAfterMs?: number;
  constructor(message: string, status: number, retryAfterMs?: number) {
    super(message);
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (!Number.isNaN(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 30 * 60 * 1000);
  }
  return undefined;
}

async function callGemini(
  apiKey: string,
  model: string,
  systemInstruction: string,
  prompt: string,
  temperature: number,
  expectJson: boolean
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body: Record<string, unknown> = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature,
      ...(expectJson ? { responseMimeType: "application/json" } : {}),
    },
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(22_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new ProviderHttpError(
      `Gemini ${res.status}: ${errText.slice(0, 220)}`,
      res.status,
      parseRetryAfter(res.headers.get("retry-after"))
    );
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text.trim()) {
    throw new Error("Gemini returned an empty response");
  }
  return text;
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  systemInstruction: string,
  prompt: string,
  temperature: number,
  expectJson: boolean,
  extraHeaders?: Record<string, string>
): Promise<string> {
  const body: Record<string, unknown> = {
    model,
    temperature,
    messages: [
      { role: "system", content: systemInstruction },
      { role: "user", content: prompt },
    ],
  };

  // GitHub Models & Groq support json_object cleanly; OpenRouter free models vary so we rely on prompt + extractor for OpenRouter
  if (expectJson && !endpoint.includes("openrouter.ai")) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(22_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new ProviderHttpError(
      `${res.status}: ${errText.slice(0, 220)}`,
      res.status,
      parseRetryAfter(res.headers.get("retry-after"))
    );
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content || "";
  if (!text.trim()) {
    throw new Error("Provider returned an empty response");
  }
  return text;
}

// ---------------------------------------------------------------------------
// JSON Extraction & Repair
// ---------------------------------------------------------------------------

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  // Strip markdown code fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  // Find outermost JSON object boundaries
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  const sliced =
    firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;

  // Strip trailing commas before } or ] that smaller models occasionally emit
  return sliced.replace(/,\s*([}\]])/g, "$1");
}

// ---------------------------------------------------------------------------
// Main Waterfall Execution
// ---------------------------------------------------------------------------

function buildProviderOrder(preferred?: ProviderId | "auto"): ProviderId[] {
  const baseOrder: ProviderId[] = ["gemini", "openrouter", "groq", "cerebras"];
  if (!preferred || preferred === "auto") return baseOrder;
  return [preferred, ...baseOrder.filter((p) => p !== preferred)];
}

export async function generateStructured<T extends z.ZodTypeAny>(params: {
  schema: T;
  systemInstruction: string;
  prompt: string;
  options?: RouterOptions;
}): Promise<{ data: z.infer<T>; meta: RouterMeta }> {
  const { schema, systemInstruction, prompt, options } = params;
  const temperature = options?.temperature ?? 0.2;
  const resolvedKeys = resolveKeys(options?.providerKeys);
  const providerOrder = buildProviderOrder(options?.preferredProvider);

  const totalConfiguredKeys = Object.values(resolvedKeys).reduce((sum, arr) => sum + arr.length, 0);
  if (totalConfiguredKeys === 0) {
    throw new Error(
      "No AI provider keys configured. Add at least one free key (Gemini, OpenRouter, Groq, or Cerebras) in Engine Settings or Vercel Environment Variables."
    );
  }

  const jsonSchema = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  const schemaPrompt = `${prompt}

--- STRICT OUTPUT FORMAT ---
Return ONLY a single valid JSON object (no markdown fences, no commentary) matching this exact JSON Schema:
${JSON.stringify(jsonSchema, null, 2)}
`;

  const attempts: AttemptTrace[] = [];

  for (const providerId of providerOrder) {
    const keys = resolvedKeys[providerId];
    if (!keys.length) continue;

    const providerDef = PROVIDER_CATALOG.find((p) => p.id === providerId)!;
    let providerAuthFailed = false;

    for (const model of providerDef.models) {
      if (providerAuthFailed) break;

      const cd = getCooldown(providerId, model);
      if (cd) {
        attempts.push({
          provider: providerId,
          model,
          status: "cooldown_skipped",
          detail: cd.reason,
        });
        continue;
      }

      // For Gemini, try rotating through all available keys before cooling down the model
      const keyTries = providerId === "gemini" ? keys.length : 1;

      for (let kIdx = 0; kIdx < keyTries; kIdx++) {
        const apiKey =
          providerId === "gemini"
            ? keys[(geminiKeyCursor + kIdx) % keys.length]
            : keys[0];

        const startedAt = Date.now();
        try {
          let rawText: string;

          if (providerId === "gemini") {
            rawText = await callGemini(apiKey, model, systemInstruction, schemaPrompt, temperature, true);
            geminiKeyCursor = (geminiKeyCursor + kIdx) % keys.length;
          } else if (providerId === "openrouter") {
            rawText = await callOpenAICompatible(
              "https://openrouter.ai/api/v1/chat/completions",
              apiKey,
              model,
              systemInstruction,
              schemaPrompt,
              temperature,
              true,
              {
                "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://ai-job-search.vercel.app",
                "X-Title": "AI Job Search Studio",
              }
            );
          } else if (providerId === "groq") {
            rawText = await callOpenAICompatible(
              "https://api.groq.com/openai/v1/chat/completions",
              apiKey,
              model,
              systemInstruction,
              schemaPrompt,
              temperature,
              true
            );
          } else {
            rawText = await callOpenAICompatible(
              "https://api.cerebras.ai/v1/chat/completions",
              apiKey,
              model,
              systemInstruction,
              schemaPrompt,
              temperature,
              true
            );
          }

          const extracted = extractJsonObject(rawText);
          const parsedJson = JSON.parse(extracted);
          const validated = schema.parse(parsedJson);

          const latencyMs = Date.now() - startedAt;
          attempts.push({ provider: providerId, model, status: "success", latencyMs });

          return {
            data: validated,
            meta: {
              provider: providerId,
              model,
              latencyMs,
              fallbacksUsed: attempts.filter((a) => a.status !== "success").length,
              attempts,
            },
          };
        } catch (err) {
          const latencyMs = Date.now() - startedAt;

          if (err instanceof ProviderHttpError) {
            if (err.status === 401 || err.status === 403) {
              attempts.push({
                provider: providerId,
                model,
                status: "auth_error",
                detail: err.message,
                latencyMs,
              });
              if (providerId === "gemini" && kIdx < keyTries - 1) {
                continue; // Try next Gemini key
              }
              providerAuthFailed = true;
              break;
            }

            if (err.status === 429 || err.status === 402 || err.status === 503 || err.status === 404) {
              attempts.push({
                provider: providerId,
                model,
                status: "rate_limited",
                detail: err.message,
                latencyMs,
              });
              if (providerId === "gemini" && err.status === 429 && kIdx < keyTries - 1) {
                geminiKeyCursor = (geminiKeyCursor + kIdx + 1) % keys.length;
                continue; // Rotate to next Gemini key
              }
              const duration =
                err.retryAfterMs ??
                (err.status === 404 || err.status === 402
                  ? 30 * 60 * 1000
                  : err.status === 429
                    ? 10 * 60 * 1000
                    : 3 * 60 * 1000);
              setCooldown(providerId, model, duration, `HTTP ${err.status}`);
              break; // Move to next model/provider
            }

            attempts.push({
              provider: providerId,
              model,
              status: "error",
              detail: err.message,
              latencyMs,
            });
            break;
          }

          // Handle timeout / network errors with cooldown so hung models are skipped on subsequent steps
          const isTimeoutOrNetwork =
            err instanceof Error &&
            (err.name === "TimeoutError" ||
              err.name === "AbortError" ||
              /timeout|aborted|fetch failed/i.test(err.message));

          const errMsg = err instanceof Error ? err.message : String(err);
          if (isTimeoutOrNetwork) {
            attempts.push({
              provider: providerId,
              model,
              status: "timeout",
              detail: errMsg.slice(0, 180),
              latencyMs,
            });
            setCooldown(providerId, model, 5 * 60 * 1000, "Timeout");
            break;
          }

          // JSON parse or Zod schema error -> fall back to next model
          attempts.push({
            provider: providerId,
            model,
            status: "parse_error",
            detail: errMsg.slice(0, 200),
            latencyMs,
          });
          break;
        }
      }
    }
  }

  const summary = attempts
    .map((a) => `${a.provider}/${a.model} [${a.status}${a.detail ? `: ${a.detail.slice(0, 80)}` : ""}]`)
    .join(" → ");

  throw new Error(`All configured free AI models were exhausted or failed. Trace: ${summary}`);
}
