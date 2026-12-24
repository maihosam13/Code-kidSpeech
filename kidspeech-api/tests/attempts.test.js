import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { V1, addReference, bearer, connectAndReset, fakeAi, linkedFamily, makeExercise, models, registerUser, request, wavUpload } from './helpers.js'

// mother + child + accepted therapist + two exercises (R, order 1 and 2) with reference recordings, both assigned
async function setup(extra = {}) {
  const fam = await linkedFamily()
  const e1 = await makeExercise({ order: 1 })
  const e2 = await makeExercise({ order: 2 })
  await addReference(e1)
  await addReference(e2)
  const assign = await request.post(`${V1}/children/${fam.child.id}/assignments`).set(bearer(fam.therapist.token)).send({ exerciseIds: [e1.id, e2.id], ...extra })
  assert.equal(assign.status, 201, JSON.stringify(assign.body))
  fam.e1 = e1
  fam.e2 = e2
  fam.send = (exercise, opts = {}) =>
    wavUpload(request.post(`${V1}/attempts`).set(bearer(fam.mother.token)), { exerciseId: String(exercise._id), childId: fam.child.id, ...opts })
  fam.items = async () => (await request.get(`${V1}/children/${fam.child.id}`).set(bearer(fam.mother.token))).body.items
  return fam
}

describe('Attempts: the whole training cycle', () => {
  before(connectAndReset)

  it('rejects files that are missing, not WAV, too short or too long, before the AI is called', async () => {
    const f = await setup()
    fakeAi.calls = 0
    const none = await request.post(`${V1}/attempts`).set(bearer(f.mother.token)).field('exerciseId', String(f.e1._id)).field('childId', f.child.id)
    assert.equal(none.status, 400)
    const text = await request.post(`${V1}/attempts`).set(bearer(f.mother.token)).field('exerciseId', String(f.e1._id)).attach('audio', Buffer.from('hi'), { filename: 'x.txt', contentType: 'text/plain' })
    assert.equal(text.status, 400)
    const fake = await request.post(`${V1}/attempts`).set(bearer(f.mother.token)).field('exerciseId', String(f.e1._id)).field('childId', f.child.id).attach('audio', Buffer.from('this is not a wav, just some long text pretending to be one'), { filename: 'x.wav', contentType: 'audio/wav' })
    assert.equal(fake.status, 400)
    assert.equal((await f.send(f.e1, { seconds: 0.05 })).status, 422)
    assert.equal((await f.send(f.e1, { seconds: 20 })).status, 422)
    assert.equal(fakeAi.calls, 0)
  })

  it('checks the child and the exercise: not your child, locked step, not assigned', async () => {
    const f = await setup()
    const stranger = await registerUser('parent')
    const theirs = await wavUpload(request.post(`${V1}/attempts`).set(bearer(stranger.token)), { exerciseId: String(f.e1._id), childId: f.child.id })
    assert.equal(theirs.status, 403)
    const locked = await f.send(f.e2)
    assert.equal(locked.status, 403)
    assert.equal(locked.body.code, 'step_locked')
    const free = await makeExercise({ order: 9 })
    await addReference(free)
    assert.equal((await f.send(free)).status, 404) // exists, but not assigned to this child
  })

  it('saves a completed attempt with its number and score, and keeps the child voice off the server', async () => {
    const f = await setup()
    const res = await f.send(f.e1, { clientAttemptId: 'first-attempt-0001' })
    assert.equal(res.status, 201, JSON.stringify(res.body))
    assert.equal(res.body.status, 'completed')
    assert.equal(res.body.score, 90)
    assert.equal(res.body.attemptNumber, 1)
    assert.equal(res.body.completed, false) // one attempt never completes a step
    assert.equal(res.body.triesLeft, 2)
    const doc = await models.Attempt.findById(res.body.attemptId).lean()
    assert.equal(doc.audioStorage, undefined)
    assert.equal(doc.audio.sampleRate, 16000)
    assert.equal(doc.model, 'fake-wav2vec2')
  })

  it('sending the same attempt id again never calls the AI twice or creates a second attempt', async () => {
    const f = await setup()
    fakeAi.calls = 0
    const a = await f.send(f.e1, { clientAttemptId: 'double-click-0001' })
    const b = await f.send(f.e1, { clientAttemptId: 'double-click-0001' })
    assert.equal(a.status, 201)
    assert.equal(b.status, 200)
    assert.equal(b.body.replay, true)
    assert.equal(b.body.attemptId, a.body.attemptId)
    assert.equal(fakeAi.calls, 1)
    assert.equal(await models.Attempt.countDocuments({ child: f.child.id }), 1)
    const other = await f.send(f.e2, { clientAttemptId: 'double-click-0001' })
    assert.ok([403, 409].includes(other.status)) // the same id cannot be reused for another exercise
  })

  it('an AI failure is saved as "failed", loses nothing, and the same id can be retried', async () => {
    const f = await setup()
    fakeAi.mode = 'down500'
    const failed = await f.send(f.e1, { clientAttemptId: 'retry-me-0001' })
    assert.equal(failed.status, 502)
    assert.equal(failed.body.code, 'ai_error')
    assert.equal(failed.body.details.retryable, true)
    const saved = await models.Attempt.findById(failed.body.details.attemptId).lean()
    assert.equal(saved.status, 'failed')
    assert.equal(saved.error.code, 'ai_error')

    // a failed attempt does not count as progress
    assert.equal((await f.items())[0].count, 0)

    fakeAi.mode = 'ok'
    const retry = await f.send(f.e1, { clientAttemptId: 'retry-me-0001' })
    assert.equal(retry.status, 201)
    assert.equal(retry.body.attemptId, failed.body.details.attemptId)
    assert.equal(retry.body.attemptNumber, 1)
    const after = await models.Attempt.findById(retry.body.attemptId).lean()
    assert.equal(after.status, 'completed')
    assert.equal(after.retries, 1)
  })

  it('a slow AI is cut after the timeout, and a bad recording is not retryable', async () => {
    const f = await setup()
    fakeAi.mode = 'slow'
    const slow = await f.send(f.e1, { clientAttemptId: 'slow-ai-0001' })
    assert.equal(slow.status, 504)
    assert.equal(slow.body.code, 'ai_timeout')
    fakeAi.mode = 'bad_audio'
    const bad = await f.send(f.e1, { clientAttemptId: 'bad-audio-0001' })
    assert.equal(bad.status, 422)
    assert.equal(bad.body.code, 'ai_bad_audio')
    assert.equal(bad.body.details.retryable, false)
    fakeAi.mode = 'ok'
  })

  it('the AI service being down gives a clear 503 and still saves the attempt', async () => {
    const f = await setup()
    const { config } = await import('../src/config.js')
    const old = config.aiUrl
    config.aiUrl = 'http://127.0.0.1:1' // nothing listens here
    const res = await f.send(f.e1, { clientAttemptId: 'ai-down-0001' })
    config.aiUrl = old
    assert.equal(res.status, 503)
    assert.equal(res.body.code, 'ai_unreachable')
    assert.equal((await models.Attempt.findOne({ clientAttemptId: 'ai-down-0001' }).lean()).status, 'failed')
  })

  it('completes a step only after several good attempts, then opens the next step and tells the therapist', async () => {
    const f = await setup()
    fakeAi.score = 85
    const r1 = await f.send(f.e1, { clientAttemptId: 'step-0001-aaaa' })
    const r2 = await f.send(f.e1, { clientAttemptId: 'step-0002-aaaa' })
    assert.equal(r1.body.completed, false)
    assert.equal(r2.body.completed, false)
    assert.equal((await f.items())[1].status, 'locked')
    const r3 = await f.send(f.e1, { clientAttemptId: 'step-0003-aaaa' })
    assert.equal(r3.body.completed, true)
    assert.equal(r3.body.newlyCompleted, true)
    assert.equal(r3.body.nextExerciseId, String(f.e2._id))
    const items = await f.items()
    assert.deepEqual(items.map((i) => i.status), ['completed', 'pending'])
    assert.deepEqual(items[0].attempts.map((a) => a.n), [1, 2, 3])

    const notes = await request.get(`${V1}/notifications`).set(bearer(f.therapist.token))
    assert.ok(notes.body.notifications.some((n) => n.type === 'step_completed'))
  })

  it('three low scores in a row notify the therapist; the step stays open', async () => {
    const f = await setup()
    fakeAi.score = 30
    for (let i = 1; i <= 3; i++) await f.send(f.e1, { clientAttemptId: `low-score-000${i}` })
    assert.equal((await f.items())[0].status, 'pending')
    const notes = await request.get(`${V1}/notifications`).set(bearer(f.therapist.token))
    assert.ok(notes.body.notifications.some((n) => n.type === 'needs_attention'))
    fakeAi.score = 90
  })

  it('respects the maximum number of attempts set by the therapist', async () => {
    const f = await setup({ maxAttempts: 2 })
    fakeAi.score = 20
    assert.equal((await f.send(f.e1, { clientAttemptId: 'max-attempt-0001' })).status, 201)
    assert.equal((await f.send(f.e1, { clientAttemptId: 'max-attempt-0002' })).status, 201)
    const third = await f.send(f.e1, { clientAttemptId: 'max-attempt-0003' })
    assert.equal(third.status, 409)
    assert.equal(third.body.code, 'max_attempts')
    fakeAi.score = 90
  })

  it('parallel requests get different attempt numbers', async () => {
    const f = await setup()
    const results = await Promise.all([1, 2, 3].map((i) => f.send(f.e1, { clientAttemptId: `parallel-000${i}` })))
    assert.ok(results.every((r) => r.status === 201), results.map((r) => r.status).join())
    assert.deepEqual(results.map((r) => r.body.attemptNumber).sort(), [1, 2, 3])
  })

  it('an exercise without a reference recording cannot be played yet', async () => {
    const f = await setup()
    const bare = await makeExercise({ order: 5 })
    await request.post(`${V1}/children/${f.child.id}/assignments`).set(bearer(f.therapist.token)).send({ exerciseIds: [bare.id] })
    const items = await f.items()
    const item = items.find((i) => i.id === String(bare._id))
    assert.equal(item.hasReference, false)
  })

  it('a mother with two children must say which child is practising', async () => {
    const f = await setup()
    await request.post(`${V1}/children`).set(bearer(f.mother.token)).send({ name: 'Second', age: 6 })
    const res = await wavUpload(request.post(`${V1}/attempts`).set(bearer(f.mother.token)), { exerciseId: String(f.e1._id) })
    assert.equal(res.status, 400)
    assert.equal(res.body.code, 'child_required')
  })

  it('the history is readable by the mother and the linked therapist only; an exercise with attempts cannot be deleted', async () => {
    const f = await setup()
    await f.send(f.e1, { clientAttemptId: 'history-0001-aaaa' })
    const mine = await request.get(`${V1}/children/${f.child.id}/attempts`).set(bearer(f.mother.token))
    assert.equal(mine.body.attempts.length, 1)
    assert.equal((await request.get(`${V1}/children/${f.child.id}/attempts`).set(bearer(f.therapist.token))).status, 200)
    const stranger = await registerUser('therapist')
    assert.equal((await request.get(`${V1}/children/${f.child.id}/attempts`).set(bearer(stranger.token))).status, 403)
    const del = await request.delete(`${V1}/exercises/${f.e1.id}`).set(bearer(f.therapist.token))
    assert.equal(del.status, 409)
    assert.equal(del.body.code, 'has_attempts')
  })

  it('builds a report and rule-based recommendations from the real attempts', async () => {
    const f = await setup()
    await f.send(f.e1, { clientAttemptId: 'report-0001-aaaa' })
    const report = await request.get(`${V1}/children/${f.child.id}/report`).set(bearer(f.mother.token))
    assert.equal(report.status, 200)
    assert.equal(report.body.totals.assigned, 2)
    assert.equal(report.body.totals.attempts, 1)
    assert.equal(report.body.series.length, 1)
    assert.ok(report.body.disclaimer.en.includes('rule-based'))
    assert.ok(report.body.recommendations.length > 0)
    assert.equal((await request.get(`${V1}/children/${f.child.id}/recommendations`).set(bearer(f.therapist.token))).status, 200)
  })
})
