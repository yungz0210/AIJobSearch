import type { CoverLetterPayload, TailoredResumePayload } from "./schemas";

function esc(val?: string | null): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(url?: string | null): string {
  const trimmed = String(url ?? "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return esc(trimmed);
  return esc(`https://${trimmed}`);
}

export function renderResumeHtml(payload: TailoredResumePayload): string {
  const c = payload.contact_info;
  const contactItems: string[] = [];
  if (c.email) contactItems.push(`<span class="contact-item">✉ ${esc(c.email)}</span>`);
  if (c.phone) contactItems.push(`<span class="contact-item">☎ ${esc(c.phone)}</span>`);
  if (c.location) contactItems.push(`<span class="contact-item">📍 ${esc(c.location)}</span>`);
  if (c.linkedin) contactItems.push(`<span class="contact-item"><a href="${safeHref(c.linkedin)}" target="_blank" rel="noopener">LinkedIn</a></span>`);
  if (c.github) contactItems.push(`<span class="contact-item"><a href="${safeHref(c.github)}" target="_blank" rel="noopener">GitHub</a></span>`);
  if (c.website) contactItems.push(`<span class="contact-item"><a href="${safeHref(c.website)}" target="_blank" rel="noopener">Portfolio</a></span>`);

  const experienceHtml = (payload.work_experience || [])
    .map(
      (job) => `
      <div class="experience-item">
        <div class="experience-header">
          <div>
            <span class="role-title">${esc(job.role)}</span> |
            <span class="company-name">${esc(job.company)}</span>
            ${job.location ? `<span class="experience-location">(${esc(job.location)})</span>` : ""}
          </div>
          <div class="experience-dates">${esc(job.dates)}</div>
        </div>
        <ul class="achievements-list">
          ${(job.achievements || []).map((b) => `<li>${esc(b)}</li>`).join("")}
        </ul>
      </div>`
    )
    .join("");

  const skillsHtml = (payload.technical_skills || [])
    .map(
      (item) => `
      <div class="skill-row">
        <div class="skill-category">${esc(item.category)}:</div>
        <div class="skill-list">${(item.skills || []).map(esc).join(", ")}</div>
      </div>`
    )
    .join("");

  const educationHtml = (payload.education || [])
    .map(
      (edu) => `
      <div class="two-col-row">
        <div>
          <span class="edu-degree">${esc(edu.degree)}</span> –
          <span class="edu-school">${esc(edu.institution)}</span>
        </div>
        <div class="edu-dates">${esc(edu.graduation_year)}</div>
      </div>
      ${edu.details ? `<div class="edu-details">${esc(edu.details)}</div>` : ""}`
    )
    .join("");

  const projectsHtml = (payload.certifications_or_projects || [])
    .map(
      (item) => `
      <div class="project-item">
        <span class="project-name">${esc(item.name)}</span>
        ${item.url ? `<a href="${safeHref(item.url)}" target="_blank" rel="noopener" style="font-size:8pt;color:#0284c7;text-decoration:none;"> [Link]</a>` : ""}:
        <span class="project-desc">${esc(item.description)}</span>
      </div>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(c.full_name)} - Resume</title>
  <style>
    @page { size: letter; margin: 12mm 14mm; }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 9.5pt; line-height: 1.35; color: #1e293b; background: #ffffff; padding: 18px;
    }
    .resume-container { width: 100%; max-width: 800px; margin: 0 auto; }
    header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
    .candidate-name { font-size: 18pt; font-weight: 700; color: #0f172a; letter-spacing: -0.5px; margin-bottom: 4px; text-transform: uppercase; }
    .contact-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; font-size: 8.5pt; color: #475569; }
    .contact-item a { color: #0284c7; text-decoration: none; }
    .contact-separator { color: #cbd5e1; }
    section { margin-bottom: 10px; }
    .section-title { font-size: 10.5pt; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; margin-bottom: 6px; }
    .summary-text { font-size: 9pt; color: #334155; text-align: justify; line-height: 1.35; }
    .experience-item { margin-bottom: 8px; }
    .experience-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2px; }
    .role-title { font-weight: 700; font-size: 9.5pt; color: #0f172a; }
    .company-name { font-weight: 600; color: #2563eb; }
    .experience-dates { font-size: 8.5pt; font-weight: 600; color: #64748b; text-align: right; white-space: nowrap; }
    .experience-location { font-size: 8pt; color: #94a3b8; font-style: italic; margin-left: 4px; }
    .achievements-list { list-style-type: disc; margin-left: 16px; margin-top: 3px; }
    .achievements-list li { font-size: 8.8pt; color: #334155; margin-bottom: 2.5px; line-height: 1.3; }
    .skills-grid { display: table; width: 100%; }
    .skill-row { display: table-row; }
    .skill-category { display: table-cell; font-weight: 700; color: #1e293b; width: 24%; padding-bottom: 3px; font-size: 8.8pt; }
    .skill-list { display: table-cell; color: #334155; padding-bottom: 3px; font-size: 8.8pt; }
    .two-col-row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2px; }
    .edu-degree { font-weight: 700; font-size: 9pt; color: #0f172a; }
    .edu-school { font-weight: 500; color: #475569; }
    .edu-dates { font-size: 8.5pt; color: #64748b; font-weight: 600; }
    .edu-details { font-size: 8.3pt; color: #64748b; margin-top: 1px; margin-bottom: 4px; }
    .project-item { margin-bottom: 4px; }
    .project-name { font-weight: 700; font-size: 9pt; color: #0f172a; }
    .project-desc { font-size: 8.5pt; color: #334155; }
    @media (max-width: 600px) {
      body { padding: 12px; font-size: 9.5pt; }
      .candidate-name { font-size: 15pt; }
      .experience-header, .two-col-row { flex-direction: column; align-items: flex-start; gap: 2px; }
      .experience-dates { text-align: left; }
      .skills-grid, .skill-row, .skill-category, .skill-list { display: block; width: 100%; }
      .skill-category { padding-bottom: 1px; margin-top: 4px; }
    }
    @media print { body { padding: 0; font-size: 9pt; } .resume-container { max-width: 100%; } }
  </style>
</head>
<body>
  <div class="resume-container">
    <header>
      <h1 class="candidate-name">${esc(c.full_name)}</h1>
      <div class="contact-row">${contactItems.join('<span class="contact-separator">•</span>')}</div>
    </header>
    ${payload.summary ? `<section><h2 class="section-title">Professional Summary</h2><p class="summary-text">${esc(payload.summary)}</p></section>` : ""}
    ${experienceHtml ? `<section><h2 class="section-title">Professional Experience</h2>${experienceHtml}</section>` : ""}
    ${skillsHtml ? `<section><h2 class="section-title">Skills &amp; Competencies</h2><div class="skills-grid">${skillsHtml}</div></section>` : ""}
    ${educationHtml ? `<section><h2 class="section-title">Education</h2>${educationHtml}</section>` : ""}
    ${projectsHtml ? `<section><h2 class="section-title">Projects &amp; Certifications</h2>${projectsHtml}</section>` : ""}
  </div>
</body>
</html>`;
}

export function renderCoverLetterHtml(payload: CoverLetterPayload): string {
  const dateStr = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cover Letter - ${esc(payload.sender_name)}</title>
  <style>
    @page { size: letter; margin: 18mm 20mm; }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 10pt; line-height: 1.5; color: #1e293b; background: #ffffff; padding: 24px;
    }
    .letter-container { width: 100%; max-width: 750px; margin: 0 auto; }
    header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 24px; }
    .sender-name { font-size: 20pt; font-weight: 700; color: #0f172a; letter-spacing: -0.5px; margin-bottom: 4px; text-transform: uppercase; }
    .target-role-badge { font-size: 10pt; font-weight: 600; color: #2563eb; text-transform: uppercase; letter-spacing: 0.5px; }
    .meta-section { margin-bottom: 20px; font-size: 9.5pt; color: #475569; line-height: 1.4; }
    .current-date { margin-bottom: 14px; font-weight: 500; color: #0f172a; }
    .recipient-name { font-weight: 700; color: #0f172a; }
    .company-name { font-weight: 600; color: #334155; }
    .salutation { font-weight: 700; font-size: 10pt; color: #0f172a; margin-bottom: 14px; }
    .letter-body { color: #334155; }
    .letter-body p { margin-bottom: 14px; text-align: justify; }
    .signoff { margin-top: 24px; }
    .closing-phrase { color: #334155; margin-bottom: 28px; }
    .sender-signature { font-weight: 700; font-size: 11pt; color: #0f172a; }
    @media (max-width: 600px) {
      body { padding: 14px; font-size: 9.8pt; }
      .sender-name { font-size: 16pt; }
      .letter-body p { text-align: left; }
    }
    @media print { body { padding: 0; font-size: 10pt; } .letter-container { max-width: 100%; } }
  </style>
</head>
<body>
  <div class="letter-container">
    <header>
      <h1 class="sender-name">${esc(payload.sender_name)}</h1>
      <div class="target-role-badge">Application for ${esc(payload.job_title)} | ${esc(payload.company)}</div>
    </header>
    <div class="meta-section">
      <div class="current-date">${esc(dateStr)}</div>
      <div>
        <div class="recipient-name">Attn: ${esc(payload.recipient_name)}</div>
        <div class="company-name">${esc(payload.company)}</div>
      </div>
    </div>
    <div class="salutation">Dear ${esc(payload.recipient_name)},</div>
    <div class="letter-body">
      <p>${esc(payload.opening_paragraph)}</p>
      ${(payload.body_paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("")}
      <p>${esc(payload.call_to_action)}</p>
    </div>
    <div class="signoff">
      <div class="closing-phrase">Sincerely,</div>
      <div class="sender-signature">${esc(payload.sender_name)}</div>
    </div>
  </div>
</body>
</html>`;
}

export function renderResumeMarkdown(payload: TailoredResumePayload): string {
  const c = payload.contact_info;
  const contacts = [
    c.email && `Email: ${c.email}`,
    c.phone && `Phone: ${c.phone}`,
    c.location && `Location: ${c.location}`,
    c.linkedin && `[LinkedIn](${c.linkedin})`,
    c.github && `[GitHub](${c.github})`,
    c.website && `[Portfolio](${c.website})`,
  ].filter(Boolean);

  const lines: string[] = [`# ${c.full_name}`, contacts.join(" | "), "\n---\n"];

  if (payload.summary) {
    lines.push("## Professional Summary", payload.summary, "");
  }

  if (payload.work_experience?.length) {
    lines.push("## Professional Experience");
    for (const exp of payload.work_experience) {
      const loc = exp.location ? ` (${exp.location})` : "";
      lines.push(`### ${exp.role} | **${exp.company}**${loc}`, `*${exp.dates}*`, "");
      for (const b of exp.achievements || []) lines.push(`- ${b}`);
      lines.push("");
    }
  }

  if (payload.technical_skills?.length) {
    lines.push("## Technical Skills");
    for (const s of payload.technical_skills) {
      lines.push(`- **${s.category}:** ${s.skills.join(", ")}`);
    }
    lines.push("");
  }

  if (payload.education?.length) {
    lines.push("## Education");
    for (const e of payload.education) {
      lines.push(`- **${e.degree}** — ${e.institution} (${e.graduation_year})${e.details ? ` | ${e.details}` : ""}`);
    }
    lines.push("");
  }

  if (payload.certifications_or_projects?.length) {
    lines.push("## Projects & Certifications");
    for (const p of payload.certifications_or_projects) {
      lines.push(`- **${p.name}**${p.url ? ` ([Link](${p.url}))` : ""}: ${p.description}`);
    }
  }

  return lines.join("\n");
}

export function renderCoverLetterMarkdown(payload: CoverLetterPayload): string {
  const dateStr = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return [
    `# ${payload.sender_name}`,
    `**Application for ${payload.job_title} | ${payload.company}**`,
    "",
    dateStr,
    `Attn: ${payload.recipient_name}`,
    payload.company,
    "",
    `Dear ${payload.recipient_name},`,
    "",
    payload.opening_paragraph,
    "",
    ...(payload.body_paragraphs || []).flatMap((p) => [p, ""]),
    payload.call_to_action,
    "",
    "Sincerely,",
    `**${payload.sender_name}**`,
  ].join("\n");
}
