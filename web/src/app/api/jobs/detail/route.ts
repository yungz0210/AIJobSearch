import { NextRequest, NextResponse } from "next/server";
import { fetchJobDetail } from "@/lib/job-search";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      source?: string;
      jobId?: string;
      url?: string;
    };

    if (!body.url?.trim() && !body.jobId?.trim()) {
      return NextResponse.json({ error: "Job URL or LinkedIn jobId is required." }, { status: 400 });
    }

    const description = await fetchJobDetail({
      source: body.source || "web",
      jobId: body.jobId,
      url: body.url?.trim() || "",
    });

    return NextResponse.json({ description });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load job details" },
      { status: 400 }
    );
  }
}
