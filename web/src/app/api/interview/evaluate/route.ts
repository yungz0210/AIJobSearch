import { NextRequest, NextResponse } from "next/server";
import { evaluateInterviewAnswer } from "@/lib/agent";
import type { ProviderId, ProviderKeys } from "@/lib/ai-router";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      question?: string;
      skillGap?: string;
      recruiterIntent?: string;
      userAnswer?: string;
      providerKeys?: ProviderKeys;
      preferredProvider?: ProviderId | "auto";
    };

    if (!body.question?.trim() || !body.userAnswer?.trim()) {
      return NextResponse.json({ error: "Question and answer are required." }, { status: 400 });
    }

    const { data, meta } = await evaluateInterviewAnswer({
      question: body.question.trim(),
      skillGap: body.skillGap?.trim() || "General",
      recruiterIntent: body.recruiterIntent?.trim() || "Assess depth and learning agility",
      userAnswer: body.userAnswer.trim(),
      options: {
        providerKeys: body.providerKeys,
        preferredProvider: body.preferredProvider,
      },
    });

    return NextResponse.json({ evaluation: data, meta });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Answer evaluation failed" },
      { status: 500 }
    );
  }
}
