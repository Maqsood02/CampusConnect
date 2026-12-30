// Vercel Serverless Health Check Endpoint
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const smtpUser = process.env.SPRING_MAIL_USERNAME || process.env.SMTP_USER;
  const smtpPass = process.env.SPRING_MAIL_PASSWORD || process.env.SMTP_PASS;
  const emailConfigured = Boolean(smtpUser && smtpPass);

  return res.status(200).json({
    status: 'UP',
    mode: 'serverless-otp',
    hasDatabase: false,
    emailConfigured
  });
}
