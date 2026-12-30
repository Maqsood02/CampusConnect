// Vercel Serverless Function: Real Gmail / SMTP 6-Digit OTP Sender
import crypto from 'crypto';
import nodemailer from 'nodemailer';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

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

function getSigningSecret(smtpPass) {
  return readEnv('OTP_SECRET') || readEnv('JWT_SECRET') || smtpPass;
}

function signToken(payload, secret) {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function buildOtpEmailHtml(otp, purpose, email) {
  const isReset = purpose === 'PASSWORD_RESET';
  const heading = isReset ? 'Password Recovery Code' : 'Verify Your Email Address';
  const intro = isReset
    ? 'We received a request to reset the password for your CampusConnect account.'
    : 'Thank you for registering with CampusConnect! Use the verification code below to verify your email address.';
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1e293b;">
  <div style="padding:36px 16px;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 10px 28px rgba(15,23,42,0.08);">
      <div style="background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);padding:28px 32px;">
        <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(255,120,73,0.2);border:1px solid rgba(255,120,73,0.45);color:#fdba74;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px;">
          CampusConnect &bull; CPMS Verification
        </div>
        <h1 style="margin:0;color:#ffffff;font-size:21px;font-weight:800;">${heading}</h1>
      </div>
      <div style="padding:32px;font-size:14px;line-height:1.6;color:#334155;">
        <p style="margin:0 0 14px 0;">Hello,</p>
        <p style="margin:0 0 22px 0;">${intro}</p>
        <div style="text-align:center;margin:26px 0;padding:20px;background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:12px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:#64748b;font-weight:700;margin-bottom:8px;">
            Your 6-Digit Verification Code
          </div>
          <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;letter-spacing:8px;color:#ea580c;">
            ${otp}
          </div>
          <div style="font-size:12px;color:#64748b;margin-top:8px;">
            Valid for <strong>10 minutes</strong> &bull; Requested for ${email}
          </div>
        </div>
        <p style="margin:18px 0 0 0;font-size:12px;color:#64748b;">
          If you did not request this code, you can safely ignore this email. Never share your OTP with anyone.
        </p>
      </div>
      <div style="background:#f8fafc;padding:18px 32px;border-top:1px solid #e2e8f0;text-align:center;font-size:11px;color:#94a3b8;">
        CampusConnect &bull; Training &amp; Placement Cell &copy; ${year}
      </div>
    </div>
  </div>
</body>
</html>`;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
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

  const email = (body?.email || '').trim().toLowerCase();
  const purpose = (body?.purpose || 'REGISTRATION').trim().toUpperCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
  }

  const smtpHost = readEnv('SPRING_MAIL_HOST', 'SMTP_HOST', 'MAIL_HOST') || 'smtp.gmail.com';
  const smtpPort = Number(readEnv('SPRING_MAIL_PORT', 'SMTP_PORT', 'MAIL_PORT') || 587);
  const smtpUser = readEnv('SPRING_MAIL_USERNAME', 'SPRING_MAIL_USER', 'SMTP_USER', 'SMTP_USERNAME', 'MAIL_USERNAME', 'GMAIL_USER');
  // Google displays 16-char App Passwords in 4 groups with spaces — strip any spaces safely
  const smtpPass = readEnv('SPRING_MAIL_PASSWORD', 'SPRING_MAIL_PASS', 'SMTP_PASS', 'SMTP_PASSWORD', 'MAIL_PASSWORD', 'GMAIL_APP_PASSWORD', 'GMAIL_PASS').replace(/\s+/g, '');

  const missing = [];
  if (!smtpUser) missing.push('SPRING_MAIL_USERNAME');
  if (!smtpPass) missing.push('SPRING_MAIL_PASSWORD');

  if (missing.length > 0) {
    const detectedMailKeys = Object.keys(process.env)
      .filter((k) => /MAIL|SMTP|GMAIL/i.test(k))
      .sort();
    return res.status(503).json({
      success: false,
      configured: false,
      missingVars: missing,
      detectedMailKeys,
      vercelEnv: process.env.VERCEL_ENV || 'unknown',
      message: `Missing server environment variable(s): ${missing.join(', ')} on ${process.env.VERCEL_ENV || 'this'} deployment.${detectedMailKeys.length ? ` Detected mail keys: ${detectedMailKeys.join(', ')}.` : ' No MAIL/SMTP keys were exposed to this deployment — verify this live domain is linked to the same Vercel project where you saved the variables, then redeploy.'}`
    });
  }

  try {
    const otp = String(crypto.randomInt(100000, 1000000));
    const secret = getSigningSecret(smtpPass);
    const otpHash = crypto.createHmac('sha256', secret).update(`${email}:${purpose}:${otp}`).digest('hex');
    const exp = Date.now() + OTP_TTL_MS;
    const otpToken = signToken({ email, purpose, otpHash, exp }, secret);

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

    await transporter.sendMail({
      from: `"CampusConnect CPMS" <${smtpUser}>`,
      to: email,
      subject:
        purpose === 'PASSWORD_RESET'
          ? `${otp} — CampusConnect Password Reset Code`
          : `${otp} — CampusConnect Email Verification OTP`,
      text: `Your CampusConnect 6-digit verification code is ${otp}. It is valid for 10 minutes.`,
      html: buildOtpEmailHtml(otp, purpose, email)
    });

    return res.status(200).json({
      success: true,
      sent: true,
      otpToken,
      message: `Verification OTP sent to ${email}. Please check your inbox (and Spam/Junk folder).`
    });
  } catch (err) {
    console.error('[send-otp] Failed to send email:', err?.code || '', err?.message || err);
    const code = err?.code || 'SMTP_ERROR';
    const hint =
      code === 'EAUTH'
        ? 'Gmail rejected the username or App Password. Generate a fresh 16-character Google App Password (with 2-Step Verification ON) and update SPRING_MAIL_PASSWORD on Vercel.'
        : 'Could not deliver OTP email via SMTP. Check Vercel Function Logs and SMTP settings.';
    return res.status(502).json({
      success: false,
      sent: false,
      errorCode: code,
      message: `${hint} (${code})`
    });
  }
}
