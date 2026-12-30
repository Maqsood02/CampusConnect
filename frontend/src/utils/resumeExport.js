// ATS-Friendly Resume Export Engine (Times New Roman, 100% Vector Text PDF + Print + Word + Plain Text)
import { jsPDF } from 'jspdf';

function sanitizeFileName(name) {
  const clean = (name || 'Candidate')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || 'Candidate';
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizePdfText(str = '') {
  return String(str)
    .replace(/\u20b9/g, 'INR ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u00a0/g, ' ')
    .replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->');
}

function getContactParts(resumeData) {
  return [
    resumeData.email?.trim(),
    resumeData.phone?.trim(),
    resumeData.location?.trim(),
    resumeData.linkedin?.trim(),
    resumeData.github?.trim(),
    resumeData.portfolio?.trim()
  ].filter(Boolean);
}

function getSkillRows(resumeData) {
  const rows = [];
  if (resumeData.skills?.languages?.trim()) rows.push({ label: 'Languages', value: resumeData.skills.languages.trim() });
  if (resumeData.skills?.frameworks?.trim()) rows.push({ label: 'Frameworks & Libraries', value: resumeData.skills.frameworks.trim() });
  if (resumeData.skills?.tools?.trim()) rows.push({ label: 'Tools, Cloud & Databases', value: resumeData.skills.tools.trim() });
  if (resumeData.skills?.core?.trim()) rows.push({ label: 'Core Competencies', value: resumeData.skills.core.trim() });
  return rows;
}

/**
 * Generates and downloads a 100% real text-selectable, ATS-parseable PDF in Times New Roman.
 * Zero canvas/rasterization — every word is selectable and cleanly read by Workday/Greenhouse/Lever/Taleo.
 */
export function downloadResumePdf(resumeData) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 595.28 pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 841.89 pt
  const marginX = 42; // ~0.58 in
  const marginTop = 40;
  const marginBottom = 40;
  const contentWidth = pageWidth - marginX * 2;
  const bulletIndent = 12;
  const textWidthAfterBullet = contentWidth - bulletIndent;

  let y = marginTop;

  const ensureSpace = (neededPt = 18) => {
    if (y + neededPt > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  const drawSectionHeader = (title) => {
    ensureSpace(34);
    y += 10;
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(0, 0, 0);
    doc.text(title.toUpperCase(), marginX, y);
    y += 3.5;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 12;
  };

  const drawWrappedText = (text, x, width, fontSize = 9.8, style = 'normal', lineHeight = 1.38) => {
    if (!text || !String(text).trim()) return;
    doc.setFont('times', style);
    doc.setFontSize(fontSize);
    doc.setTextColor(17, 17, 17);
    const lines = doc.splitTextToSize(sanitizePdfText(text).trim(), width);
    const step = fontSize * lineHeight;
    for (const line of lines) {
      ensureSpace(step + 2);
      doc.text(line, x, y);
      y += step;
    }
  };

  const drawBullet = (text) => {
    const clean = sanitizePdfText(text || '').trim();
    if (!clean) return;
    doc.setFont('times', 'normal');
    doc.setFontSize(9.6);
    doc.setTextColor(17, 17, 17);
    const lines = doc.splitTextToSize(clean, textWidthAfterBullet);
    const step = 9.6 * 1.36;
    lines.forEach((line, idx) => {
      ensureSpace(step + 2);
      if (idx === 0) {
        doc.text('\u2022', marginX + 2, y);
      }
      doc.text(line, marginX + bulletIndent, y);
      y += step;
    });
    y += 2;
  };

  const drawTitleRow = (leftText, rightText = '', leftStyle = 'bold', rightStyle = 'italic', fontSize = 10) => {
    ensureSpace(16);
    doc.setFontSize(fontSize);
    doc.setTextColor(0, 0, 0);

    let rightWidth = 0;
    const cleanRight = sanitizePdfText(rightText || '').trim();
    if (cleanRight) {
      doc.setFont('times', rightStyle);
      doc.setFontSize(9.2);
      rightWidth = Math.min(doc.getTextWidth(cleanRight) + 12, contentWidth * 0.44);
    }

    const leftMaxWidth = contentWidth - rightWidth;
    doc.setFont('times', leftStyle);
    doc.setFontSize(fontSize);
    const leftLines = doc.splitTextToSize(sanitizePdfText(leftText || '').trim(), leftMaxWidth);
    const step = fontSize * 1.3;

    doc.text(leftLines[0] || '', marginX, y);
    if (cleanRight) {
      doc.setFont('times', rightStyle);
      doc.setFontSize(9.2);
      doc.setTextColor(35, 35, 35);
      const rightTruncated = doc.splitTextToSize(cleanRight, contentWidth * 0.44)[0] || cleanRight;
      doc.text(rightTruncated, pageWidth - marginX, y, { align: 'right' });
    }
    y += step;

    for (let i = 1; i < leftLines.length; i++) {
      ensureSpace(step + 2);
      doc.setFont('times', leftStyle);
      doc.setFontSize(fontSize);
      doc.setTextColor(0, 0, 0);
      doc.text(leftLines[i], marginX, y);
      y += step;
    }
  };

  // --- HEADER ---
  const name = sanitizePdfText(resumeData.fullName || 'CANDIDATE NAME').trim().toUpperCase();
  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(0, 0, 0);
  doc.text(name, pageWidth / 2, y + 6, { align: 'center' });
  y += 22;

  const contacts = getContactParts(resumeData);
  if (contacts.length > 0) {
    const contactLine = sanitizePdfText(contacts.join('  |  '));
    doc.setFont('times', 'normal');
    doc.setFontSize(9.3);
    doc.setTextColor(30, 30, 30);
    const cLines = doc.splitTextToSize(contactLine, contentWidth);
    for (const line of cLines) {
      doc.text(line, pageWidth / 2, y, { align: 'center' });
      y += 12;
    }
  }
  y += 2;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1.0);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 4;

  // --- PROFESSIONAL SUMMARY ---
  if (resumeData.summary?.trim()) {
    drawSectionHeader('Professional Summary');
    drawWrappedText(resumeData.summary, marginX, contentWidth, 9.7, 'normal', 1.4);
    y += 2;
  }

  // --- EDUCATION ---
  const education = (resumeData.education || []).filter((e) => e.institution?.trim() || e.degree?.trim());
  if (education.length > 0) {
    drawSectionHeader('Education');
    education.forEach((edu, idx) => {
      drawTitleRow(edu.institution || '', edu.year || '', 'bold', 'normal', 10);
      const subParts = [edu.degree?.trim(), edu.score?.trim()].filter(Boolean);
      if (subParts.length > 0) {
        drawWrappedText(subParts.join('  |  '), marginX, contentWidth, 9.5, 'italic', 1.32);
      }
      if (idx < education.length - 1) y += 4.5;
    });
  }

  // --- TECHNICAL SKILLS ---
  const skillRows = getSkillRows(resumeData);
  if (skillRows.length > 0) {
    drawSectionHeader('Technical Skills');
    skillRows.forEach((row) => {
      ensureSpace(14);
      const labelText = `${row.label}: `;
      doc.setFont('times', 'bold');
      doc.setFontSize(9.6);
      const labelWidth = doc.getTextWidth(labelText);

      doc.setFont('times', 'normal');
      const valueLines = doc.splitTextToSize(sanitizePdfText(row.value), contentWidth - labelWidth);
      const step = 9.6 * 1.38;

      doc.setFont('times', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text(labelText, marginX, y);

      doc.setFont('times', 'normal');
      doc.setTextColor(17, 17, 17);
      doc.text(valueLines[0] || '', marginX + labelWidth, y);
      y += step;

      for (let i = 1; i < valueLines.length; i++) {
        ensureSpace(step + 2);
        doc.text(valueLines[i], marginX, y);
        y += step;
      }
    });
  }

  // --- EXPERIENCE ---
  const experience = (resumeData.experience || []).filter((e) => e.role?.trim() || e.company?.trim());
  if (experience.length > 0) {
    drawSectionHeader('Experience');
    experience.forEach((exp, idx) => {
      const left = [exp.role?.trim(), exp.company?.trim()].filter(Boolean).join(' — ');
      const right = [exp.location?.trim(), exp.duration?.trim()].filter(Boolean).join(' | ');
      drawTitleRow(left, right, 'bold', 'italic', 10);
      (exp.points || []).forEach((pt) => drawBullet(pt));
      if (idx < experience.length - 1) y += 4.5;
    });
  }

  // --- PROJECTS ---
  const projects = (resumeData.projects || []).filter((p) => p.title?.trim());
  if (projects.length > 0) {
    drawSectionHeader('Projects');
    projects.forEach((proj, idx) => {
      const rightParts = [proj.tech?.trim(), proj.date?.trim()].filter(Boolean).join(' | ');
      drawTitleRow(proj.title, rightParts, 'bold', 'italic', 10);
      (proj.points || []).forEach((pt) => drawBullet(pt));
      if (idx < projects.length - 1) y += 4.5;
    });
  }

  // --- CERTIFICATIONS & ACHIEVEMENTS ---
  const certs = (resumeData.certifications || []).filter((c) => c?.trim());
  if (certs.length > 0) {
    drawSectionHeader('Certifications & Achievements');
    certs.forEach((c) => drawBullet(c));
  }

  const fileName = `${sanitizeFileName(resumeData.fullName)}_ATS_Resume.pdf`;
  doc.save(fileName);
  return fileName;
}

/**
 * Generates clean HTML for Print / Save as PDF window strictly in Times New Roman.
 */
export function buildPrintableResumeHtml(resumeData) {
  const contacts = getContactParts(resumeData);
  const skillRows = getSkillRows(resumeData);
  const education = (resumeData.education || []).filter((e) => e.institution?.trim() || e.degree?.trim());
  const experience = (resumeData.experience || []).filter((e) => e.role?.trim() || e.company?.trim());
  const projects = (resumeData.projects || []).filter((p) => p.title?.trim());
  const certs = (resumeData.certifications || []).filter((c) => c?.trim());

  const sectionHtml = (title, body) =>
    `<section class="section"><h2>${escapeHtml(title)}</h2>${body}</section>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(resumeData.fullName || 'Candidate')} - ATS Resume</title>
  <style>
    @page { size: A4; margin: 0.5in 0.55in; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Times New Roman', Times, Georgia, serif;
      color: #000;
      background: #fff;
      font-size: 10pt;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
    }
    .page { max-width: 800px; margin: 0 auto; padding: 24px 32px; }
    @media print { .page { padding: 0; max-width: none; } }
    header { text-align: center; padding-bottom: 8pt; border-bottom: 1.2pt solid #000; margin-bottom: 6pt; }
    h1 { font-size: 18.5pt; font-weight: bold; letter-spacing: 0.04em; text-transform: uppercase; margin-bottom: 4pt; }
    .contact { font-size: 9.5pt; color: #111; }
    .section { margin-top: 11pt; }
    h2 {
      font-size: 10.5pt;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-bottom: 0.8pt solid #000;
      padding-bottom: 2pt;
      margin-bottom: 6pt;
    }
    p.summary { font-size: 9.8pt; text-align: justify; line-height: 1.42; }
    .entry { margin-bottom: 6pt; break-inside: avoid; }
    .entry:last-child { margin-bottom: 0; }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 12pt; }
    .entry-title { font-weight: bold; font-size: 10pt; color: #000; }
    .entry-right { font-size: 9.3pt; font-style: italic; color: #222; text-align: right; white-space: nowrap; }
    .entry-sub { font-size: 9.5pt; font-style: italic; color: #111; margin-top: 1pt; }
    .skills-row { font-size: 9.7pt; margin-bottom: 2.5pt; line-height: 1.4; }
    ul { margin: 3pt 0 0 16pt; padding: 0; }
    li { font-size: 9.6pt; margin-bottom: 2.2pt; line-height: 1.38; text-align: left; }
  </style>
</head>
<body>
  <div class="page">
    <header>
      <h1>${escapeHtml(resumeData.fullName || 'Candidate Name')}</h1>
      <div class="contact">${contacts.map(escapeHtml).join(' &nbsp;|&nbsp; ')}</div>
    </header>

    ${resumeData.summary?.trim() ? sectionHtml('Professional Summary', `<p class="summary">${escapeHtml(resumeData.summary.trim())}</p>`) : ''}

    ${education.length ? sectionHtml('Education', education.map((e) => `
      <div class="entry">
        <div class="row">
          <span class="entry-title">${escapeHtml(e.institution || '')}</span>
          <span class="entry-right" style="font-style:normal;">${escapeHtml(e.year || '')}</span>
        </div>
        <div class="entry-sub">${escapeHtml([e.degree, e.score].filter(Boolean).join(' | '))}</div>
      </div>
    `).join('')) : ''}

    ${skillRows.length ? sectionHtml('Technical Skills', skillRows.map((r) => `
      <div class="skills-row"><strong>${escapeHtml(r.label)}:</strong> ${escapeHtml(r.value)}</div>
    `).join('')) : ''}

    ${experience.length ? sectionHtml('Experience', experience.map((e) => `
      <div class="entry">
        <div class="row">
          <span class="entry-title">${escapeHtml([e.role, e.company].filter(Boolean).join(' — '))}</span>
          <span class="entry-right">${escapeHtml([e.location, e.duration].filter(Boolean).join(' | '))}</span>
        </div>
        ${(e.points || []).filter((p) => p?.trim()).length ? `<ul>${e.points.filter((p) => p?.trim()).map((p) => `<li>${escapeHtml(p.trim())}</li>`).join('')}</ul>` : ''}
      </div>
    `).join('')) : ''}

    ${projects.length ? sectionHtml('Projects', projects.map((p) => `
      <div class="entry">
        <div class="row">
          <span class="entry-title">${escapeHtml(p.title || '')}</span>
          <span class="entry-right">${escapeHtml([p.tech, p.date].filter(Boolean).join(' | '))}</span>
        </div>
        ${(p.points || []).filter((pt) => pt?.trim()).length ? `<ul>${p.points.filter((pt) => pt?.trim()).map((pt) => `<li>${escapeHtml(pt.trim())}</li>`).join('')}</ul>` : ''}
      </div>
    `).join('')) : ''}

    ${certs.length ? sectionHtml('Certifications & Achievements', `<ul>${certs.map((c) => `<li>${escapeHtml(c.trim())}</li>`).join('')}</ul>`) : ''}
  </div>
</body>
</html>`;
}

/**
 * Opens an isolated clean Times New Roman print dialog (never prints the dark dashboard UI).
 */
export function printResume(resumeData) {
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) {
    alert('Please allow pop-ups to open the print preview, or use "Download PDF" for direct download.');
    return;
  }
  const html = buildPrintableResumeHtml(resumeData);
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 350);
}

/**
 * Downloads an ATS-friendly Microsoft Word (.doc) file using Times New Roman.
 */
export function downloadResumeDoc(resumeData) {
  const html = buildPrintableResumeHtml(resumeData);
  const wordHtml = html.replace(
    '<html lang="en">',
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">'
  );
  const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const fileName = `${sanitizeFileName(resumeData.fullName)}_ATS_Resume.doc`;
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}

/**
 * Generates plain ATS-parsed text representation (useful for download or ATS verification).
 */
export function buildPlainTextResume(resumeData) {
  const lines = [];
  lines.push((resumeData.fullName || '').toUpperCase());
  const contacts = getContactParts(resumeData);
  if (contacts.length) lines.push(contacts.join(' | '));
  lines.push('');

  if (resumeData.summary?.trim()) {
    lines.push('PROFESSIONAL SUMMARY');
    lines.push('-'.repeat(60));
    lines.push(resumeData.summary.trim());
    lines.push('');
  }

  const education = (resumeData.education || []).filter((e) => e.institution?.trim() || e.degree?.trim());
  if (education.length) {
    lines.push('EDUCATION');
    lines.push('-'.repeat(60));
    education.forEach((e) => {
      lines.push(`${e.institution || ''}${e.year ? ` (${e.year})` : ''}`);
      lines.push([e.degree, e.score].filter(Boolean).join(' | '));
      lines.push('');
    });
  }

  const skillRows = getSkillRows(resumeData);
  if (skillRows.length) {
    lines.push('TECHNICAL SKILLS');
    lines.push('-'.repeat(60));
    skillRows.forEach((r) => lines.push(`${r.label}: ${r.value}`));
    lines.push('');
  }

  const experience = (resumeData.experience || []).filter((e) => e.role?.trim() || e.company?.trim());
  if (experience.length) {
    lines.push('EXPERIENCE');
    lines.push('-'.repeat(60));
    experience.forEach((e) => {
      lines.push(`${[e.role, e.company].filter(Boolean).join(' — ')}${e.duration ? ` (${e.duration})` : ''}`);
      (e.points || []).filter((p) => p?.trim()).forEach((p) => lines.push(`- ${p.trim()}`));
      lines.push('');
    });
  }

  const projects = (resumeData.projects || []).filter((p) => p.title?.trim());
  if (projects.length) {
    lines.push('PROJECTS');
    lines.push('-'.repeat(60));
    projects.forEach((p) => {
      lines.push(`${p.title || ''}${p.tech ? ` | ${p.tech}` : ''}${p.date ? ` (${p.date})` : ''}`);
      (p.points || []).filter((pt) => pt?.trim()).forEach((pt) => lines.push(`- ${pt.trim()}`));
      lines.push('');
    });
  }

  const certs = (resumeData.certifications || []).filter((c) => c?.trim());
  if (certs.length) {
    lines.push('CERTIFICATIONS & ACHIEVEMENTS');
    lines.push('-'.repeat(60));
    certs.forEach((c) => lines.push(`- ${c.trim()}`));
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function downloadResumeTxt(resumeData) {
  const txt = buildPlainTextResume(resumeData);
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const fileName = `${sanitizeFileName(resumeData.fullName)}_ATS_Resume.txt`;
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}
