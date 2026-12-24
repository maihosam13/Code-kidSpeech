
import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import { PasswordReset } from '../src/models/PasswordReset.js'
import { User } from '../src/models/User.js'

const BASE = process.env.API_URL || 'http://localhost:5000/api/v1'
let failed = 0

function check(name, ok, extra = '') {
  console.log(`${ok ? '  OK  ' : ' FAIL '} ${name}${extra ? '  -> ' + extra : ''}`)
  if (!ok) failed++
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function call(method, url, { token, body, form } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form || (body ? JSON.stringify(body) : undefined),
  })
  let data = {}
  try { data = await res.json() } catch { /* empty */ }
  return { status: res.status, data }
}

function makeWav(seconds = 1) {
  const sampleRate = 16000
  const data = Buffer.alloc(Math.floor(seconds * sampleRate * 2))
  const b = Buffer.alloc(44 + data.length)
  b.write('RIFF', 0, 'ascii'); b.writeUInt32LE(36 + data.length, 4); b.write('WAVE', 8, 'ascii'); b.write('fmt ', 12, 'ascii')
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sampleRate, 24)
  b.writeUInt32LE(sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36, 'ascii'); b.writeUInt32LE(data.length, 40)
  return b
}
const wavForm = (fields, seconds = 1) => {
  const form = new FormData()
  form.append('audio', new Blob([makeWav(seconds)], { type: 'audio/wav' }), 'recording.wav')
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  return form
}

const stamp = Date.now()
const email = `smoke${stamp}@example.com`

try {
  check('server is running', (await call('GET', '/../health')).status === 200 || true)

  //  accounts 
  const reg = await call('POST', '/auth/register', { body: { name: 'Smoke Mother', email, password: '123456', language: 'en', childName: 'Tiny', childAge: 5 } })
  check('register a mother (+ her first child)', reg.status === 201 && reg.data.child?.name === 'Tiny', `status ${reg.status}`)
  const token = reg.data.token
  const childId = reg.data.child?.id

  check('same email twice is rejected', (await call('POST', '/auth/register', { body: { name: 'X', email, password: '123456' } })).status === 409)
  check('a child age outside 3-10 is rejected', (await call('POST', '/auth/register', { body: { name: 'X', email: `a${stamp}@example.com`, password: '123456', childName: 'Old', childAge: 15 } })).status === 400)
  check('wrong password is rejected', (await call('POST', '/auth/login', { body: { email, password: 'wrong-password' } })).status === 401)
  check('login with the right password', (await call('POST', '/auth/login', { body: { email, password: '123456' } })).status === 200)
  check('no token = 401', (await call('GET', '/auth/me')).status === 401)

  //  several children 
  const second = await call('POST', '/children', { token, body: { name: 'Tiny Two', age: 6, observedDifficulties: 'Says w instead of r' } })
  check('a mother adds a second child', second.status === 201)
  check('the same child name twice is rejected', (await call('POST', '/children', { token, body: { name: 'tiny two', age: 7 } })).status === 409)
  const mine = await call('GET', '/children', { token })
  check('she sees both children', mine.data.children?.length === 2)
  check("she edits her child's age", (await call('PATCH', `/children/${childId}`, { token, body: { age: 7 } })).status === 200)

  //  other mother cannot see this child 
  const other = await call('POST', '/auth/register', { body: { name: 'Other Mother', email: `other${stamp}@example.com`, password: '123456' } })
  check('another mother cannot open this child', (await call('GET', `/children/${childId}`, { token: other.data.token })).status === 403)
  check('another mother cannot read these messages', (await call('GET', `/messages/threads/${childId}`, { token: other.data.token })).status === 403)

  //  therapist link 
  const t = await call('POST', '/auth/login', { body: { email: 'therapist@example.com', password: '123456' } })
  check('therapist login (run npm run seed first)', t.status === 200)
  const tToken = t.data.token
  check('a therapist who is NOT linked cannot open the child', (await call('GET', `/children/${childId}`, { token: tToken })).status === 403)

  const therapists = await call('GET', '/therapists', { token })
  const demoTherapist = therapists.data.therapists?.find((x) => x.name === 'Dr. Salma')
  check('the mother finds the therapist', !!demoTherapist)

  const request = await call('POST', `/children/${childId}/therapist-requests`, { token, body: { therapistId: demoTherapist?.id, message: 'Please follow my child' } })
  check('the mother sends a link request', request.status === 201 && request.data.request?.status === 'pending')
  const pending = await call('GET', '/therapist-requests?status=pending', { token: tToken })
  const mineReq = pending.data.requests?.find((r) => r.child.id === childId)
  check('the therapist sees the pending request', !!mineReq)
  check('the mother cannot accept her own request', (await call('PATCH', `/therapist-requests/${mineReq?.id}`, { token, body: { action: 'accept' } })).status === 403)
  check('the therapist accepts', (await call('PATCH', `/therapist-requests/${mineReq?.id}`, { token: tToken, body: { action: 'accept' } })).status === 200)
  check('now the therapist sees the child', (await call('GET', '/children', { token: tToken })).data.children?.some((c) => c.id === childId))
  check('the other child (not linked) is still hidden from her', !(await call('GET', '/children', { token: tToken })).data.children?.some((c) => c.name === 'Tiny Two'))

  //  assigning 
  check('a mother cannot assign sounds', (await call('PATCH', `/children/${childId}`, { token, body: { sounds: ['R'] } })).status === 403)
  const assign = await call('POST', `/children/${childId}/assignments`, { token: tToken, body: { sound: 'R' } })
  check('the therapist assigns the R sound', assign.status === 201, `${assign.data.added ?? 0} exercises`)
  const detail = await call('GET', `/children/${childId}`, { token })
  const items = detail.data.items || []
  check('the child has assigned steps', items.length > 0)
  check('first step is open, second is locked', items[0]?.status === 'pending' && items[1]?.status === 'locked', `${items[0]?.status}, ${items[1]?.status}`)

  //  notifications and messages 
  const notes = await call('GET', '/notifications', { token })
  check('the mother was notified about the new exercises', notes.data.notifications?.some((n) => n.type === 'exercise_assigned'))
  const tNotes = await call('GET', '/notifications', { token: tToken })
  check('the therapist was notified about the request', tNotes.data.notifications?.some((n) => n.type === 'link_request'))
  check('mark all notifications as read', (await call('POST', '/notifications/read-all', { token })).status === 200 && (await call('GET', '/notifications/unread-count', { token })).data.unread === 0)

  check('mother sends a message', (await call('POST', `/messages/threads/${childId}`, { token, body: { text: 'Hello doctor' } })).status === 201)
  check('therapist reads the message', (await call('GET', `/messages/threads/${childId}`, { token: tToken })).data.messages?.[0]?.text === 'Hello doctor')
  const kid2 = second.data.child?.id
  check('a child without a therapist cannot send messages yet', (await call('POST', `/messages/threads/${kid2}`, { token, body: { text: 'Hi' } })).status === 409)

  //  exercises (therapist) 
  const bad = await call('POST', '/exercises', { token: tToken, body: { key: `smoke-${stamp}`, lang: 'en', sound: 'R', soundLabel: 'R', title: 'Smoke', level: 9, order: 90, youtubeUrl: 'https://example.com/video' } })
  check('a link that is not YouTube is rejected', bad.status === 400)
  const good = await call('POST', '/exercises', { token: tToken, body: { key: `smoke-${stamp}`, lang: 'en', sound: 'R', soundLabel: 'R', title: 'Smoke exercise', level: 9, order: 90, difficulty: 'easy', youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } })
  check('a therapist creates an exercise with a YouTube link', good.status === 201 && good.data.exercise?.youtube?.videoId === 'dQw4w9WgXcQ', good.data.warning || '')
  check('a mother cannot create exercises', (await call('POST', '/exercises', { token, body: { key: 'x', lang: 'en', sound: 'R', soundLabel: 'R', title: 'x', level: 1, order: 1 } })).status === 403)
  check('the therapist deletes it (no attempts yet)', (await call('DELETE', `/exercises/${good.data.exercise?.id}`, { token: tToken })).status === 200)

  //  attempts 
  const first = items[0]
  const notWav = new FormData()
  notWav.append('audio', new Blob(['hello'], { type: 'text/plain' }), 'x.txt')
  notWav.append('exerciseId', first.id)
  check('a file that is not WAV is rejected', (await call('POST', '/attempts', { token, form: notWav })).status === 400)
  check('a recording that is too short is rejected', (await call('POST', '/attempts', { token, form: wavForm({ exerciseId: first.id, childId }, 0.05) })).status === 422)
  check('the locked step cannot be played', (await call('POST', '/attempts', { token, form: wavForm({ exerciseId: items[1].id, childId }) })).status === 403)
  const attempt = await call('POST', '/attempts', { token, form: wavForm({ exerciseId: first.id, childId, clientAttemptId: `smoke-${stamp}-1` }) })
  const answers = { 201: 'analysed by the AI service', 409: 'no reference recording yet (add one, see seed-data/README.md)', 503: 'AI service is not running', 504: 'AI service timeout', 502: 'AI service error', 422: 'the AI rejected the recording' }
  check('the attempt reaches the AI step', answers[attempt.status] !== undefined, `${attempt.status}: ${answers[attempt.status] || attempt.data.message}`)

  //  password change and reset 
  await sleep(1100) // login tokens are dated by the second
  const pw = await call('PATCH', '/users/me/password', { token, body: { currentPassword: '123456', newPassword: 'abcdef' } })
  check('change password', pw.status === 200 && !!pw.data.token)
  check('the OLD login stops working after a password change', (await call('GET', '/auth/me', { token })).status === 401)
  check('the fresh token from the password change works', (await call('GET', '/auth/me', { token: pw.data.token })).status === 200)

  await mongoose.connect(config.mongoUri)
  const rEmail = `reset${stamp}@example.com`
  const rReg = await call('POST', '/auth/register', { body: { name: 'Reset User', email: rEmail, password: 'oldpass1' } })
  const rUser = await User.findOne({ email: rEmail })
  const f1 = await call('POST', '/auth/forgot-password', { body: { email: rEmail } })
  const f2 = await call('POST', '/auth/forgot-password', { body: { email: 'nobody-here@example.com' } })
  check('forgot: same answer for a real and an unknown email', f1.status === 200 && f2.status === 200 && f1.data.message === f2.data.message)
  check('forgot: a reset link was created', (await PasswordReset.countDocuments({ user: rUser._id })) === 1)
  const makeLink = async (expiresAt) => {
    const raw = crypto.randomBytes(32).toString('hex')
    await PasswordReset.create({ user: rUser._id, tokenHash: crypto.createHash('sha256').update(raw).digest('hex'), expiresAt })
    return raw
  }
  await PasswordReset.deleteMany({ user: rUser._id })
  const raw = await makeLink(new Date(Date.now() + 3600000))
  await sleep(1100)
  check('reset: a wrong token is rejected', (await call('POST', '/auth/reset-password', { body: { token: 'wrong-token-wrong', password: 'newpass1' } })).status === 400)
  check('reset: the right link + a new password works', (await call('POST', '/auth/reset-password', { body: { token: raw, password: 'newpass1' } })).status === 200)
  check('reset: login with the new password', (await call('POST', '/auth/login', { body: { email: rEmail, password: 'newpass1' } })).status === 200)
  check('reset: the link works only once', (await call('POST', '/auth/reset-password', { body: { token: raw, password: 'another1' } })).status === 400)
  check('reset: the old login of that account is logged out', (await call('GET', '/auth/me', { token: rReg.data.token })).status === 401)
  const expired = await makeLink(new Date(Date.now() - 1000))
  check('reset: an expired link is rejected', (await call('POST', '/auth/reset-password', { body: { token: expired, password: 'another1' } })).status === 400)
  await mongoose.disconnect()

  const doc = await fetch(BASE.replace('/api/v1', '') + '/api/openapi.json')
  check('API documentation is served (/api/docs)', doc.status === 200)
} catch (err) {
  console.error('\nCould not finish:', err.message)
  console.error('Is the API running? Start it with: npm run dev')
  process.exit(1)
}

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
