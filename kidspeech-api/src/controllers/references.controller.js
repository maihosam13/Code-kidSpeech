import { Exercise } from '../models/Exercise.js'
import { ReferenceAudio } from '../models/ReferenceAudio.js'
import { deleteAudio, readAudio, saveAudio } from '../services/storage.service.js'
import { HttpError, asyncHandler } from '../utils/http.js'
import { validateAudioBuffer } from '../utils/wav.js'

const dto = (r) => ({
  id: String(r._id),
  exerciseId: String(r.exercise),
  lang: r.lang,
  targetText: r.targetText,
  label: r.label,
  provider: r.storage.provider,
  durationSec: r.durationSec,
  sizeBytes: r.sizeBytes,
  sampleRate: r.sampleRate,
  isActive: r.isActive,
  createdAt: r.createdAt,
})

async function loadExercise(id) {
  const exercise = await Exercise.findById(id)
  if (!exercise) throw new HttpError(404, 'Exercise not found', 'not_found')
  return exercise
}

export const listReferences = asyncHandler(async (req, res) => {
  const exercise = await loadExercise(req.params.id)
  const list = await ReferenceAudio.find({ exercise: exercise._id }).sort({ createdAt: 1 }).lean()
  res.json({ references: list.map(dto) })
})

export const addReference = asyncHandler(async (req, res) => {
  const exercise = await loadExercise(req.params.id)
  if (!req.file) throw new HttpError(400, 'The audio file is missing', 'audio_missing')

  // the reference must be in the language of the exercise (Arabic sounds are not English sounds)
  const lang = req.body.lang || exercise.lang
  if (lang !== exercise.lang) {
    throw new HttpError(400, `This exercise is in "${exercise.lang}", the recording cannot be in "${lang}"`, 'lang_mismatch')
  }

  const check = validateAudioBuffer(req.file.buffer, 'reference')
  if (!check.ok) throw new HttpError(check.status, check.message, `audio_${check.code}`)

  const storage = await saveAudio({ buffer: req.file.buffer, folder: 'references' })
  const ref = await ReferenceAudio.create({
    exercise: exercise._id,
    lang,
    targetText: req.body.targetText || exercise.targetText || exercise.say || exercise.title,
    label: req.body.label || '',
    storage,
    sizeBytes: check.meta.sizeBytes,
    durationSec: check.meta.durationSec,
    sampleRate: check.meta.sampleRate,
    uploadedBy: req.user._id,
  })
  res.status(201).json({ reference: dto(ref) })
})

export const deleteReference = asyncHandler(async (req, res) => {
  const ref = await ReferenceAudio.findOne({ _id: req.params.refId, exercise: req.params.id })
  if (!ref) throw new HttpError(404, 'Reference recording not found', 'not_found')
  await deleteAudio(ref.storage, 'references')
  await ref.deleteOne()
  res.json({ message: 'Reference recording deleted' })
})

// Only therapists can listen to a reference (to check it). Children never get these files.
export const streamReference = asyncHandler(async (req, res) => {
  const ref = await ReferenceAudio.findOne({ _id: req.params.refId, exercise: req.params.id })
  if (!ref) throw new HttpError(404, 'Reference recording not found', 'not_found')
  const buffer = await readAudio(ref.storage, 'references')
  res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'private, no-store', 'Content-Length': buffer.length })
  res.send(buffer)
})
