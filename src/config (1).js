import 'dotenv/config'

const isProduction = process.env.NODE_ENV === 'production'

function required(name) {
  const value = process.env[name]
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable ${name}. See server/.env.example.`)
  }
  return value.trim()
}

export const config = {
  isProduction,
  port: Number(process.env.PORT) || 4000,
  mongoUri: required('MONGODB_URI'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  /** Staff (teacher) accounts must use an address on this domain. */
  collegeEmailDomain: (process.env.COLLEGE_EMAIL_DOMAIN || 'gndec.ac.in').trim().toLowerCase().replace(/^@/, ''),
  /** Outgoing email (verification and password-reset codes). Any SMTP provider works. */
  mail: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: Number(process.env.SMTP_PORT) || 587,
    user: (process.env.SMTP_USER || '').trim(),
    pass: process.env.SMTP_PASS || '',
    from: (process.env.MAIL_FROM || process.env.SMTP_USER || '').trim(),
    /** Brevo web API key. Sends over HTTPS, so it works on hosts that block SMTP ports (Render's free plan). */
    brevoApiKey: (process.env.BREVO_API_KEY || '').trim(),
  },
  seedOfficerPassword: process.env.SEED_OFFICER_PASSWORD || '',
  seedDemo: process.env.SEED_DEMO === 'true',
}

if (isProduction && config.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.')
}

export const storageConfigured = Boolean(
  config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret,
)

export const mailConfigured = Boolean(
  (config.mail.brevoApiKey && config.mail.from) ||
    (config.mail.host && config.mail.user && config.mail.pass && config.mail.from),
)
