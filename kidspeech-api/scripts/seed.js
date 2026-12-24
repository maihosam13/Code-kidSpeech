import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { config, paths } from '../src/config.js'
import '../src/models/index.js'
import { Child } from '../src/models/Child.js'
import { Exercise } from '../src/models/Exercise.js'
import { ReferenceAudio } from '../src/models/ReferenceAudio.js'
import { TherapistAssignment } from '../src/models/TherapistAssignment.js'
import { User } from '../src/models/User.js'
import { assignSounds } from '../src/services/assignment.service.js'
import { saveAudio } from '../src/services/storage.service.js'
import { parseYouTubeId, canonicalUrl, embedUrl } from '../src/utils/youtube.js'
import { validateAudioBuffer } from '../src/utils/wav.js'

const withDemo = process.argv.includes('--demo')
const PASSWORD = '123456'

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
console.log('MongoDB connected')

for (const lang of ['en', 'ar']) {
  const dir = path.join(paths.seedData, lang)
  const file = path.join(dir, 'exercises.json')
  if (!fs.existsSync(file)) {
    console.warn(`  skipped ${lang}: no exercises.json`)
    continue
  }

  const list = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const item of list) {
    const { video, youtube, references = [], ...fields } = item

    const existing = await Exercise.findOne({ key: item.key, lang })
    const update = { ...fields, lang, targetText: fields.targetText || fields.say || '' }

    if (video) {
      const src = path.join(dir, video)
      if (fs.existsSync(src)) {
        const name = `${lang}-${video}`
        fs.copyFileSync(src, path.join(paths.videos, name))
        update.video = `/uploads/videos/${name}`
      } else {
        console.warn(`  [${lang}/${item.key}] video not found: ${video}`)
      }
    }
    if (youtube) {
      const id = parseYouTubeId(youtube)
      if (id) update.youtube = { url: canonicalUrl(id), videoId: id, embedUrl: embedUrl(id), embedVerified: false }
      else console.warn(`  [${lang}/${item.key}] not a valid YouTube link: ${youtube}`)
    }

    const exercise = await Exercise.findOneAndUpdate({ key: item.key, lang }, update, {
      upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true,
    })
    if (existing?.createdBy) exercise.createdBy = existing.createdBy

    for (const ref of references) {
      const src = path.join(dir, ref)
      const sourceKey = `${lang}/${ref}`
      if (!fs.existsSync(src)) {
        console.warn(`  [${lang}/${item.key}] reference not found: ${ref}`)
        continue
      }
      if (await ReferenceAudio.exists({ exercise: exercise._id, sourceKey })) continue // already imported

      const buffer = fs.readFileSync(src)
      const check = validateAudioBuffer(buffer, 'reference')
      if (!check.ok) {
        console.warn(`  [${lang}/${item.key}] ${ref}: ${check.message}`)
        continue
      }
      const storage = await saveAudio({ buffer, folder: 'references' })
      await ReferenceAudio.create({
        exercise: exercise._id,
        lang,
        targetText: exercise.targetText || exercise.say,
        label: ref,
        storage,
        sourceKey,
        sizeBytes: check.meta.sizeBytes,
        durationSec: check.meta.durationSec,
        sampleRate: check.meta.sampleRate,
      })
    }
  }
  console.log(`  ${lang}: ${list.length} exercises`)
}

const passwordHash = await bcrypt.hash(PASSWORD, 10)
const therapist = await User.findOneAndUpdate(
  { email: 'therapist@example.com' },
  { name: 'Dr. Salma', role: 'therapist', language: 'en', passwordHash, profile: { specialty: 'Speech and language therapy' } },
  { upsert: true, new: true, setDefaultsOnInsert: true }
)
console.log('  demo therapist: therapist@example.com')

if (withDemo) {
  const demo = [
    { name: 'Mai Hassan', email: 'mai@example.com', child: 'Omar', age: 5, sounds: ['R'], language: 'en' },
    { name: 'Sara Ali', email: 'lila@example.com', child: 'Lila', age: 6, sounds: ['S'], language: 'en' },
    { name: 'Hana Samy', email: 'youssef@example.com', child: 'Youssef', age: 4, sounds: ['R'], language: 'ar' },
  ]
  for (const d of demo) {
    const user = await User.findOneAndUpdate(
      { email: d.email },
      { name: d.name, role: 'parent', language: d.language, passwordHash },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
    const child = await Child.findOneAndUpdate(
      { parent: user._id, name: d.child },
      { age: d.age, language: d.language },
      { upsert: true, new: true, setDefaultsOnInsert: true, collation: { locale: 'en', strength: 2 } }
    )
    await TherapistAssignment.findOneAndUpdate(
      { child: child._id, status: 'accepted' },
      { child: child._id, parent: user._id, therapist: therapist._id, status: 'accepted', respondedAt: new Date() },
      { upsert: true }
    )
    await assignSounds({ child, sounds: d.sounds, assignedBy: therapist._id })
    console.log(`  demo mother: ${d.email} (child: ${d.child}, sounds: ${d.sounds.join(', ')})`)
  }
}

console.log(`Done. Password of every demo account: ${PASSWORD}`)
await mongoose.disconnect()
