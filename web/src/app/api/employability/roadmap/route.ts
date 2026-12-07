import { NextRequest, NextResponse } from "next/server";
import { generateEmployabilityRoadmap } from "@/lib/agent";
import type { ProviderId, ProviderKeys } from "@/lib/ai-router";
import type { MarketDemandReport } from "@/lib/schemas";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      baseResume?: string;
      targetRole?: string;
      marketReport?: MarketDemandReport | null;
      budgetPreference?: string;
      hoursPerWeek?: number;
      providerKeys?: ProviderKeys;
      preferredProvider?: ProviderId | "auto";
    };

    if (!body.baseResume?.trim()) {
      return NextResponse.json({ error: "Base resume text is required." }, { status: 400 });
    }
    if (!body.targetRole?.trim()) {
      return NextResponse.json({ error: "Target role is required." }, { status: 400 });
    }

    const { data, meta } = await generateEmployabilityRoadmap({
      baseResume: body.baseResume.trim(),
      targetRole: body.targetRole.trim(),
      marketReport: body.marketReport ?? null,
      budgetPreference: body.budgetPreference || "All Tiers",
      hoursPerWeek: body.hoursPerWeek ?? 10,
      options: {
        providerKeys: body.providerKeys,
        preferredProvider: body.preferredProvider,
      },
    });

    return NextResponse.json({ roadmap: data, meta });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Employability roadmap generation failed" },
      { status: 500 }
    );
  }
}
