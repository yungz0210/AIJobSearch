import { NextRequest, NextResponse } from "next/server";
import { searchJobs, type JobSource } from "@/lib/job-search";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: string;
      location?: string;
      sources?: JobSource[];
      remoteOnly?: boolean;
      limit?: number;
      rapidApiKey?: string;
    };

    const query = body.query?.trim() || "";
    if (!query) {
      return NextResponse.json({ error: "Search keywords / role title is required." }, { status: 400 });
    }

    const result = await searchJobs({
      query,
      location: body.location?.trim() || "Kuala Lumpur, Malaysia",
      sources: body.sources,
      remoteOnly: Boolean(body.remoteOnly),
      limit: Math.min(Math.max(Number(body.limit) || 10, 1), 20),
      rapidApiKey: body.rapidApiKey,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Job search failed" },
      { status: 500 }
    );
  }
}
