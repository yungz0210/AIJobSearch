import { generateStructured, type RouterMeta, type RouterOptions } from "./ai-router";
import {
  CoverLetterPayloadSchema,
  EmployabilityRoadmapSchema,
  InterviewEvaluationSchema,
  JobAnalysisSchema,
  MarketDemandReportSchema,
  MatchEvaluationSchema,
  ReviewFeedbackSchema,
  TailoredResumePayloadSchema,
  type CoverLetterPayload,
  type EmployabilityRoadmap,
  type InterviewEvaluation,
  type JobAnalysis,
  type MarketDemandReport,
  type MatchEvaluation,
  type ReviewFeedback,
  type TailoredResumePayload,
} from "./schemas";

export interface StepTrace {
  step: string;
  meta: RouterMeta;
}

// ---------------------------------------------------------------------------
// PASS 1: Job Analysis & Match Evaluation
// ---------------------------------------------------------------------------

export async function analyzeJob(jobText: string, options?: RouterOptions) {
  return generateStructured({
    schema: JobAnalysisSchema,
    systemInstruction:
      "You are an expert Technical Talent Sourcer. Analyze the provided job posting and extract hard skills, soft skills, key responsibilities, target experience level, and company details with utmost precision.",
    prompt: `Extract structured information from this job posting:\n\n--- JOB POSTING ---\n${jobText}\n-------------------`,
    options,
  });
}

export async function evaluateMatch(
  jobAnalysis: JobAnalysis,
  baseResume: string,
  options?: RouterOptions
) {
  return generateStructured({
    schema: MatchEvaluationSchema,
    systemInstruction:
      "You are a rigorous Technical Hiring Committee Member. Evaluate the candidate's base profile against the target job requirements. Score honestly (0-100), identify exact matching strengths, point out gaps, and devise an ethical alignment strategy to bridge gaps.",
    prompt: `Compare the Candidate Base Profile against the Target Job Analysis.

--- TARGET JOB ANALYSIS ---
Title: ${jobAnalysis.title}
Company: ${jobAnalysis.company}
Experience Level: ${jobAnalysis.experience_level}
Hard Skills: ${jobAnalysis.hard_skills.join(", ")}
Soft Skills: ${jobAnalysis.soft_skills.join(", ")}
Key Responsibilities: ${jobAnalysis.key_responsibilities.join(", ")}

--- CANDIDATE BASE PROFILE ---
${baseResume}
------------------------------

Generate a comprehensive match evaluation and alignment strategy.`,
    options,
  });
}

// ---------------------------------------------------------------------------
// PASS 2: Drafter Agent (Resume & Cover Letter)
// ---------------------------------------------------------------------------

export async function draftTailoredResume(
  jobAnalysis: JobAnalysis,
  matchEvaluation: MatchEvaluation,
  baseResume: string,
  feedback?: ReviewFeedback,
  options?: RouterOptions
) {
  const feedbackSection = feedback
    ? `\n--- PREVIOUS ATS CRITIQUE & REQUIRED IMPROVEMENTS ---\nATS Score: ${feedback.ats_score}/100\nCritique: ${feedback.critique}\nActionable Suggestions:\n${JSON.stringify(feedback.suggestions, null, 2)}\nPlease thoroughly address all critique and suggestions in this refined version!\n---------------------------------------------------\n`
    : "";

  return generateStructured({
    schema: TailoredResumePayloadSchema,
    systemInstruction:
      "You are an Elite Executive Resume Strategist specializing in ATS-optimized, high-conversion tech resumes.\nRULES:\n1. STRICT TRUTH: Do NOT invent employment history, fake degrees, companies, or dates. Use only the candidate's authentic background.\n2. IMPACT FORMULA: Rewrite bullet points using the Google XYZ formula ('Accomplished [X] as measured by [Y], by doing [Z]').\n3. KEYWORD ALIGNMENT: Incorporate relevant hard skills and keywords from the target job where the candidate has genuine experience.\n4. 1-PAGE CONCISENESS: Keep descriptions tight, high-density, and impactful.",
    prompt: `Draft a tailored, 1-page structured resume payload for the target role.

--- TARGET JOB ---
Title: ${jobAnalysis.title}
Company: ${jobAnalysis.company}
Target Hard Skills: ${jobAnalysis.hard_skills.join(", ")}
Target Soft Skills: ${jobAnalysis.soft_skills.join(", ")}

--- MATCH STRATEGY ---
Alignment Strategy: ${matchEvaluation.alignment_strategy}
Matching Qualifications: ${matchEvaluation.matching_qualifications.join(", ")}

--- CANDIDATE BASE PROFILE ---
${baseResume}
${feedbackSection}

Generate the complete TailoredResumePayload.`,
    options,
  });
}

export async function draftCoverLetter(
  jobAnalysis: JobAnalysis,
  matchEvaluation: MatchEvaluation,
  tailoredResume: TailoredResumePayload,
  feedback?: ReviewFeedback,
  options?: RouterOptions
) {
  const feedbackSection = feedback
    ? `\n--- PREVIOUS ATS CRITIQUE ---\nCritique: ${feedback.critique}\nSuggestions: ${feedback.suggestions.join(", ")}\nAddress these points in the revised cover letter.\n----------------------------\n`
    : "";

  return generateStructured({
    schema: CoverLetterPayloadSchema,
    systemInstruction:
      "You are a top-tier Executive Communications Coach. Draft a compelling, modern, authentic cover letter. Avoid cliché corporate fluff ('I am writing to express my enthusiasm...'). Open with a strong value-hook, highlight 2-3 specific quantifiable achievements directly relevant to the role's challenges, and close with a confident, proactive call to action.",
    prompt: `Draft a tailored CoverLetterPayload for:

Candidate: ${tailoredResume.contact_info.full_name}
Target Role: ${jobAnalysis.title}
Company: ${jobAnalysis.company}
Key Skills to Highlight: ${jobAnalysis.hard_skills.slice(0, 6).join(", ")}
Alignment Strategy: ${matchEvaluation.alignment_strategy}
Summary Pitch: ${tailoredResume.summary}
${feedbackSection}

Generate the complete CoverLetterPayload.`,
    options,
  });
}

// ---------------------------------------------------------------------------
// PASS 3: Reviewer & ATS Validator
// ---------------------------------------------------------------------------

export async function reviewApplication(
  jobAnalysis: JobAnalysis,
  tailoredResume: TailoredResumePayload,
  coverLetter: CoverLetterPayload,
  options?: RouterOptions
) {
  return generateStructured({
    schema: ReviewFeedbackSchema,
    systemInstruction:
      "You are an Elite Executive Recruiter and ATS Validation Algorithm. Strictly evaluate the drafted resume and cover letter against the target job requirements.\n- Grade the ATS readiness & keyword match score (0 to 100).\n- Set pass_review = true ONLY if score >= 85 AND achievements feature strong metric outcomes.\n- Provide critical, constructive feedback on weak action verbs, keyword gaps, or tone.",
    prompt: `Review the tailored application materials:

--- TARGET JOB ---
Title: ${jobAnalysis.title} at ${jobAnalysis.company}
Required Hard Skills: ${jobAnalysis.hard_skills.join(", ")}
Key Responsibilities: ${jobAnalysis.key_responsibilities.join(", ")}

--- DRAFTED RESUME SUMMARY & HIGHLIGHTS ---
Candidate: ${tailoredResume.contact_info.full_name}
Summary: ${tailoredResume.summary}
Technical Skills: ${JSON.stringify(tailoredResume.technical_skills)}
Experience Highlights:
${JSON.stringify(
  tailoredResume.work_experience.map((e) => ({
    role: e.role,
    company: e.company,
    achievements: e.achievements,
  })),
  null,
  2
)}

--- DRAFTED COVER LETTER ---
Opening: ${coverLetter.opening_paragraph}
Body: ${JSON.stringify(coverLetter.body_paragraphs)}
Closing: ${coverLetter.call_to_action}

Perform a rigorous evaluation and output the ReviewFeedback.`,
    options,
  });
}

export async function runApplicationPipeline(params: {
  jobText: string;
  baseResume: string;
  maxRefinements?: number;
  options?: RouterOptions;
}) {
  const { jobText, baseResume, maxRefinements = 1, options } = params;
  const traces: StepTrace[] = [];

  const jobRes = await analyzeJob(jobText, options);
  traces.push({ step: "Pass 1A: Job Analysis", meta: jobRes.meta });
  const jobAnalysis = jobRes.data;

  const matchRes = await evaluateMatch(jobAnalysis, baseResume, options);
  traces.push({ step: "Pass 1B: Match Evaluation", meta: matchRes.meta });
  const matchEvaluation = matchRes.data;

  let resumeRes = await draftTailoredResume(jobAnalysis, matchEvaluation, baseResume, undefined, options);
  traces.push({ step: "Pass 2A: Draft Resume", meta: resumeRes.meta });
  let tailoredResume = resumeRes.data;

  let clRes = await draftCoverLetter(jobAnalysis, matchEvaluation, tailoredResume, undefined, options);
  traces.push({ step: "Pass 2B: Draft Cover Letter", meta: clRes.meta });
  let coverLetter = clRes.data;

  let revRes = await reviewApplication(jobAnalysis, tailoredResume, coverLetter, options);
  traces.push({ step: "Pass 3: ATS Review", meta: revRes.meta });
  let review = revRes.data;

  let iteration = 0;
  while ((!review.pass_review || review.ats_score < 85) && iteration < maxRefinements) {
    iteration++;
    resumeRes = await draftTailoredResume(jobAnalysis, matchEvaluation, baseResume, review, options);
    traces.push({ step: `Refinement ${iteration}: Resume`, meta: resumeRes.meta });
    tailoredResume = resumeRes.data;

    clRes = await draftCoverLetter(jobAnalysis, matchEvaluation, tailoredResume, review, options);
    traces.push({ step: `Refinement ${iteration}: Cover Letter`, meta: clRes.meta });
    coverLetter = clRes.data;

    revRes = await reviewApplication(jobAnalysis, tailoredResume, coverLetter, options);
    traces.push({ step: `Refinement ${iteration}: ATS Review`, meta: revRes.meta });
    review = revRes.data;
  }

  return {
    jobAnalysis,
    matchEvaluation,
    tailoredResume,
    coverLetter,
    review,
    traces,
  };
}

// ---------------------------------------------------------------------------
// PASS 4: Market Demand Intelligence
// ---------------------------------------------------------------------------

export async function analyzeMarketDemand(params: {
  query: string;
  location: string;
  sampleSize?: number;
  marketCorpus?: string;
  options?: RouterOptions;
}): Promise<{ data: MarketDemandReport; meta: RouterMeta }> {
  const { query, location, sampleSize = 15, marketCorpus, options } = params;
  const corpusSection =
    marketCorpus && marketCorpus.trim()
      ? marketCorpus.trim()
      : `Note: No raw job postings were pasted; synthesize verified 2026 labor market benchmarks for '${query}' in '${location}'.`;

  return generateStructured({
    schema: MarketDemandReportSchema,
    systemInstruction:
      "You are a Chief Labor Market Economist & Senior Technical Talent Strategist specializing in the technology ecosystem (Southeast Asia, Malaysia, and Global Tech). You analyze job postings and market data to extract accurate skill demand frequencies, must-have prerequisites vs. emerging differentiators, market compensation insights, and actionable hiring trends.",
    prompt: `Synthesize labor market demand for:
Target Role: ${query}
Geographic Hub: ${location}
Sample Postings Analyzed: ${sampleSize}

--- MARKET POSTINGS DATA ---
${corpusSection}
----------------------------

Extract and produce a comprehensive MarketDemandReport:
1. Identify the top 8-12 technical hard skills with accurate relative frequency scores (0-100), importance tags ('Core / Must-Have', 'High-Demand', or 'Emerging / Differentiator'), category, and real use cases.
2. Highlight key soft skills and emerging/breakout tools.
3. Detail experience expectations across Junior, Mid, and Senior tiers.
4. Provide realistic compensation insights (incorporating local currency e.g. MYR / SGD / USD where appropriate).
5. List active hiring companies or major industry sectors.`,
    options,
  });
}

// ---------------------------------------------------------------------------
// PASS 5: Employability Diagnostic & Upskilling Roadmap
// ---------------------------------------------------------------------------

export async function generateEmployabilityRoadmap(params: {
  baseResume: string;
  targetRole: string;
  marketReport?: MarketDemandReport | null;
  budgetPreference?: string;
  hoursPerWeek?: number;
  options?: RouterOptions;
}): Promise<{ data: EmployabilityRoadmap; meta: RouterMeta }> {
  const {
    baseResume,
    targetRole,
    marketReport,
    budgetPreference = "All Tiers",
    hoursPerWeek = 10,
    options,
  } = params;

  const marketContext = marketReport
    ? `\n--- RECENT MARKET DEMAND INTELLIGENCE ---\nTarget Query: ${marketReport.query} in ${marketReport.location}\nKey Market Hard Skills: ${marketReport.top_hard_skills
        .slice(0, 10)
        .map((s) => `${s.skill_name} (${s.importance})`)
        .join(", ")}\nEmerging Trends: ${marketReport.emerging_trends.join(", ")}\nSalary Trends: ${marketReport.salary_insights}\n----------------------------------------\n`
    : "";

  return generateStructured({
    schema: EmployabilityRoadmapSchema,
    systemInstruction:
      "You are an Elite Career Transition Architect & Technical Engineering Mentor. Evaluate a candidate's genuine background against real market standards using the Pareto 80/20 principle:\n1. NO FLUFF: Be brutally honest with the candidate's current readiness score (0-100).\n2. 80/20 GAP PRIORITIZATION: Classify gaps into 'Tier 1: Deal-Breaker', 'Tier 2: High-Leverage Booster', or 'Tier 3: Learn-on-the-Job'.\n3. BUDGET-ADAPTIVE LEARNING: Provide curated resources across 4 tiers: Free / RM0, Budget (< RM150 / $30), Professional Certifications, and Physical / Bootcamp / Subsidized Hubs (especially Malaysia: HRD Corp claimable, 42KL, Next Academy, MDEC).\n4. PROOF-OF-WORK: Suggest 1-2 portfolio project blueprints with system architecture, starter README, and pre-written XYZ resume bullet points.\n5. TOUGH GAP INTERVIEW PREP: Provide 3-4 tough questions recruiters ask about their specific weak spots with STAR-method responses.",
    prompt: `Perform a comprehensive Employability Diagnostic and generate an action-oriented EmployabilityRoadmap:

Target Role / Track: ${targetRole}
Candidate Available Study Time: ${hoursPerWeek} hours/week
Preferred Budget Focus: ${budgetPreference}
${marketContext}

--- CANDIDATE BASE RESUME PROFILE ---
${baseResume}
-------------------------------------

Generate the complete EmployabilityRoadmap.`,
    options,
  });
}

// ---------------------------------------------------------------------------
// PASS 6: Tough Gap Interview Answer Evaluator
// ---------------------------------------------------------------------------

export async function evaluateInterviewAnswer(params: {
  question: string;
  skillGap: string;
  recruiterIntent: string;
  userAnswer: string;
  options?: RouterOptions;
}): Promise<{ data: InterviewEvaluation; meta: RouterMeta }> {
  const { question, skillGap, recruiterIntent, userAnswer, options } = params;

  return generateStructured({
    schema: InterviewEvaluationSchema,
    systemInstruction:
      "You are a Tough Tech Hiring Manager evaluating a candidate's STAR-method interview response probing a known skill gap. Be direct, constructive, and specific.",
    prompt: `Evaluate this candidate's interview answer.

Question: ${question}
Skill Gap Probed: ${skillGap}
Recruiter Intent: ${recruiterIntent}

Candidate Draft Response:
"""${userAnswer}"""

Provide overall_rating ('Needs Work', 'Good', or 'Exceptional'), numeric score (0-100), strengths, flaws_or_red_flags, and a polished 1-paragraph STAR rewrite.`,
    options,
  });
}
