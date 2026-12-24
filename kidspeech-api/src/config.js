import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

for (const key of ['MONGO_URI', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing ${key}. Copy .env.example to .env and fill it in.`)
    process.exit(1)
  }
}

const bool = (value, fallback) =>
  value === undefined || value === '' ? fallback : ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase())

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const paths = {
  root,
  uploads: path.join(root, 'uploads'),
  videos: path.join(root, 'uploads', 'videos'),
  references: path.join(root, 'uploads', 'references'), // private: never served
  attempts: path.join(root, 'uploads', 'attempts'), // private: only used if STORE_CHILD_AUDIO=true
  seedData: path.join(root, 'seed-data'),
}
for (const dir of [paths.videos, paths.references]) fs.mkdirSync(dir, { recursive: true })

const cloudinary = {
  url: process.env.CLOUDINARY_URL || '',
  cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  apiKey: process.env.CLOUDINARY_API_KEY || '',
  apiSecret: process.env.CLOUDINARY_API_SECRET || '',
}
const cloudinaryReady = !!(cloudinary.url || (cloudinary.cloudName && cloudinary.apiKey && cloudinary.apiSecret))

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  aiUrl: (process.env.AI_URL || 'http://localhost:8000').replace(/\/$/, ''),
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 90_000,
  allowTherapistSignup: process.env.ALLOW_THERAPIST_SIGNUP !== 'false',
  resetMinutes: Number(process.env.RESET_TOKEN_MINUTES) || 60,
  syncIndexes: bool(process.env.SYNC_INDEXES, process.env.NODE_ENV !== 'production'),
  youtubeVerify: bool(process.env.YOUTUBE_VERIFY, true),
  // privacy policy of the project: by default the child's voice is NOT kept, only the score
  storeChildAudio: bool(process.env.STORE_CHILD_AUDIO, false),
  cloudinary,
  // where reference recordings are kept: "local" (private folder) or "cloudinary" (private/authenticated assets)
  storageProvider: process.env.STORAGE_PROVIDER || (cloudinaryReady ? 'cloudinary' : 'local'),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'KidSpeech <no-reply@kidspeech.example>',
  },
}

if (config.storageProvider === 'cloudinary' && !cloudinaryReady) {
  console.error('STORAGE_PROVIDER=cloudinary but the Cloudinary keys are missing in .env')
  process.exit(1)
}
if (String(config.jwtSecret).length < 16) console.warn('Warning: JWT_SECRET is very short. Use a long random text.')
