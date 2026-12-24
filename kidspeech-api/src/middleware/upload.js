import crypto from 'node:crypto'
import path from 'node:path'
import multer from 'multer'
import { paths } from '../config.js'
import { LIMITS } from '../constants.js'
import { HttpError } from '../utils/http.js'

const uniqueName = (original) =>
  `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(original).toLowerCase()}`

const isWav = (file) => path.extname(file.originalname).toLowerCase() === '.wav'
const wavOnly = (req, file, cb) =>
  isWav(file) ? cb(null, true) : cb(new HttpError(400, 'The file must be a WAV recording', 'audio_not_wav'))

// A video the clinic owns (YouTube videos are NOT uploaded, they are embedded)
export const uploadExerciseVideo = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, paths.videos),
    filename: (req, file, cb) => cb(null, uniqueName(file.originalname)),
  }),
  limits: { fileSize: 200 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    ['.mp4', '.webm', '.mov'].includes(path.extname(file.originalname).toLowerCase())
      ? cb(null, true)
      : cb(new HttpError(400, 'The video must be mp4, webm or mov', 'video_type')),
}).single('video')

// The therapist's reference recording: kept in memory, checked, then saved in PRIVATE storage
export const uploadReferenceAudio = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LIMITS.referenceMaxBytes, files: 1 },
  fileFilter: wavOnly,
}).single('audio')

// The child's recording: kept in memory, sent to the AI service, never saved on disk
export const uploadAttemptAudio = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LIMITS.attemptMaxBytes, files: 1 },
  fileFilter: wavOnly,
}).single('audio')
