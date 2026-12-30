// Vercel Serverless Health Check Endpoint (Safe boolean diagnostics — never exposes values)
function cleanEnv(val) {
  return String(val || '').trim().replace(/^["']|["']$/g, '').trim();
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const smtpHost = cleanEnv(process.env.SPRING_MAIL_HOST || process.env.SMTP_HOST);
  const smtpPort = cleanEnv(process.env.SPRING_MAIL_PORT || process.env.SMTP_PORT);
  const smtpUser = cleanEnv(process.env.SPRING_MAIL_USERNAME || process.env.SMTP_USER);
  const smtpPass = cleanEnv(process.env.SPRING_MAIL_PASSWORD || process.env.SMTP_PASS).replace(/\s+/g, '');
  const hasJwtSecret = Boolean(cleanEnv(process.env.JWT_SECRET));
  const hasOtpSecret = Boolean(cleanEnv(process.env.OTP_SECRET));
  const emailConfigured = Boolean(smtpUser && smtpPass);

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
      vercelEnv: process.env.VERCEL_ENV || 'unknown',
      nodeVersion: process.version
    }
  });
}
