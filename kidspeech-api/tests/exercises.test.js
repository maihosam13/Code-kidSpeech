import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { V1, addReference, bearer, connectAndReset, linkedFamily, makeExercise, makeWav, registerUser, request } from './helpers.js'

const base = (key, extra = {}) => ({ key, lang: 'en', sound: 'R', soundLabel: 'R', title: `Exercise ${key}`, level: 1, order: 1, difficulty: 'easy', ...extra })

describe('Exercises, YouTube links and reference recordings', () => {
  before(connectAndReset)

  it('only a therapist creates exercises; validation protects the fields', async () => {
    const m = await registerUser('parent')
    const t = await registerUser('therapist')
    assert.equal((await request.post(`${V1}/exercises`).set(bearer(m.token)).send(base('a1'))).status, 403)
    assert.equal((await request.post(`${V1}/exercises`).set(bearer(t.token)).send({ key: 'a2' })).status, 400)
    assert.equal((await request.post(`${V1}/exercises`).set(bearer(t.token)).send(base('a3', { difficulty: 'impossible' }))).status, 400)
    const ok = await request.post(`${V1}/exercises`).set(bearer(t.token)).send(base('a4', { targetText: 'rabbit', difficulty: 'medium' }))
    assert.equal(ok.status, 201)
    assert.equal(ok.body.exercise.difficulty, 'medium')
    assert.equal(ok.body.exercise.isActive, true)
  })

  it('saves a YouTube link as an embed (id + embed address) and rejects anything else', async () => {
    const t = await registerUser('therapist')
    const ok = await request.post(`${V1}/exercises`).set(bearer(t.token)).send(base('y1', { youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ?si=abc' }))
    assert.equal(ok.status, 201)
    assert.equal(ok.body.exercise.youtube.videoId, 'dQw4w9WgXcQ')
    assert.equal(ok.body.exercise.youtube.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
    const badLinks = ['https://example.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=short', 'not a link']
    for (const [i, url] of badLinks.entries()) {
      const bad = await request.post(`${V1}/exercises`).set(bearer(t.token)).send(base(`y-bad-${i}`, { youtubeUrl: url }))
      assert.equal(bad.status, 400, url)
      assert.equal(bad.body.code, 'invalid_youtube_url')
    }
    const removed = await request.patch(`${V1}/exercises/${ok.body.exercise.id}`).set(bearer(t.token)).send({ youtubeUrl: '' })
    assert.equal(removed.body.exercise.youtube, null)
  })

  it('only the author edits an exercise she created; seed exercises are open to every therapist', async () => {
    const t1 = await registerUser('therapist')
    const t2 = await registerUser('therapist')
    const mine = await request.post(`${V1}/exercises`).set(bearer(t1.token)).send(base('o1'))
    assert.equal((await request.patch(`${V1}/exercises/${mine.body.exercise.id}`).set(bearer(t2.token)).send({ title: 'Hacked' })).status, 403)
    assert.equal((await request.delete(`${V1}/exercises/${mine.body.exercise.id}`).set(bearer(t2.token))).status, 403)
    const seed = await makeExercise()
    assert.equal((await request.patch(`${V1}/exercises/${seed.id}`).set(bearer(t2.token)).send({ title: 'Edited' })).status, 200)
  })

  it('deactivates an exercise and hides it from the child, and tells the mother', async () => {
    const { mother, therapist, child } = await linkedFamily()
    const ex = await makeExercise({ order: 1 })
    await request.post(`${V1}/children/${child.id}/assignments`).set(bearer(therapist.token)).send({ exerciseIds: [ex.id] })
    const before = await request.get(`${V1}/children/${child.id}`).set(bearer(mother.token))
    assert.equal(before.body.items.length, 1)

    const off = await request.patch(`${V1}/exercises/${ex.id}`).set(bearer(therapist.token)).send({ isActive: false })
    assert.equal(off.status, 200)
    const after = await request.get(`${V1}/children/${child.id}`).set(bearer(mother.token))
    assert.equal(after.body.items.length, 0)
    const notes = await request.get(`${V1}/notifications`).set(bearer(mother.token))
    assert.ok(notes.body.notifications.some((n) => n.type === 'exercise_updated'))
  })

  it('reference recordings: WAV only, checked, the right language, private', async () => {
    const m = await registerUser('parent')
    const t = await registerUser('therapist')
    const ex = await makeExercise({ lang: 'ar', soundLabel: 'ر' })
    const url = `${V1}/exercises/${ex.id}/references`

    const notWav = await request.post(url).set(bearer(t.token)).attach('audio', Buffer.from('hello'), { filename: 'x.txt', contentType: 'text/plain' })
    assert.equal(notWav.status, 400)
    const fake = await request.post(url).set(bearer(t.token)).attach('audio', Buffer.from('this is not really a wav file at all, only text...'), { filename: 'x.wav', contentType: 'audio/wav' })
    assert.equal(fake.status, 400)
    const tooShort = await request.post(url).set(bearer(t.token)).attach('audio', makeWav({ seconds: 0.05 }), { filename: 'x.wav', contentType: 'audio/wav' })
    assert.equal(tooShort.status, 422)
    const wrongLang = await request.post(url).set(bearer(t.token)).field('lang', 'en').attach('audio', makeWav(), { filename: 'x.wav', contentType: 'audio/wav' })
    assert.equal(wrongLang.status, 400)
    assert.equal(wrongLang.body.code, 'lang_mismatch')

    const ok = await request.post(url).set(bearer(t.token)).field('targetText', 'ر').attach('audio', makeWav({ seconds: 1.2 }), { filename: 'ref.wav', contentType: 'audio/wav' })
    assert.equal(ok.status, 201)
    assert.equal(ok.body.reference.lang, 'ar')
    assert.equal(ok.body.reference.provider, 'local')
    assert.ok(!JSON.stringify(ok.body).includes('storage'))

    assert.equal((await request.get(url).set(bearer(m.token))).status, 403) // mothers never reach the recordings
    assert.equal((await request.get(`${url}/${ok.body.reference.id}/audio`).set(bearer(m.token))).status, 403)
    const heard = await request.get(`${url}/${ok.body.reference.id}/audio`).set(bearer(t.token))
    assert.equal(heard.status, 200)
    assert.equal(heard.headers['content-type'], 'audio/wav')
    assert.equal((await request.delete(`${url}/${ok.body.reference.id}`).set(bearer(t.token))).status, 200)
    void addReference // (helper used by the attempt tests)
  })
})
