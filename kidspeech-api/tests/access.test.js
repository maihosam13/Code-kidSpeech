import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { V1, bearer, connectAndReset, linkedFamily, registerUser, request } from './helpers.js'

describe('Roles, ownership and the therapist link', () => {
  before(connectAndReset)

  it('a mother cannot open or change the child of another mother', async () => {
    const a = await registerUser('parent')
    const b = await registerUser('parent')
    assert.equal((await request.get(`${V1}/children/${a.child.id}`).set(bearer(b.token))).status, 403)
    assert.equal((await request.patch(`${V1}/children/${a.child.id}`).set(bearer(b.token)).send({ age: 6 })).status, 403)
    assert.equal((await request.get(`${V1}/children/${a.child.id}/attempts`).set(bearer(b.token))).status, 403)
    assert.equal((await request.get(`${V1}/children/${a.child.id}/report`).set(bearer(b.token))).status, 403)
    assert.equal((await request.get(`${V1}/messages/threads/${a.child.id}`).set(bearer(b.token))).status, 403)
  })

  it('roles are enforced: mothers cannot use therapist endpoints and the other way round', async () => {
    const m = await registerUser('parent')
    const t = await registerUser('therapist')
    assert.equal((await request.get(`${V1}/exercises`).set(bearer(m.token))).status, 403)
    assert.equal((await request.get(`${V1}/therapist/dashboard`).set(bearer(m.token))).status, 403)
    assert.equal((await request.post(`${V1}/children/${m.child.id}/assignments`).set(bearer(m.token)).send({ sound: 'R' })).status, 403)
    assert.equal((await request.post(`${V1}/children`).set(bearer(t.token)).send({ name: 'X', age: 5 })).status, 403)
    assert.equal((await request.get(`${V1}/therapists`).set(bearer(t.token))).status, 403)
  })

  it('a therapist who is not linked cannot reach the child, and sees no children', async () => {
    const m = await registerUser('parent')
    const t = await registerUser('therapist')
    assert.equal((await request.get(`${V1}/children/${m.child.id}`).set(bearer(t.token))).status, 403)
    const list = await request.get(`${V1}/children`).set(bearer(t.token))
    assert.equal(list.body.children.length, 0)
  })

  it('link flow: request, duplicate, only the right therapist answers, accept, end', async () => {
    const m = await registerUser('parent')
    const t1 = await registerUser('therapist')
    const t2 = await registerUser('therapist')

    const r1 = await request.post(`${V1}/children/${m.child.id}/therapist-requests`).set(bearer(m.token)).send({ therapistId: t1.user.id })
    assert.equal(r1.status, 201)
    assert.equal(r1.body.request.status, 'pending')
    const dup = await request.post(`${V1}/children/${m.child.id}/therapist-requests`).set(bearer(m.token)).send({ therapistId: t1.user.id })
    assert.equal(dup.status, 409)
    const r2 = await request.post(`${V1}/children/${m.child.id}/therapist-requests`).set(bearer(m.token)).send({ therapistId: t2.user.id })
    assert.equal(r2.status, 201)

    const pending = await request.get(`${V1}/therapist-requests?status=pending`).set(bearer(t1.token))
    assert.equal(pending.body.requests.length, 1)

    assert.equal((await request.patch(`${V1}/therapist-requests/${r1.body.request.id}`).set(bearer(t2.token)).send({ action: 'accept' })).status, 403)
    assert.equal((await request.patch(`${V1}/therapist-requests/${r1.body.request.id}`).set(bearer(m.token)).send({ action: 'accept' })).status, 403)

    const ok = await request.patch(`${V1}/therapist-requests/${r1.body.request.id}`).set(bearer(t1.token)).send({ action: 'accept' })
    assert.equal(ok.status, 200)
    assert.equal(ok.body.request.status, 'accepted')

    // the child has ONE therapist: the other open request was closed
    const late = await request.patch(`${V1}/therapist-requests/${r2.body.request.id}`).set(bearer(t2.token)).send({ action: 'accept' })
    assert.equal(late.status, 409)
    assert.equal((await request.get(`${V1}/children/${m.child.id}`).set(bearer(t2.token))).status, 403)
    assert.equal((await request.get(`${V1}/children/${m.child.id}`).set(bearer(t1.token))).status, 200)

    const again = await request.post(`${V1}/children/${m.child.id}/therapist-requests`).set(bearer(m.token)).send({ therapistId: t2.user.id })
    assert.equal(again.status, 409) // already linked

    // the mother ends the link: the therapist loses access at once
    const end = await request.patch(`${V1}/therapist-requests/${r1.body.request.id}`).set(bearer(m.token)).send({ action: 'end' })
    assert.equal(end.status, 200)
    assert.equal((await request.get(`${V1}/children/${m.child.id}`).set(bearer(t1.token))).status, 403)
  })

  it('a rejected request gives no access', async () => {
    const m = await registerUser('parent')
    const t = await registerUser('therapist')
    const r = await request.post(`${V1}/children/${m.child.id}/therapist-requests`).set(bearer(m.token)).send({ therapistId: t.user.id })
    await request.patch(`${V1}/therapist-requests/${r.body.request.id}`).set(bearer(t.token)).send({ action: 'reject' })
    assert.equal((await request.get(`${V1}/children/${m.child.id}`).set(bearer(t.token))).status, 403)
  })

  it('a mother manages several children: add, no duplicate names, edit, validate', async () => {
    const m = await registerUser('parent')
    const add = await request.post(`${V1}/children`).set(bearer(m.token)).send({ name: 'Lina', age: 6, language: 'ar', observedDifficulties: 'Says w for r' })
    assert.equal(add.status, 201)
    assert.equal((await request.post(`${V1}/children`).set(bearer(m.token)).send({ name: 'lina', age: 7 })).status, 409)
    assert.equal((await request.post(`${V1}/children`).set(bearer(m.token)).send({ name: 'Old', age: 14 })).status, 400)
    const list = await request.get(`${V1}/children`).set(bearer(m.token))
    assert.equal(list.body.children.length, 2)
    const edit = await request.patch(`${V1}/children/${add.body.child.id}`).set(bearer(m.token)).send({ age: 7 })
    assert.equal(edit.body.child.age, 7)
    assert.equal((await request.patch(`${V1}/children/${add.body.child.id}`).set(bearer(m.token)).send({ sounds: ['R'] })).status, 403)
  })

  it('the therapist can assign sounds only to her linked child, and cannot edit the profile', async () => {
    const { therapist, child } = await linkedFamily()
    const other = await registerUser('parent')
    assert.equal((await request.post(`${V1}/children/${other.child.id}/assignments`).set(bearer(therapist.token)).send({ sound: 'R' })).status, 403)
    assert.equal((await request.patch(`${V1}/children/${child.id}`).set(bearer(therapist.token)).send({ name: 'Renamed' })).status, 403)
  })
})
