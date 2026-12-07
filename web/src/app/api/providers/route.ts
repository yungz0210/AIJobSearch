import { NextRequest, NextResponse } from "next/server";
import { getProviderStatuses, type ProviderKeys } from "@/lib/ai-router";

export async function GET() {
  return NextResponse.json({ providers: getProviderStatuses() });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { providerKeys?: ProviderKeys };
    return NextResponse.json({ providers: getProviderStatuses(body.providerKeys) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load provider status" },
      { status: 500 }
    );
  }
}
