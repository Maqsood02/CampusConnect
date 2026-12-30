// Vercel Serverless Health Check Endpoint (Safe boolean diagnostics — never exposes values)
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

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const smtpHost = readEnv('SPRING_MAIL_HOST', 'SMTP_HOST', 'MAIL_HOST');
  const smtpPort = readEnv('SPRING_MAIL_PORT', 'SMTP_PORT', 'MAIL_PORT');
  const smtpUser = readEnv('SPRING_MAIL_USERNAME', 'SPRING_MAIL_USER', 'SMTP_USER', 'SMTP_USERNAME', 'MAIL_USERNAME', 'GMAIL_USER');
  const smtpPass = readEnv('SPRING_MAIL_PASSWORD', 'SPRING_MAIL_PASS', 'SMTP_PASS', 'SMTP_PASSWORD', 'MAIL_PASSWORD', 'GMAIL_APP_PASSWORD', 'GMAIL_PASS').replace(/\s+/g, '');
  const hasJwtSecret = Boolean(readEnv('JWT_SECRET'));
  const hasOtpSecret = Boolean(readEnv('OTP_SECRET'));
  const emailConfigured = Boolean(smtpUser && smtpPass);

  // Only list matching key NAMES (never values) to help diagnose typos or mismatched env var names
  const detectedMailKeys = Object.keys(process.env)
    .filter((k) => /MAIL|SMTP|GMAIL/i.test(k))
    .sort();

  return res.status(200).json({
    status: 'UP',
    mode: 'serverless-otp',
    hasDatabase: false,
    emailConfigured,
    diagnostics: {
      hasMailHost: Boolean(smtpHost),
      hasMailPort: Boolean(smtpPort),
      hasMailUser: Boolean(smtpUser),
      hasMailPass: Boolean(smtpPass),
      hasJwtSecret,
      hasOtpSecret,
      detectedMailKeys,
      totalEnvKeys: Object.keys(process.env).length,
      vercelEnv: process.env.VERCEL_ENV || 'unknown',
      nodeVersion: process.version
    }
  });
}
