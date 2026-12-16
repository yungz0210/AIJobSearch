import { NextRequest, NextResponse } from "next/server";
import {
  analyzeJob,
  draftCoverLetter,
  draftTailoredResume,
  evaluateMatch,
  reviewApplication,
} from "@/lib/agent";
import type { ProviderId, ProviderKeys } from "@/lib/ai-router";
import {
  renderCoverLetterHtml,
  renderCoverLetterMarkdown,
  renderResumeHtml,
  renderResumeMarkdown,
} from "@/lib/renderer";
import type {
  CoverLetterPayload,
  JobAnalysis,
  MatchEvaluation,
  ReviewFeedback,
  TailoredResumePayload,
} from "@/lib/schemas";

export const maxDuration = 60;

type StepName = "analyze" | "match" | "resume" | "cover" | "review";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      step: StepName;
      jobText?: string;
      baseResume?: string;
      jobAnalysis?: JobAnalysis;
      matchEvaluation?: MatchEvaluation;
      tailoredResume?: TailoredResumePayload;
      coverLetter?: CoverLetterPayload;
      feedback?: ReviewFeedback;
      providerKeys?: ProviderKeys;
      preferredProvider?: ProviderId | "auto";
    };

    const options = {
      providerKeys: body.providerKeys,
      preferredProvider: body.preferredProvider,
    };

    switch (body.step) {
      case "analyze": {
        if (!body.jobText?.trim()) {
          return NextResponse.json({ error: "Job description text is required." }, { status: 400 });
        }
        const res = await analyzeJob(body.jobText, options);
        return NextResponse.json({ jobAnalysis: res.data, meta: res.meta });
      }

      case "match": {
        if (!body.jobAnalysis || !body.baseResume?.trim()) {
          return NextResponse.json({ error: "Job analysis and base resume are required." }, { status: 400 });
        }
        const res = await evaluateMatch(body.jobAnalysis, body.baseResume, options);
        return NextResponse.json({ matchEvaluation: res.data, meta: res.meta });
      }

      case "resume": {
        if (!body.jobAnalysis || !body.matchEvaluation || !body.baseResume?.trim()) {
          return NextResponse.json({ error: "Missing inputs to draft resume." }, { status: 400 });
        }
        const res = await draftTailoredResume(
          body.jobAnalysis,
          body.matchEvaluation,
          body.baseResume,
          body.feedback,
          options
        );
        return NextResponse.json({
          tailoredResume: res.data,
          resumeHtml: renderResumeHtml(res.data),
          resumeMarkdown: renderResumeMarkdown(res.data),
          meta: res.meta,
        });
      }

      case "cover": {
        if (!body.jobAnalysis || !body.matchEvaluation || !body.tailoredResume) {
          return NextResponse.json({ error: "Missing inputs to draft cover letter." }, { status: 400 });
        }
        const res = await draftCoverLetter(
          body.jobAnalysis,
          body.matchEvaluation,
          body.tailoredResume,
          body.feedback,
          options
        );
        return NextResponse.json({
          coverLetter: res.data,
          coverLetterHtml: renderCoverLetterHtml(res.data),
          coverLetterMarkdown: renderCoverLetterMarkdown(res.data),
          meta: res.meta,
        });
      }

      case "review": {
        if (!body.jobAnalysis || !body.tailoredResume || !body.coverLetter) {
          return NextResponse.json({ error: "Missing inputs to review application." }, { status: 400 });
        }
        const res = await reviewApplication(body.jobAnalysis, body.tailoredResume, body.coverLetter, options);
        return NextResponse.json({ review: res.data, meta: res.meta });
      }

      default:
        return NextResponse.json({ error: `Unknown step: ${String(body.step)}` }, { status: 400 });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Step execution failed" },
      { status: 500 }
    );
  }
}
