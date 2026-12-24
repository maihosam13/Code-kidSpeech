import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { V1, bearer, connectAndReset, request, registerUser } from './helpers.js'

describe('Authentication', () => {
  before(connectAndReset)

  it('registers a mother with her first child and never returns the password', async () => {
    const res = await request.post(`${V1}/auth/register`).send({ name: 'Mai', email: 'mai@test.com', password: 'secret123', childName: 'Omar', childAge: 5, language: 'ar' })
    assert.equal(res.status, 201)
    assert.ok(res.body.token)
    assert.equal(res.body.user.role, 'parent')
    assert.equal(res.body.user.passwordHash, undefined)
    assert.equal(res.body.child.name, 'Omar')
    assert.equal(res.body.child.language, 'ar')
    assert.ok(!JSON.stringify(res.body).includes('secret123'))
  })

  it('rejects a duplicate email, a weak password and a child age outside 3-10', async () => {
    const dup = await request.post(`${V1}/auth/register`).send({ name: 'Mai', email: 'MAI@test.com', password: 'secret123' })
    assert.equal(dup.status, 409)
    const weak = await request.post(`${V1}/auth/register`).send({ name: 'X', email: 'x@test.com', password: '123' })
    assert.equal(weak.status, 400)
    assert.equal(weak.body.code, 'validation_error')
    const age = await request.post(`${V1}/auth/register`).send({ name: 'X', email: 'y@test.com', password: 'secret123', childName: 'Old', childAge: 15 })
    assert.equal(age.status, 400)
  })

  it('logs in, and rejects a wrong password with the same message for unknown emails', async () => {
    const ok = await request.post(`${V1}/auth/login`).send({ email: 'mai@test.com', password: 'secret123' })
    assert.equal(ok.status, 200)
    const bad = await request.post(`${V1}/auth/login`).send({ email: 'mai@test.com', password: 'wrongpass' })
    const unknown = await request.post(`${V1}/auth/login`).send({ email: 'nobody@test.com', password: 'wrongpass' })
    assert.equal(bad.status, 401)
    assert.equal(unknown.status, 401)
    assert.equal(bad.body.message, unknown.body.message)
  })

  it('protects /auth/me and rejects a tampered token', async () => {
    assert.equal((await request.get(`${V1}/auth/me`)).status, 401)
    const { token } = await registerUser('parent')
    assert.equal((await request.get(`${V1}/auth/me`).set(bearer(token))).status, 200)
    assert.equal((await request.get(`${V1}/auth/me`).set(bearer(token + 'x'))).status, 401)
  })

  it('works through the old /api prefix too (alias of /api/v1)', async () => {
    const res = await request.post('/api/auth/login').send({ email: 'mai@test.com', password: 'secret123' })
    assert.equal(res.status, 200)
  })

  it('stops an old token after a password change, and gives a fresh one', async () => {
    const u = await registerUser('parent')
    await new Promise((r) => setTimeout(r, 1100)) // tokens are dated by the second
    const change = await request.patch(`${V1}/users/me/password`).set(bearer(u.token)).send({ currentPassword: u.password, newPassword: 'another123' })
    assert.equal(change.status, 200)
    assert.equal((await request.get(`${V1}/auth/me`).set(bearer(u.token))).status, 401)
    assert.equal((await request.get(`${V1}/auth/me`).set(bearer(change.body.token))).status, 200)
  })

  it('answers the same to forgot-password for known and unknown emails', async () => {
    const u = await registerUser('parent')
    const a = await request.post(`${V1}/auth/forgot-password`).send({ email: u.email })
    const b = await request.post(`${V1}/auth/forgot-password`).send({ email: 'nobody@test.com' })
    assert.equal(a.status, 200)
    assert.equal(b.status, 200)
    assert.equal(a.body.message, b.body.message)
  })

  it('serves the API documentation', async () => {
    const res = await request.get('/api/openapi.json')
    assert.equal(res.status, 200)
    assert.equal(res.body.openapi, '3.0.3')
    assert.ok(res.body.paths['/attempts'])
  })
})
