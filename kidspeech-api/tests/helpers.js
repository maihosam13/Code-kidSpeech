// Shared tools for the automatic tests (npm test).
// IMPORTANT: it uses MONGO_URI_TEST and ERASES that database on every run.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

// 1) the test environment (must be set BEFORE the app is loaded)
process.env.NODE_ENV = 'test'
process.env.MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/kidspeech_test'
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123'
process.env.STORAGE_PROVIDER = 'local'
process.env.YOUTUBE_VERIFY = 'false'
process.env.AI_TIMEOUT_MS = '700'
process.env.CLIENT_URL = 'http://localhost:5173'
// The tests must never send a real email or touch real cloud storage, even if your .env has the keys
for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'CLOUDINARY_URL', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) {
  process.env[key] = ''
}

// 2) a fake AI service, so the tests need no Python and no model
//    mode: ok | down500 | bad_audio | slow
export const fakeAi = { mode: 'ok', score: 90, calls: 0 }
const aiServer = http.createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/evaluate') {
    res.writeHead(404)
    return res.end()
  }
  fakeAi.calls++
  req.resume()
  req.on('end', () => {
    const json = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    if (fakeAi.mode === 'down500') return json(500, { detail: 'boom' })
    if (fakeAi.mode === 'bad_audio') return json(400, { detail: 'The recording is too short or silent' })
    if (fakeAi.mode === 'slow') return void setTimeout(() => json(200, { score: fakeAi.score, distance: 0.3 }), 2000)
    json(200, { score: fakeAi.score, distance: 0.3, model: 'fake-wav2vec2' })
  })
})
await new Promise((resolve) => aiServer.listen(0, '127.0.0.1', resolve))
process.env.AI_URL = `http://127.0.0.1:${aiServer.address().port}`

const { default: mongoose } = await import('mongoose')
const { default: supertest } = await import('supertest')
const { app } = await import('../src/app.js')
const { paths } = await import('../src/config.js')
const models = await import('../src/models/index.js')

export { mongoose, models, paths }
export const request = supertest(app)
export const bearer = (token) => ({ Authorization: `Bearer ${token}` })
export const V1 = '/api/v1'

export async function connectAndReset() {
  if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI)
  await mongoose.connection.dropDatabase()
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes())) // recreate the unique indexes
  fakeAi.mode = 'ok'
  fakeAi.score = 90
  fakeAi.calls = 0
}

const createdFiles = []
export function cleanupFiles() {
  for (const f of createdFiles) fs.rmSync(f, { force: true })
}

export async function closeAll() {
  cleanupFiles()
  await mongoose.connection.dropDatabase().catch(() => {})
  await mongoose.disconnect()
  aiServer.close()
}

// a valid WAV in memory
export function makeWav({ seconds = 1, sampleRate = 16000 } = {}) {
  const dataBytes = Math.floor(seconds * sampleRate * 2)
  const buf = Buffer.alloc(44 + dataBytes)
  buf.write('RIFF', 0, 'ascii'); buf.writeUInt32LE(36 + dataBytes, 4); buf.write('WAVE', 8, 'ascii'); buf.write('fmt ', 12, 'ascii')
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36, 'ascii'); buf.writeUInt32LE(dataBytes, 40)
  return buf
}

let counter = 0
export async function registerUser(role = 'parent', extra = {}) {
  counter++
  const body = {
    name: `${role} ${counter}`,
    email: `${role}${counter}-${Date.now()}@test.com`,
    password: 'secret123',
    role,
    language: 'en',
    ...(role === 'parent' ? { childName: `Kid${counter}`, childAge: 5 } : {}),
    ...extra,
  }
  const res = await request.post(`${V1}/auth/register`).send(body)
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return { token: res.body.token, user: res.body.user, child: res.body.child, email: body.email, password: body.password }
}

export async function makeExercise(o = {}) {
  counter++
  return models.Exercise.create({
    key: `t-${counter}`, lang: 'en', sound: 'R', soundLabel: 'R', level: 1, order: counter, title: `Test ${counter}`,
    say: 'rrr', targetText: 'rrr', ...o,
  })
}

export async function addReference(exercise) {
  const name = `test-${Date.now()}-${Math.random().toString(16).slice(2)}.wav`
  const file = path.join(paths.references, name)
  fs.writeFileSync(file, makeWav({ seconds: 1 }))
  createdFiles.push(file)
  return models.ReferenceAudio.create({ exercise: exercise._id, lang: exercise.lang, targetText: 'rrr', storage: { provider: 'local', key: name } })
}

// mother + child + an accepted therapist link
export async function linkedFamily() {
  const mother = await registerUser('parent')
  const therapist = await registerUser('therapist')
  const reqRes = await request.post(`${V1}/children/${mother.child.id}/therapist-requests`).set(bearer(mother.token)).send({ therapistId: therapist.user.id })
  assert.equal(reqRes.status, 201, JSON.stringify(reqRes.body))
  const ok = await request.patch(`${V1}/therapist-requests/${reqRes.body.request.id}`).set(bearer(therapist.token)).send({ action: 'accept' })
  assert.equal(ok.status, 200, JSON.stringify(ok.body))
  return { mother, therapist, child: mother.child }
}

export function wavUpload(req, { exerciseId, childId, clientAttemptId, seconds = 1, filename = 'recording.wav' } = {}) {
  req.attach('audio', makeWav({ seconds }), { filename, contentType: 'audio/wav' }).field('exerciseId', exerciseId)
  if (childId) req.field('childId', childId)
  if (clientAttemptId) req.field('clientAttemptId', clientAttemptId)
  return req
}
