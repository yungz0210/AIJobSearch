import { z } from "zod";

const optStr = () =>
  z
    .string()
    .nullish()
    .transform((v) => v ?? "");

const strArr = () =>
  z
    .array(z.string())
    .nullish()
    .transform((v) => v ?? []);

const scoreNum = () => z.coerce.number().min(0).max(100);

// ---------------------------------------------------------------------------
// 1. Job Analysis & Matching Schemas
// ---------------------------------------------------------------------------

export const JobAnalysisSchema = z.object({
  title: z.string().describe("Target job title extracted from the job posting"),
  company: z.string().nullish().transform((v) => v ?? "Target Company").describe("Hiring company name"),
  hard_skills: strArr().describe("Required/preferred hard skills and technical tools"),
  soft_skills: strArr().describe("Soft skills and leadership traits sought"),
  key_responsibilities: strArr().describe("Core responsibilities and duties of the role"),
  experience_level: z
    .string()
    .nullish()
    .transform((v) => v ?? "Mid-Senior")
    .describe("Target seniority/experience level (Entry, Mid, Senior, Lead, Staff, Director)"),
});
export type JobAnalysis = z.infer<typeof JobAnalysisSchema>;

export const MatchEvaluationSchema = z.object({
  overall_score: scoreNum().describe("Match score between 0 and 100"),
  matching_qualifications: strArr().describe("Key candidate strengths matching the job"),
  missing_gaps: strArr().describe("Missing or underrepresented skills/requirements"),
  alignment_strategy: z.string().describe("Strategic positioning to bridge gaps ethically without fabricating facts"),
});
export type MatchEvaluation = z.infer<typeof MatchEvaluationSchema>;

// ---------------------------------------------------------------------------
// 2. Resume Schemas
// ---------------------------------------------------------------------------

export const ContactInfoSchema = z.object({
  full_name: z.string(),
  email: optStr(),
  phone: optStr(),
  location: optStr(),
  linkedin: optStr(),
  github: optStr(),
  website: optStr(),
});

export const WorkExperienceItemSchema = z.object({
  company: z.string(),
  role: z.string(),
  dates: z.string(),
  location: optStr(),
  achievements: strArr().describe("High-impact bullet points using action verbs + metrics + outcomes (XYZ)"),
});

export const EducationItemSchema = z.object({
  institution: z.string(),
  degree: z.string(),
  graduation_year: optStr(),
  details: optStr(),
});

export const ProjectItemSchema = z.object({
  name: z.string(),
  description: z.string(),
  url: optStr(),
});

export const SkillCategorySchema = z.object({
  category: z.string(),
  skills: strArr(),
});

export const TailoredResumePayloadSchema = z.object({
  contact_info: ContactInfoSchema,
  summary: z.string().describe("Concise 2-3 sentence tailored executive summary"),
  work_experience: z.array(WorkExperienceItemSchema).nullish().transform((v) => v ?? []),
  technical_skills: z.array(SkillCategorySchema).nullish().transform((v) => v ?? []),
  education: z.array(EducationItemSchema).nullish().transform((v) => v ?? []),
  certifications_or_projects: z.array(ProjectItemSchema).nullish().transform((v) => v ?? []),
});
export type TailoredResumePayload = z.infer<typeof TailoredResumePayloadSchema>;

// ---------------------------------------------------------------------------
// 3. Cover Letter Schemas
// ---------------------------------------------------------------------------

export const CoverLetterPayloadSchema = z.object({
  sender_name: z.string(),
  recipient_name: z.string().nullish().transform((v) => v || "Hiring Team"),
  company: z.string(),
  job_title: z.string(),
  opening_paragraph: z.string(),
  body_paragraphs: strArr(),
  call_to_action: z.string(),
});
export type CoverLetterPayload = z.infer<typeof CoverLetterPayloadSchema>;

// ---------------------------------------------------------------------------
// 4. Reviewer / ATS Feedback Schemas
// ---------------------------------------------------------------------------

export const ReviewFeedbackSchema = z.object({
  pass_review: z.boolean().describe("True if ATS score >= 85 and achievements have strong metrics"),
  ats_score: scoreNum(),
  critique: z.string(),
  suggestions: strArr(),
});
export type ReviewFeedback = z.infer<typeof ReviewFeedbackSchema>;

// ---------------------------------------------------------------------------
// 5. Market Demand & Career Intelligence Schemas
// ---------------------------------------------------------------------------

export const MarketSkillDemandSchema = z.object({
  skill_name: z.string(),
  frequency_score: scoreNum(),
  importance: z.string().describe("'Core / Must-Have', 'High-Demand', or 'Emerging / Differentiator'"),
  category: z.string(),
  sample_use_cases: strArr(),
});

export const ExperienceTierExpectationSchema = z.object({
  band: z.string(),
  expectation: z.string(),
});

export const MarketDemandReportSchema = z.object({
  query: z.string(),
  location: z.string(),
  sample_size: z.coerce.number().default(15),
  market_summary: z.string(),
  top_hard_skills: z.array(MarketSkillDemandSchema).nullish().transform((v) => v ?? []),
  top_soft_skills: strArr(),
  emerging_trends: strArr(),
  experience_expectations: z.array(ExperienceTierExpectationSchema).nullish().transform((v) => v ?? []),
  salary_insights: z.string(),
  top_hiring_companies: strArr(),
});
export type MarketDemandReport = z.infer<typeof MarketDemandReportSchema>;

// ---------------------------------------------------------------------------
// 6. Employability & Upskilling Schemas
// ---------------------------------------------------------------------------

export const LearningResourceSchema = z.object({
  title: z.string(),
  provider: z.string(),
  resource_type: z.string(),
  cost_tier: z.string(),
  estimated_duration: z.string(),
  search_url: optStr(),
  malaysia_subsidy_eligible: z.boolean().nullish().transform((v) => v ?? false),
});

export const SkillGapItemSchema = z.object({
  skill: z.string(),
  tier: z.string().describe("'Tier 1: Deal-Breaker', 'Tier 2: High-Leverage Booster', or 'Tier 3: Learn-on-the-Job'"),
  why_it_matters: z.string(),
  learning_pathway: z.array(LearningResourceSchema).nullish().transform((v) => v ?? []),
});

export const ProofOfWorkProjectSchema = z.object({
  title: z.string(),
  target_industry: z.string(),
  problem_statement: z.string(),
  tech_stack: strArr(),
  architecture_overview: z.string(),
  resume_bullet_point: z.string(),
  github_readme_starter: optStr(),
});

export const InterviewGapQuestionSchema = z.object({
  skill_gap: z.string(),
  question: z.string(),
  recruiter_intent: z.string(),
  recommended_star_response: z.string(),
});

export const EmployabilityRoadmapSchema = z.object({
  target_role: z.string(),
  current_readiness_score: scoreNum(),
  time_to_ready_estimate: z.string(),
  executive_summary: z.string(),
  skill_gaps: z.array(SkillGapItemSchema).nullish().transform((v) => v ?? []),
  sprint_30_days: strArr(),
  sprint_60_days: strArr(),
  sprint_90_days: strArr(),
  portfolio_projects: z.array(ProofOfWorkProjectSchema).nullish().transform((v) => v ?? []),
  interview_gap_questions: z.array(InterviewGapQuestionSchema).nullish().transform((v) => v ?? []),
});
export type EmployabilityRoadmap = z.infer<typeof EmployabilityRoadmapSchema>;

// ---------------------------------------------------------------------------
// 7. Interview Drill Evaluation Schema
// ---------------------------------------------------------------------------

export const InterviewEvaluationSchema = z.object({
  overall_rating: z.enum(["Needs Work", "Good", "Exceptional"]),
  score: scoreNum(),
  strengths: strArr(),
  flaws_or_red_flags: strArr(),
  polished_rewrite: z.string(),
});
export type InterviewEvaluation = z.infer<typeof InterviewEvaluationSchema>;
