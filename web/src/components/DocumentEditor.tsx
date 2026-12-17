"use client";

import { useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import type { CoverLetterPayload, TailoredResumePayload } from "@/lib/schemas";

interface ResumeEditorProps {
  value: TailoredResumePayload;
  onSave: (updated: TailoredResumePayload) => void;
  onCancel: () => void;
}

export function ResumeEditor({ value, onSave, onCancel }: ResumeEditorProps) {
  const [draft, setDraft] = useState<TailoredResumePayload>(() =>
    JSON.parse(JSON.stringify(value)) as TailoredResumePayload
  );

  const inputCls =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm";

  const updateContact = (field: keyof TailoredResumePayload["contact_info"], val: string) => {
    setDraft((prev) => ({
      ...prev,
      contact_info: { ...prev.contact_info, [field]: val },
    }));
  };

  const updateExpField = (
    idx: number,
    field: "role" | "company" | "dates" | "location",
    val: string
  ) => {
    setDraft((prev) => {
      const next = [...prev.work_experience];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, work_experience: next };
    });
  };

  const updateBullet = (expIdx: number, bIdx: number, val: string) => {
    setDraft((prev) => {
      const next = [...prev.work_experience];
      const bullets = [...next[expIdx].achievements];
      bullets[bIdx] = val;
      next[expIdx] = { ...next[expIdx], achievements: bullets };
      return { ...prev, work_experience: next };
    });
  };

  const addBullet = (expIdx: number) => {
    setDraft((prev) => {
      const next = [...prev.work_experience];
      next[expIdx] = {
        ...next[expIdx],
        achievements: [...next[expIdx].achievements, ""],
      };
      return { ...prev, work_experience: next };
    });
  };

  const removeBullet = (expIdx: number, bIdx: number) => {
    setDraft((prev) => {
      const next = [...prev.work_experience];
      next[expIdx] = {
        ...next[expIdx],
        achievements: next[expIdx].achievements.filter((_, i) => i !== bIdx),
      };
      return { ...prev, work_experience: next };
    });
  };

  const addExperience = () => {
    setDraft((prev) => ({
      ...prev,
      work_experience: [
        ...prev.work_experience,
        { role: "Role Title", company: "Company Name", dates: "2024 – Present", location: "", achievements: [""] },
      ],
    }));
  };

  const removeExperience = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      work_experience: prev.work_experience.filter((_, i) => i !== idx),
    }));
  };

  const updateSkillCategory = (idx: number, category: string, skillsText: string) => {
    setDraft((prev) => {
      const next = [...prev.technical_skills];
      next[idx] = {
        category,
        skills: skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      return { ...prev, technical_skills: next };
    });
  };

  const addSkillCategory = () => {
    setDraft((prev) => ({
      ...prev,
      technical_skills: [...prev.technical_skills, { category: "Tools", skills: [] }],
    }));
  };

  const removeSkillCategory = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      technical_skills: prev.technical_skills.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
        Edit any section below on your phone or desktop — clicking <strong>Save &amp; Update Preview</strong> re-renders your formatted 1-page resume and updates Saved Library.
      </div>

      {/* Contact Info */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">Contact Info</h3>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            value={draft.contact_info.full_name}
            onChange={(e) => updateContact("full_name", e.target.value)}
            placeholder="Full Name"
            className={inputCls}
          />
          <input
            type="email"
            value={draft.contact_info.email}
            onChange={(e) => updateContact("email", e.target.value)}
            placeholder="Email"
            className={inputCls}
          />
          <input
            type="text"
            value={draft.contact_info.phone}
            onChange={(e) => updateContact("phone", e.target.value)}
            placeholder="Phone"
            className={inputCls}
          />
          <input
            type="text"
            value={draft.contact_info.location}
            onChange={(e) => updateContact("location", e.target.value)}
            placeholder="Location (e.g. Kuala Lumpur, MY)"
            className={inputCls}
          />
          <input
            type="text"
            value={draft.contact_info.linkedin}
            onChange={(e) => updateContact("linkedin", e.target.value)}
            placeholder="LinkedIn URL"
            className={inputCls}
          />
          <input
            type="text"
            value={draft.contact_info.github}
            onChange={(e) => updateContact("github", e.target.value)}
            placeholder="GitHub / Portfolio URL"
            className={inputCls}
          />
        </div>
      </section>

      {/* Summary */}
      <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">Professional Summary</h3>
        <textarea
          rows={3}
          value={draft.summary}
          onChange={(e) => setDraft((prev) => ({ ...prev, summary: e.target.value }))}
          className={inputCls}
        />
      </section>

      {/* Work Experience */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">Work Experience</h3>
          <button
            type="button"
            onClick={addExperience}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add Role
          </button>
        </div>

        {draft.work_experience.map((exp, idx) => (
          <div key={idx} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500">Role #{idx + 1}</span>
              <button
                type="button"
                onClick={() => removeExperience(idx)}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={exp.role}
                onChange={(e) => updateExpField(idx, "role", e.target.value)}
                placeholder="Job Title"
                className={inputCls}
              />
              <input
                type="text"
                value={exp.company}
                onChange={(e) => updateExpField(idx, "company", e.target.value)}
                placeholder="Company"
                className={inputCls}
              />
              <input
                type="text"
                value={exp.dates}
                onChange={(e) => updateExpField(idx, "dates", e.target.value)}
                placeholder="Dates (e.g. Jan 2023 – Present)"
                className={inputCls}
              />
              <input
                type="text"
                value={exp.location}
                onChange={(e) => updateExpField(idx, "location", e.target.value)}
                placeholder="Location (optional)"
                className={inputCls}
              />
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Achievements</span>
                <button
                  type="button"
                  onClick={() => addBullet(idx)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <Plus className="h-3 w-3" /> Add Bullet
                </button>
              </div>
              {exp.achievements.map((b, bIdx) => (
                <div key={bIdx} className="flex items-start gap-2">
                  <textarea
                    rows={2}
                    value={b}
                    onChange={(e) => updateBullet(idx, bIdx, e.target.value)}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => removeBullet(idx, bIdx)}
                    aria-label="Remove bullet"
                    className="mt-1.5 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Technical Skills */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">Skills &amp; Competencies</h3>
          <button
            type="button"
            onClick={addSkillCategory}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add Category
          </button>
        </div>
        {draft.technical_skills.map((cat, idx) => (
          <div key={idx} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={cat.category}
              onChange={(e) => updateSkillCategory(idx, e.target.value, cat.skills.join(", "))}
              placeholder="Category"
              className={`${inputCls} sm:w-48`}
            />
            <input
              type="text"
              defaultValue={cat.skills.join(", ")}
              onBlur={(e) => updateSkillCategory(idx, cat.category, e.target.value)}
              placeholder="Comma-separated skills"
              className={inputCls}
            />
            <button
              type="button"
              onClick={() => removeSkillCategory(idx)}
              aria-label="Remove skill category"
              className="self-end rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 sm:self-center"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </section>

      {/* Sticky Action Bar */}
      <div className="sticky bottom-2 z-10 flex flex-wrap justify-end gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-md backdrop-blur-xs">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:flex-initial"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onSave(draft)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 sm:flex-initial"
        >
          <Check className="h-3.5 w-3.5" /> Save &amp; Update Preview
        </button>
      </div>
    </div>
  );
}

interface CoverLetterEditorProps {
  value: CoverLetterPayload;
  onSave: (updated: CoverLetterPayload) => void;
  onCancel: () => void;
}

export function CoverLetterEditor({ value, onSave, onCancel }: CoverLetterEditorProps) {
  const [draft, setDraft] = useState<CoverLetterPayload>(() =>
    JSON.parse(JSON.stringify(value)) as CoverLetterPayload
  );

  const inputCls =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm";

  const updateBodyPara = (idx: number, text: string) => {
    setDraft((prev) => {
      const next = [...prev.body_paragraphs];
      next[idx] = text;
      return { ...prev, body_paragraphs: next };
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
        Customize your cover letter directly on your phone — changes immediately update your formatted PDF/HTML and Copy Text output.
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Sender Name</label>
          <input
            type="text"
            value={draft.sender_name}
            onChange={(e) => setDraft((prev) => ({ ...prev, sender_name: e.target.value }))}
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Recipient / Hiring Manager</label>
          <input
            type="text"
            value={draft.recipient_name}
            onChange={(e) => setDraft((prev) => ({ ...prev, recipient_name: e.target.value }))}
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Target Role</label>
          <input
            type="text"
            value={draft.job_title}
            onChange={(e) => setDraft((prev) => ({ ...prev, job_title: e.target.value }))}
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Company</label>
          <input
            type="text"
            value={draft.company}
            onChange={(e) => setDraft((prev) => ({ ...prev, company: e.target.value }))}
            className={inputCls}
          />
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Opening Hook</label>
          <textarea
            rows={3}
            value={draft.opening_paragraph}
            onChange={(e) => setDraft((prev) => ({ ...prev, opening_paragraph: e.target.value }))}
            className={inputCls}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-600">Body Paragraphs</label>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({ ...prev, body_paragraphs: [...prev.body_paragraphs, ""] }))
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              <Plus className="h-3 w-3" /> Add Paragraph
            </button>
          </div>
          {draft.body_paragraphs.map((para, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <textarea
                rows={3}
                value={para}
                onChange={(e) => updateBodyPara(idx, e.target.value)}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    body_paragraphs: prev.body_paragraphs.filter((_, i) => i !== idx),
                  }))
                }
                aria-label="Remove paragraph"
                className="mt-1.5 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Closing / Call to Action</label>
          <textarea
            rows={2}
            value={draft.call_to_action}
            onChange={(e) => setDraft((prev) => ({ ...prev, call_to_action: e.target.value }))}
            className={inputCls}
          />
        </div>
      </div>

      <div className="sticky bottom-2 z-10 flex flex-wrap justify-end gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-md backdrop-blur-xs">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:flex-initial"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onSave(draft)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 sm:flex-initial"
        >
          <Check className="h-3.5 w-3.5" /> Save &amp; Update Preview
        </button>
      </div>
    </div>
  );
}
