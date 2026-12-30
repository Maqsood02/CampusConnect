// Vercel Serverless Function: Stateless HMAC-Verified 6-Digit OTP Checker
import crypto from 'crypto';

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

function getSigningSecret() {
  const smtpPass = readEnv('SPRING_MAIL_PASSWORD', 'SPRING_MAIL_PASS', 'SMTP_PASS', 'SMTP_PASSWORD', 'MAIL_PASSWORD', 'GMAIL_APP_PASSWORD', 'GMAIL_PASS').replace(/\s+/g, '');
  return readEnv('OTP_SECRET') || readEnv('JWT_SECRET') || smtpPass;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;

  const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export default function handler(req, res) {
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
  const otp = String(body?.otp || '').trim();
  const purpose = (body?.purpose || 'REGISTRATION').trim().toUpperCase();
  const otpToken = body?.otpToken || '';

  if (!email || !otp) {
    return res.status(400).json({ success: false, verified: false, message: 'Email and 6-digit OTP code are required.' });
  }

  const secret = getSigningSecret();
  if (!secret) {
    return res.status(503).json({ success: false, verified: false, message: 'OTP verification secret is not configured.' });
  }

  const payload = verifyToken(otpToken, secret);
  if (!payload) {
    return res.status(400).json({ success: false, verified: false, message: 'Invalid or missing OTP session. Please request a new code.' });
  }

  if (Date.now() > Number(payload.exp)) {
    return res.status(400).json({ success: false, verified: false, message: 'This OTP code has expired. Please click Resend Code.' });
  }

  if (payload.email !== email || payload.purpose !== purpose) {
    return res.status(400).json({ success: false, verified: false, message: 'OTP does not match this email address.' });
  }

  const submittedHash = crypto.createHmac('sha256', secret).update(`${email}:${purpose}:${otp}`).digest('hex');
  const subBuf = Buffer.from(submittedHash, 'hex');
  const storedBuf = Buffer.from(payload.otpHash || '', 'hex');

  if (subBuf.length !== storedBuf.length || !crypto.timingSafeEqual(subBuf, storedBuf)) {
    return res.status(400).json({ success: false, verified: false, message: 'Incorrect 6-digit OTP code. Please try again.' });
  }

  return res.status(200).json({
    success: true,
    verified: true,
    message: 'Email verified successfully.'
  });
}
