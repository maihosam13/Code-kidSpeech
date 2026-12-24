import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { V1, bearer, connectAndReset, linkedFamily, makeExercise, registerUser, request } from './helpers.js'

describe('Notifications and messages', () => {
  before(connectAndReset)

  it('notifies the therapist of a request and the mother of the answer; each one reads only her own', async () => {
    const m = await registerUser('parent', { language: 'ar' })
    const t = await registerUser('therapist')
    const r = await request.post(`${V1}/children/${m.child.id}/therapist-requests`).set(bearer(m.token)).send({ therapistId: t.user.id })

    const tNotes = await request.get(`${V1}/notifications`).set(bearer(t.token))
    assert.equal(tNotes.body.unread, 1)
    assert.equal(tNotes.body.notifications[0].type, 'link_request')

    await request.patch(`${V1}/therapist-requests/${r.body.request.id}`).set(bearer(t.token)).send({ action: 'accept' })
    const mNotes = await request.get(`${V1}/notifications`).set(bearer(m.token))
    const accepted = mNotes.body.notifications.find((n) => n.type === 'link_accepted')
    assert.ok(accepted)
    assert.match(accepted.title, /[\u0600-\u06FF]/) // written in Arabic for an Arabic account

    // another user cannot mark it as read
    assert.equal((await request.patch(`${V1}/notifications/${accepted.id}/read`).set(bearer(t.token))).status, 404)
    assert.equal((await request.patch(`${V1}/notifications/${accepted.id}/read`).set(bearer(m.token))).status, 200)
    const unread = await request.get(`${V1}/notifications/unread-count`).set(bearer(m.token))
    assert.equal(unread.body.unread, mNotes.body.unread - 1)
    await request.post(`${V1}/notifications/read-all`).set(bearer(m.token))
    assert.equal((await request.get(`${V1}/notifications/unread-count`).set(bearer(m.token))).body.unread, 0)
  })

  it('notifies the mother when exercises are assigned', async () => {
    const { mother, therapist, child } = await linkedFamily()
    await makeExercise({ order: 1 })
    await request.patch(`${V1}/children/${child.id}`).set(bearer(therapist.token)).send({ sounds: ['R'] })
    const notes = await request.get(`${V1}/notifications`).set(bearer(mother.token))
    assert.ok(notes.body.notifications.some((n) => n.type === 'exercise_assigned'))
  })

  it('messages need a linked therapist and stay between the two of them', async () => {
    const m = await registerUser('parent')
    const noLink = await request.post(`${V1}/messages/threads/${m.child.id}`).set(bearer(m.token)).send({ text: 'Hello' })
    assert.equal(noLink.status, 409)
    assert.equal(noLink.body.code, 'link_required')

    const { mother, therapist, child } = await linkedFamily()
    const stranger = await registerUser('therapist')
    assert.equal((await request.post(`${V1}/messages/threads/${child.id}`).set(bearer(stranger.token)).send({ text: 'Hi' })).status, 403)
    assert.equal((await request.get(`${V1}/messages/threads/${child.id}`).set(bearer(stranger.token))).status, 403)

    assert.equal((await request.post(`${V1}/messages/threads/${child.id}`).set(bearer(mother.token)).send({ text: 'Hello doctor' })).status, 201)
    assert.equal((await request.post(`${V1}/messages/threads/${child.id}`).set(bearer(therapist.token)).send({ text: 'Hello' })).status, 201)
    assert.equal((await request.post(`${V1}/messages/threads/${child.id}`).set(bearer(mother.token)).send({ text: '   ' })).status, 400)
    assert.equal((await request.post(`${V1}/messages/threads/${child.id}`).set(bearer(mother.token)).send({ text: 'x'.repeat(501) })).status, 400)

    const thread = await request.get(`${V1}/messages/threads/${child.id}`).set(bearer(therapist.token))
    assert.deepEqual(thread.body.messages.map((x) => x.from), ['parent', 'therapist'])

    const list = await request.get(`${V1}/messages/threads`).set(bearer(stranger.token))
    assert.equal(list.body.threads.length, 0)
    const theirs = await request.get(`${V1}/messages/threads`).set(bearer(therapist.token))
    assert.equal(theirs.body.threads.length, 1)
  })

  it('respects the "new messages" preference of the person who receives', async () => {
    const { mother, therapist, child } = await linkedFamily()
    await request.patch(`${V1}/users/me`).set(bearer(therapist.token)).send({ prefs: { notifyMessages: false } })
    await request.post(`${V1}/messages/threads/${child.id}`).set(bearer(mother.token)).send({ text: 'Quiet please' })
    const notes = await request.get(`${V1}/notifications`).set(bearer(therapist.token))
    assert.ok(!notes.body.notifications.some((n) => n.type === 'new_message'))
  })

  it('the therapist dashboard shows only her linked children', async () => {
    const { therapist } = await linkedFamily()
    await registerUser('parent') // not linked
    const dash = await request.get(`${V1}/therapist/dashboard`).set(bearer(therapist.token))
    assert.equal(dash.status, 200)
    assert.equal(dash.body.children.length, 1)
    assert.equal(dash.body.totals.children, 1)
  })
})
