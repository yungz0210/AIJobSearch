import { z } from "zod";

// ---------------------------------------------------------------------------
// 1. Job Analysis & Matching Schemas
// ---------------------------------------------------------------------------

export const JobAnalysisSchema = z.object({
  title: z.string().describe("Target job title extracted from the job posting"),
  company: z.string().describe("Hiring company name"),
  hard_skills: z.array(z.string()).default([]).describe("Required/preferred hard skills and technical tools"),
  soft_skills: z.array(z.string()).default([]).describe("Soft skills and leadership traits sought"),
  key_responsibilities: z.array(z.string()).default([]).describe("Core responsibilities and duties of the role"),
  experience_level: z.string().describe("Target seniority/experience level (Entry, Mid, Senior, Lead, Staff, Director)"),
});
export type JobAnalysis = z.infer<typeof JobAnalysisSchema>;

export const MatchEvaluationSchema = z.object({
  overall_score: z.number().min(0).max(100).describe("Match score between 0 and 100"),
  matching_qualifications: z.array(z.string()).default([]).describe("Key candidate strengths matching the job"),
  missing_gaps: z.array(z.string()).default([]).describe("Missing or underrepresented skills/requirements"),
  alignment_strategy: z.string().describe("Strategic positioning to bridge gaps ethically without fabricating facts"),
});
export type MatchEvaluation = z.infer<typeof MatchEvaluationSchema>;

// ---------------------------------------------------------------------------
// 2. Resume Schemas
// ---------------------------------------------------------------------------

export const ContactInfoSchema = z.object({
  full_name: z.string(),
  email: z.string().default(""),
  phone: z.string().optional().default(""),
  location: z.string().optional().default(""),
  linkedin: z.string().optional().default(""),
  github: z.string().optional().default(""),
  website: z.string().optional().default(""),
});

export const WorkExperienceItemSchema = z.object({
  company: z.string(),
  role: z.string(),
  dates: z.string(),
  location: z.string().optional().default(""),
  achievements: z.array(z.string()).describe("High-impact bullet points using action verbs + metrics + outcomes (XYZ)"),
});

export const EducationItemSchema = z.object({
  institution: z.string(),
  degree: z.string(),
  graduation_year: z.string(),
  details: z.string().optional().default(""),
});

export const ProjectItemSchema = z.object({
  name: z.string(),
  description: z.string(),
  url: z.string().optional().default(""),
});

export const SkillCategorySchema = z.object({
  category: z.string(),
  skills: z.array(z.string()),
});

export const TailoredResumePayloadSchema = z.object({
  contact_info: ContactInfoSchema,
  summary: z.string().describe("Concise 2-3 sentence tailored executive summary"),
  work_experience: z.array(WorkExperienceItemSchema),
  technical_skills: z.array(SkillCategorySchema),
  education: z.array(EducationItemSchema).default([]),
  certifications_or_projects: z.array(ProjectItemSchema).default([]),
});
export type TailoredResumePayload = z.infer<typeof TailoredResumePayloadSchema>;

// ---------------------------------------------------------------------------
// 3. Cover Letter Schemas
// ---------------------------------------------------------------------------

export const CoverLetterPayloadSchema = z.object({
  sender_name: z.string(),
  recipient_name: z.string().default("Hiring Team"),
  company: z.string(),
  job_title: z.string(),
  opening_paragraph: z.string(),
  body_paragraphs: z.array(z.string()),
  call_to_action: z.string(),
});
export type CoverLetterPayload = z.infer<typeof CoverLetterPayloadSchema>;

// ---------------------------------------------------------------------------
// 4. Reviewer / ATS Feedback Schemas
// ---------------------------------------------------------------------------

export const ReviewFeedbackSchema = z.object({
  pass_review: z.boolean().describe("True if ATS score >= 85 and achievements have strong metrics"),
  ats_score: z.number().min(0).max(100),
  critique: z.string(),
  suggestions: z.array(z.string()).default([]),
});
export type ReviewFeedback = z.infer<typeof ReviewFeedbackSchema>;

// ---------------------------------------------------------------------------
// 5. Market Demand & Career Intelligence Schemas
// ---------------------------------------------------------------------------

export const MarketSkillDemandSchema = z.object({
  skill_name: z.string(),
  frequency_score: z.number().min(0).max(100),
  importance: z.string().describe("'Core / Must-Have', 'High-Demand', or 'Emerging / Differentiator'"),
  category: z.string(),
  sample_use_cases: z.array(z.string()).default([]),
});

export const ExperienceTierExpectationSchema = z.object({
  band: z.string(),
  expectation: z.string(),
});

export const MarketDemandReportSchema = z.object({
  query: z.string(),
  location: z.string(),
  sample_size: z.number(),
  market_summary: z.string(),
  top_hard_skills: z.array(MarketSkillDemandSchema).default([]),
  top_soft_skills: z.array(z.string()).default([]),
  emerging_trends: z.array(z.string()).default([]),
  experience_expectations: z.array(ExperienceTierExpectationSchema).default([]),
  salary_insights: z.string(),
  top_hiring_companies: z.array(z.string()).default([]),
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
  search_url: z.string(),
  malaysia_subsidy_eligible: z.boolean().default(false),
});

export const SkillGapItemSchema = z.object({
  skill: z.string(),
  tier: z.string().describe("'Tier 1: Deal-Breaker', 'Tier 2: High-Leverage Booster', or 'Tier 3: Learn-on-the-Job'"),
  why_it_matters: z.string(),
  learning_pathway: z.array(LearningResourceSchema).default([]),
});

export const ProofOfWorkProjectSchema = z.object({
  title: z.string(),
  target_industry: z.string(),
  problem_statement: z.string(),
  tech_stack: z.array(z.string()).default([]),
  architecture_overview: z.string(),
  resume_bullet_point: z.string(),
  github_readme_starter: z.string(),
});

export const InterviewGapQuestionSchema = z.object({
  skill_gap: z.string(),
  question: z.string(),
  recruiter_intent: z.string(),
  recommended_star_response: z.string(),
});

export const EmployabilityRoadmapSchema = z.object({
  target_role: z.string(),
  current_readiness_score: z.number().min(0).max(100),
  time_to_ready_estimate: z.string(),
  executive_summary: z.string(),
  skill_gaps: z.array(SkillGapItemSchema).default([]),
  sprint_30_days: z.array(z.string()).default([]),
  sprint_60_days: z.array(z.string()).default([]),
  sprint_90_days: z.array(z.string()).default([]),
  portfolio_projects: z.array(ProofOfWorkProjectSchema).default([]),
  interview_gap_questions: z.array(InterviewGapQuestionSchema).default([]),
});
export type EmployabilityRoadmap = z.infer<typeof EmployabilityRoadmapSchema>;

// ---------------------------------------------------------------------------
// 7. Interview Drill Evaluation Schema
// ---------------------------------------------------------------------------

export const InterviewEvaluationSchema = z.object({
  overall_rating: z.enum(["Needs Work", "Good", "Exceptional"]),
  score: z.number().min(0).max(100),
  strengths: z.array(z.string()).default([]),
  flaws_or_red_flags: z.array(z.string()).default([]),
  polished_rewrite: z.string(),
});
export type InterviewEvaluation = z.infer<typeof InterviewEvaluationSchema>;
