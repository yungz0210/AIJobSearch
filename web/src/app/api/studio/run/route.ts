import { NextRequest, NextResponse } from "next/server";
import { runApplicationPipeline } from "@/lib/agent";
import type { ProviderId, ProviderKeys } from "@/lib/ai-router";
import { parseJobUrl } from "@/lib/parser";
import {
  renderCoverLetterHtml,
  renderCoverLetterMarkdown,
  renderResumeHtml,
  renderResumeMarkdown,
} from "@/lib/renderer";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      jobInput?: string;
      baseResume?: string;
      maxRefinements?: number;
      providerKeys?: ProviderKeys;
      preferredProvider?: ProviderId | "auto";
    };

    const rawJob = body.jobInput?.trim() || "";
    const baseResume = body.baseResume?.trim() || "";

    if (!rawJob) {
      return NextResponse.json({ error: "Job description or URL is required." }, { status: 400 });
    }
    if (!baseResume) {
      return NextResponse.json({ error: "Base resume text is required." }, { status: 400 });
    }

    const jobText = /^https?:\/\//i.test(rawJob) ? await parseJobUrl(rawJob) : rawJob;

    const result = await runApplicationPipeline({
      jobText,
      baseResume,
      maxRefinements: Math.min(Math.max(body.maxRefinements ?? 1, 0), 2),
      options: {
        providerKeys: body.providerKeys,
        preferredProvider: body.preferredProvider,
      },
    });

    return NextResponse.json({
      ...result,
      resumeHtml: renderResumeHtml(result.tailoredResume),
      coverLetterHtml: renderCoverLetterHtml(result.coverLetter),
      resumeMarkdown: renderResumeMarkdown(result.tailoredResume),
      coverLetterMarkdown: renderCoverLetterMarkdown(result.coverLetter),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Pipeline execution failed" },
      { status: 500 }
    );
  }
}
