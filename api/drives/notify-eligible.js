// Vercel Serverless Function: Real Gmail SMTP Drive & Branch Eligibility Notification Dispatcher
import nodemailer from 'nodemailer';

const MAX_RECIPIENTS_PER_CALL = 50;

function cleanEnv(val) {
  return String(val || '').trim().replace(/^["']|["']$/g, '').trim();
}

function readEnv(...names) {
  for (const name of names) {
    if (process.env[name]) return cleanEnv(process.env[name]);
  }
  const upperSet = new Set(names.map((n) => n.toUpperCase()));
  for (const [k, v] of Object.entries(process.env)) {
    const normalized = k.replace(/^\uFEFF/, '').trim().toUpperCase();
    if (upperSet.has(normalized) && v) return cleanEnv(v);
  }
  return '';
}

function normalizeBranchCode(rawBranch = '') {
  const s = String(rawBranch || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';

  if (/^(all|any|all branches|open to all)$/.test(s)) return 'ALL';
  if (/^(cse|cs|cs e|b tech cse|be cse|comp sci|computer science|computer science and engineering|computer engineering)$/.test(s) || /\bcomputer science\b|\bcomp(uter)? sci\b|\bcse\b/.test(s)) {
    return 'CSE';
  }
  if (/^(it|ise|info tech|information technology|information science|information science and engineering)$/.test(s) || /\binformation technology\b|\binformation science\b/.test(s)) {
    return 'IT';
  }
  if (/^(ece|electronics|electronics and communication|electronics and communication engineering|electronics and telecommunication|entc)$/.test(s) || /\belectronics and comm\b|\bece\b/.test(s)) {
    return 'ECE';
  }
  if (/^(eee|ee|electrical|electrical and electronics|electrical and electronics engineering|electrical engineering)$/.test(s) || /\belectrical\b|\beee\b/.test(s)) {
    return 'EEE';
  }
  if (/^(me|mech|mechanical|mechanical engineering)$/.test(s) || /\bmechanical\b/.test(s)) {
    return 'ME';
  }
  if (/^(ce|civil|civil engineering)$/.test(s) || /\bcivil\b/.test(s)) {
    return 'CE';
  }
  if (/^(aiml|ai ml|ai and ml|artificial intelligence|artificial intelligence and machine learning|machine learning)$/.test(s)) {
    return 'AIML';
  }
  if (/^(ds|data science|aids|ai and ds|artificial intelligence and data science)$/.test(s)) {
    return 'DS';
  }
  return s.toUpperCase();
}

function isBranchMatch(student, drive) {
  const allowed = Array.isArray(drive?.criteria?.allowedBranches) ? drive.criteria.allowedBranches : [];
  if (allowed.length === 0) return true;
  const studentBranchRaw = student?.branch || student?.department || '';
  const studentCode = normalizeBranchCode(studentBranchRaw);
  const studentLower = String(studentBranchRaw).trim().toLowerCase();
  if (!studentCode && !studentLower) return false;
  return allowed.some((b) => {
    const code = normalizeBranchCode(b);
    return code === 'ALL' || (studentCode && code === studentCode) || String(b || '').trim().toLowerCase() === studentLower;
  });
}

function evaluateEligibility(student, drive) {
  const crit = drive?.criteria || {};
  const reasons = [];
  const studentCgpa = Number(student?.cgpa ?? 0);
  const minCgpa = Number(crit.minCgpa ?? 0);
  const studentBacklogs = Number(student?.activeBacklogs ?? 0);
  const maxBacklogs = crit.maxBacklogs != null ? Number(crit.maxBacklogs) : null;
  const studentGradYear = student?.graduationYear != null ? Number(student.graduationYear) : null;
  const reqGradYear = crit.graduationYear != null ? Number(crit.graduationYear) : null;
  const studentBranchRaw = student?.branch || student?.department || '';

  if (minCgpa > 0 && studentCgpa < minCgpa) {
    reasons.push(`Minimum CGPA required is ${minCgpa.toFixed(2)} (Your CGPA: ${studentCgpa.toFixed(2)})`);
  }
  if (!isBranchMatch(student, drive)) {
    reasons.push(`Allowed Branches: ${(crit.allowedBranches || []).join(', ')} (Your branch: ${studentBranchRaw || 'Not set'})`);
  }
  if (maxBacklogs !== null && !Number.isNaN(maxBacklogs) && studentBacklogs > maxBacklogs) {
    reasons.push(`Maximum allowed active backlogs is ${maxBacklogs} (You have: ${studentBacklogs})`);
  }
  if (reqGradYear && studentGradYear && studentGradYear !== reqGradYear) {
    reasons.push(`Eligible graduation batch: ${reqGradYear} (Your batch: ${studentGradYear})`);
  }

  return { eligible: reasons.length === 0, reasons };
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isRealDeliverableEmail(email) {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  const lower = email.toLowerCase();
  // Skip synthetic mock/demo placeholder domains so Gmail doesn't bounce them
  if (lower.endsWith('@cpms.edu') || lower.endsWith('@university.edu') || lower.endsWith('@example.com')) {
    return false;
  }
  return true;
}

function buildDriveEmailHtml({ student, drive, frontendUrl, eligible, reasons }) {
  const crit = drive?.criteria || {};
  const branchesText = Array.isArray(crit.allowedBranches) && crit.allowedBranches.length
    ? crit.allowedBranches.join(', ')
    : 'All Branches';
  const studentBranch = normalizeBranchCode(student.branch || student.department || '') || student.branch || '—';
  const driveUrl = `${frontendUrl.replace(/\/+$/, '')}/#drives`;
  const year = new Date().getFullYear();

  const headerBg = eligible
    ? 'linear-gradient(135deg,#0f172a 0%,#064e3b 100%)'
    : 'linear-gradient(135deg,#0f172a 0%,#451a03 100%)';
  const badgeBg = eligible ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)';
  const badgeBorder = eligible ? 'rgba(52,211,153,0.45)' : 'rgba(251,191,36,0.45)';
  const badgeColor = eligible ? '#6ee7b7' : '#fcd34d';
  const badgeLabel = eligible
    ? 'New Drive &bull; Eligible to Apply'
    : 'New Branch Drive &bull; Not Eligible';

  const statusBlock = eligible
    ? `<div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:13px 16px;font-size:12.5px;color:#065f46;margin:16px 0;">
        <strong>&#10003; Eligibility Status: ELIGIBLE TO APPLY</strong><br/>
        Your profile (${escapeHtml(student.rollNumber || '—')} &bull; Branch: <strong>${escapeHtml(studentBranch)}</strong> &bull; CGPA: <strong>${escapeHtml(Number(student.cgpa ?? 0).toFixed(2))}</strong>) meets all requirements for this drive.
      </div>`
    : `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:13px 16px;font-size:12.5px;color:#92400e;margin:16px 0;">
        <strong>&#9888; Eligibility Status: NOT ELIGIBLE (FYI for ${escapeHtml(studentBranch)} Branch)</strong><br/>
        Your branch matches this drive, so we are notifying you. However, the following criteria are currently unmet:
        <ul style="margin:6px 0 0 18px;padding:0;">
          ${reasons.map((r) => `<li style="margin:2px 0;">${escapeHtml(r)}</li>`).join('')}
        </ul>
      </div>`;

  const ctaLabel = eligible ? 'View Drive &amp; Apply Now &rarr;' : 'View Drive Details &rarr;';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1e293b;">
  <div style="padding:36px 16px;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 10px 28px rgba(15,23,42,0.08);">
      <div style="background:${headerBg};padding:28px 32px;">
        <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:${badgeBg};border:1px solid ${badgeBorder};color:${badgeColor};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px;">
          ${badgeLabel}
        </div>
        <h1 style="margin:0;color:#ffffff;font-size:21px;font-weight:800;">${escapeHtml(drive.companyName || 'New Drive')} Placement Drive</h1>
        <p style="margin:6px 0 0 0;color:#cbd5e1;font-size:13px;">${escapeHtml(drive.jobTitle || 'Campus Recruitment Drive')}</p>
      </div>
      <div style="padding:30px 32px;font-size:14px;line-height:1.6;color:#334155;">
        <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(student.fullName || 'Scholar')}</strong>,</p>
        <p style="margin:0 0 18px 0;">
          A campus placement drive for <strong>${escapeHtml(branchesText)}</strong> has been posted by the Placement Cell. Here are the drive details along with your automated eligibility check result:
        </p>

        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:18px 20px;margin:18px 0;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <tr><td style="padding:6px 0;color:#64748b;width:42%;">Company</td><td style="padding:6px 0;font-weight:700;color:#0f172a;">${escapeHtml(drive.companyName || '—')}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;border-top:1px dashed #e2e8f0;">Role / Title</td><td style="padding:6px 0;font-weight:600;color:#0f172a;border-top:1px dashed #e2e8f0;">${escapeHtml(drive.jobTitle || '—')}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;border-top:1px dashed #e2e8f0;">Package (CTC)</td><td style="padding:6px 0;font-weight:800;color:#059669;border-top:1px dashed #e2e8f0;">&#8377; ${escapeHtml(drive.packageLpa ?? '—')} LPA (${escapeHtml(drive.tier || 'Campus Drive')})</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;border-top:1px dashed #e2e8f0;">Location</td><td style="padding:6px 0;color:#0f172a;border-top:1px dashed #e2e8f0;">${escapeHtml(drive.location || 'TBD')}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;border-top:1px dashed #e2e8f0;">Drive Date</td><td style="padding:6px 0;color:#0f172a;border-top:1px dashed #e2e8f0;">${escapeHtml(drive.driveDate || 'TBD')}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;border-top:1px dashed #e2e8f0;">Application Deadline</td><td style="padding:6px 0;font-weight:700;color:#ea580c;border-top:1px dashed #e2e8f0;">${escapeHtml(drive.deadline || 'See Portal')}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;border-top:1px dashed #e2e8f0;">Allowed Branches</td><td style="padding:6px 0;font-weight:600;color:#0284c7;border-top:1px dashed #e2e8f0;">${escapeHtml(branchesText)}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;border-top:1px dashed #e2e8f0;">Eligibility Criteria</td><td style="padding:6px 0;color:#0f172a;border-top:1px dashed #e2e8f0;">Min CGPA ${escapeHtml(crit.minCgpa ?? 0)} &bull; Max Backlogs: ${escapeHtml(crit.maxBacklogs ?? 0)} &bull; Batch: ${escapeHtml(crit.graduationYear ?? 'Any')}</td></tr>
          </table>
        </div>

        ${statusBlock}

        <div style="text-align:center;margin:26px 0 8px 0;">
          <a href="${escapeHtml(driveUrl)}" style="display:inline-block;background:linear-gradient(135deg,#ff7849 0%,#ea580c 100%);color:#ffffff;text-decoration:none;padding:13px 28px;border-radius:10px;font-weight:700;font-size:14px;">
            ${ctaLabel}
          </a>
        </div>
      </div>
      <div style="background:#f8fafc;padding:18px 32px;border-top:1px solid #e2e8f0;text-align:center;font-size:11px;color:#94a3b8;">
        CampusConnect &bull; Training &amp; Placement Cell &copy; ${year}<br/>
        Automated Branch &amp; Eligibility Notification &bull; Do not reply to this email.
      </div>
    </div>
  </div>
</body>
</html>`;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed. Use POST.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const drive = body?.drive;
  const students = Array.isArray(body?.students) ? body.students.slice(0, MAX_RECIPIENTS_PER_CALL) : [];
  // When true, notify ALL students in the drive's respective branches with their Eligible / Not Eligible status
  const includeIneligibleInBranch = Boolean(body?.includeIneligibleInBranch);

  if (!drive || !drive.companyName || !drive.jobTitle) {
    return res.status(400).json({ success: false, message: 'Valid drive details are required.' });
  }

  const smtpHost = readEnv('SPRING_MAIL_HOST', 'SMTP_HOST', 'MAIL_HOST') || 'smtp.gmail.com';
  const smtpPort = Number(readEnv('SPRING_MAIL_PORT', 'SMTP_PORT', 'MAIL_PORT') || 587);
  const smtpUser = readEnv('SPRING_MAIL_USERNAME', 'SPRING_MAIL_USER', 'SMTP_USER', 'SMTP_USERNAME', 'MAIL_USERNAME', 'GMAIL_USER');
  const smtpPass = readEnv('SPRING_MAIL_PASSWORD', 'SPRING_MAIL_PASS', 'SMTP_PASS', 'SMTP_PASSWORD', 'MAIL_PASSWORD', 'GMAIL_APP_PASSWORD', 'GMAIL_PASS').replace(/\s+/g, '');
  const frontendUrl = readEnv('FRONTEND_URL') || 'https://campus-connect-plum-ten.vercel.app';

  if (!smtpUser || !smtpPass) {
    return res.status(503).json({
      success: false,
      configured: false,
      message: 'SMTP email credentials are not configured on Vercel.'
    });
  }

  const targets = [];
  const seenEmails = new Set();
  let skippedCount = 0;

  for (const s of students) {
    const email = String(s?.email || '').trim().toLowerCase();
    if (!email || seenEmails.has(email)) continue;

    // Always filter strictly to the drive's respective/allowed branches
    if (!isBranchMatch(s, drive)) continue;

    const evalRes = evaluateEligibility(s, drive);
    if (!includeIneligibleInBranch && !evalRes.eligible) continue;

    seenEmails.add(email);
    if (!isRealDeliverableEmail(email)) {
      skippedCount++;
      continue;
    }
    targets.push({ student: { ...s, email }, eligible: evalRes.eligible, reasons: evalRes.reasons });
  }

  if (targets.length === 0) {
    return res.status(200).json({
      success: true,
      notifiedCount: 0,
      eligibleCount: 0,
      ineligibleCount: 0,
      skippedCount,
      failedCount: 0,
      notifiedEmails: [],
      message: skippedCount > 0
        ? `No real email addresses in matching branches to notify (${skippedCount} demo account(s) skipped).`
        : 'No matching students found for this drive notification.'
    });
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    requireTLS: smtpPort === 587,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 15000,
    auth: {
      user: smtpUser,
      pass: smtpPass
    }
  });

  const results = await Promise.allSettled(
    targets.map(async ({ student, eligible, reasons }) => {
      const subject = eligible
        ? `[ELIGIBLE] ${drive.companyName} Drive — ${drive.jobTitle} (${drive.packageLpa ?? ''} LPA)`
        : `[Drive Alert] ${drive.companyName} — ${drive.jobTitle} (Branch Update: Not Eligible)`;

      const textStatus = eligible
        ? 'Status: ELIGIBLE TO APPLY.'
        : `Status: NOT ELIGIBLE. Reasons: ${reasons.join('; ')}`;

      await transporter.sendMail({
        from: `"CampusConnect Placement Cell" <${smtpUser}>`,
        to: student.email,
        subject,
        text: `Hello ${student.fullName || 'Scholar'}, a new drive for ${drive.companyName} - ${drive.jobTitle} (INR ${drive.packageLpa ?? ''} LPA) has been posted. ${textStatus} Deadline: ${drive.deadline || 'See Portal'}. Details: ${frontendUrl}/#drives`,
        html: buildDriveEmailHtml({ student, drive, frontendUrl, eligible, reasons })
      });
      return { email: student.email, eligible };
    })
  );

  const notifiedEmails = [];
  let eligibleCount = 0;
  let ineligibleCount = 0;
  let failedCount = 0;

  for (const r of results) {
    if (r.status === 'fulfilled') {
      notifiedEmails.push(r.value.email);
      if (r.value.eligible) eligibleCount++;
      else ineligibleCount++;
    } else {
      failedCount++;
      console.error('[notify-eligible] Failed recipient:', r.reason?.code || '', r.reason?.message || r.reason);
    }
  }

  return res.status(200).json({
    success: true,
    notifiedCount: notifiedEmails.length,
    eligibleCount,
    ineligibleCount,
    skippedCount,
    failedCount,
    notifiedEmails,
    message:
      notifiedEmails.length > 0
        ? `Sent ${notifiedEmails.length} email(s) for ${drive.companyName} (${eligibleCount} eligible, ${ineligibleCount} ineligible in branch).`
        : 'Could not deliver drive notification emails via SMTP.'
  });
}
