
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import '../src/models/index.js'
import { AssignedExercise } from '../src/models/AssignedExercise.js'
import { Attempt } from '../src/models/Attempt.js'
import { Child } from '../src/models/Child.js'
import { Exercise } from '../src/models/Exercise.js'
import { ReferenceAudio } from '../src/models/ReferenceAudio.js'
import { TherapistAssignment } from '../src/models/TherapistAssignment.js'
import { User } from '../src/models/User.js'
import { parseWav } from '../src/utils/wav.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import { paths } from '../src/config.js'

const linkArg = process.argv.find((a) => a.startsWith('--link-all-to='))
const linkEmail = linkArg ? linkArg.split('=')[1].toLowerCase() : null

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
console.log('MongoDB connected')

try {
  await Child.collection.dropIndex('parent_1')
  console.log('1) dropped the old unique index children.parent_1')
} catch {
  console.log('1) old children index: nothing to drop')
}

let refs = 0
for (const raw of await Exercise.collection.find({ references: { $exists: true, $ne: [] } }).toArray()) {
  for (const name of raw.references) {
    const sourceKey = `legacy/${name}`
    if (await ReferenceAudio.exists({ exercise: raw._id, sourceKey })) continue
    let meta = {}
    try {
      const buf = await fs.readFile(path.join(paths.references, path.basename(name)))
      const info = parseWav(buf)
      if (info.ok) meta = { sizeBytes: buf.length, durationSec: Math.round(info.durationSec * 100) / 100, sampleRate: info.sampleRate }
    } catch {
    }
    await ReferenceAudio.create({
      exercise: raw._id, lang: raw.lang, targetText: raw.say || raw.title, label: name,
      storage: { provider: 'local', key: name }, sourceKey, ...meta,
    })
    refs++
  }
  await Exercise.collection.updateOne({ _id: raw._id }, { $unset: { references: '' } })
}
await Exercise.updateMany({ isActive: { $exists: false } }, { $set: { isActive: true } })
await Exercise.collection.updateMany({ targetText: { $exists: false } }, [{ $set: { targetText: { $ifNull: ['$say', ''] } } }])
console.log(`2) reference recordings moved: ${refs}`)

let assigned = 0
for (const raw of await Child.collection.find({ sounds: { $exists: true } }).toArray()) {
  const exercises = await Exercise.find({ lang: raw.language, sound: { $in: raw.sounds || [] } })
  for (const ex of exercises) {
    const done = await AssignedExercise.updateOne(
      { child: raw._id, exercise: ex._id },
      { $setOnInsert: { child: raw._id, exercise: ex._id, status: 'active', createdAt: new Date(), updatedAt: new Date() } },
      { upsert: true }
    )
    if (done.upsertedCount) assigned++
  }
  await Child.collection.updateOne({ _id: raw._id }, { $unset: { sounds: '' } })
}
const badAge = await Child.collection.countDocuments({ $or: [{ age: { $lt: 3 } }, { age: { $gt: 10 } }] })
console.log(`3) assigned exercises created: ${assigned}`)
if (badAge) console.log(`   note: ${badAge} child(ren) have an age outside 3-10. Edit them from Settings.`)

let numbered = 0
const kids = await Attempt.collection.distinct('child', { attemptNumber: { $exists: false } })
for (const childId of kids) {
  const exIds = await Attempt.collection.distinct('exercise', { child: childId, attemptNumber: { $exists: false } })
  for (const exId of exIds) {
    const last = await Attempt.collection.find({ child: childId, exercise: exId, attemptNumber: { $exists: true } }).sort({ attemptNumber: -1 }).limit(1).toArray()
    let n = last[0]?.attemptNumber || 0
    for (const a of await Attempt.collection.find({ child: childId, exercise: exId, attemptNumber: { $exists: false } }).sort({ createdAt: 1 }).toArray()) {
      n++
      await Attempt.collection.updateOne({ _id: a._id }, { $set: { attemptNumber: n, status: a.status || 'completed', completedAt: a.createdAt } })
      numbered++
    }
  }
}
console.log(`4) old attempts numbered: ${numbered}`)

if (linkEmail) {
  const therapist = await User.findOne({ email: linkEmail, role: 'therapist' })
  if (!therapist) {
    console.log(`5) no therapist with the email ${linkEmail}`)
  } else {
    let linked = 0
    for (const child of await Child.find()) {
      if (await TherapistAssignment.exists({ child: child._id, status: 'accepted' })) continue
      await TherapistAssignment.create({ child: child._id, parent: child.parent, therapist: therapist._id, status: 'accepted', respondedAt: new Date() })
      linked++
    }
    console.log(`5) children linked to ${linkEmail}: ${linked}`)
  }
} else {
  console.log('5) skipped (no --link-all-to). Mothers can now send link requests from the app.')
}

await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()))
console.log('Indexes are up to date. Migration finished.')
await mongoose.disconnect()
