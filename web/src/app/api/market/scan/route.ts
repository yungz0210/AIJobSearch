import { NextRequest, NextResponse } from "next/server";
import { analyzeMarketDemand } from "@/lib/agent";
import type { ProviderId, ProviderKeys } from "@/lib/ai-router";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: string;
      location?: string;
      sampleSize?: number;
      marketCorpus?: string;
      providerKeys?: ProviderKeys;
      preferredProvider?: ProviderId | "auto";
    };

    if (!body.query?.trim()) {
      return NextResponse.json({ error: "Target role query is required." }, { status: 400 });
    }

    const { data, meta } = await analyzeMarketDemand({
      query: body.query.trim(),
      location: body.location?.trim() || "Kuala Lumpur, Malaysia",
      sampleSize: body.sampleSize ?? 15,
      marketCorpus: body.marketCorpus,
      options: {
        providerKeys: body.providerKeys,
        preferredProvider: body.preferredProvider,
      },
    });

    return NextResponse.json({ report: data, meta });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Market analysis failed" },
      { status: 500 }
    );
  }
}
