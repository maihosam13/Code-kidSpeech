// Tests for the pure logic (no database, no network). Run with:  npm run test:unit
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildItems, criteriaOf, isLowStreak, meets } from '../../src/utils/progressLogic.js'
import { buildRecommendations } from '../../src/utils/recommendations.js'
import { parseYouTubeId } from '../../src/utils/youtube.js'
import { parseWav, validateAudioBuffer } from '../../src/utils/wav.js'

// builds a small valid WAV in memory
export function makeWav({ seconds = 1, sampleRate = 16000, channels = 1, bits = 16 } = {}) {
  const dataBytes = Math.floor(seconds * sampleRate * channels * (bits / 8))
  const buf = Buffer.alloc(44 + dataBytes)
  buf.write('RIFF', 0, 'ascii')
  buf.writeUInt32LE(36 + dataBytes, 4)
  buf.write('WAVE', 8, 'ascii')
  buf.write('fmt ', 12, 'ascii')
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(channels, 22)
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * channels * (bits / 8), 28)
  buf.writeUInt16LE(channels * (bits / 8), 32)
  buf.writeUInt16LE(bits, 34)
  buf.write('data', 36, 'ascii')
  buf.writeUInt32LE(dataBytes, 40)
  return buf
}

describe('WAV validation', () => {
  it('reads the header and the duration', () => {
    const info = parseWav(makeWav({ seconds: 2 }))
    assert.equal(info.ok, true)
    assert.equal(info.sampleRate, 16000)
    assert.equal(info.channels, 1)
    assert.ok(Math.abs(info.durationSec - 2) < 0.01)
  })
  it('rejects text pretending to be audio', () => {
    assert.equal(validateAudioBuffer(Buffer.from('hello this is not audio at all, just text........')).ok, false)
  })
  it('rejects a recording that is too short or too long', () => {
    assert.equal(validateAudioBuffer(makeWav({ seconds: 0.1 })).code, 'too_short')
    assert.equal(validateAudioBuffer(makeWav({ seconds: 20 }), 'attempt').ok, false)
  })
  it('accepts a normal recording and returns its metadata', () => {
    const r = validateAudioBuffer(makeWav({ seconds: 1.5 }))
    assert.equal(r.ok, true)
    assert.equal(r.meta.sampleRate, 16000)
  })
  it('handles a streaming header (data size 0xFFFFFFFF)', () => {
    const buf = makeWav({ seconds: 1 })
    buf.writeUInt32LE(0xffffffff, 40)
    assert.ok(Math.abs(parseWav(buf).durationSec - 1) < 0.01)
  })
})

describe('YouTube links', () => {
  const id = 'dQw4w9WgXcQ'
  it('reads the id from the usual link shapes', () => {
    assert.equal(parseYouTubeId(`https://www.youtube.com/watch?v=${id}&t=10s`), id)
    assert.equal(parseYouTubeId(`https://youtu.be/${id}?si=abc`), id)
    assert.equal(parseYouTubeId(`https://www.youtube.com/embed/${id}`), id)
    assert.equal(parseYouTubeId(`https://www.youtube.com/shorts/${id}`), id)
  })
  it('rejects other sites, bad ids and non-links', () => {
    assert.equal(parseYouTubeId(`https://evil.com/watch?v=${id}`), null)
    assert.equal(parseYouTubeId('https://www.youtube.com/watch?v=short'), null)
    assert.equal(parseYouTubeId('javascript:alert(1)'), null)
    assert.equal(parseYouTubeId('not a link'), null)
    assert.equal(parseYouTubeId(`https://youtube.com.evil.com/watch?v=${id}`), null)
  })
})

describe('progress rules', () => {
  it('one lucky attempt is never enough', () => {
    assert.equal(meets(criteriaOf({}), [95]), false)
    assert.equal(meets(criteriaOf({}), [70, 80, 90]), true)
    assert.equal(meets(criteriaOf({}), [10, 10, 80, 80, 80]), true)
    assert.equal(meets(criteriaOf({}), [60, 60, 60]), false)
  })
  it('per-exercise criteria override the defaults', () => {
    assert.equal(meets(criteriaOf({ criteria: { minAttempts: 1, window: 1, avgScore: 50 } }), [60]), true)
  })
  it('detects a low streak', () => {
    assert.equal(isLowStreak([80, 40, 30, 20]), true)
    assert.equal(isLowStreak([40, 30]), false)
    assert.equal(isLowStreak([40, 30, 60]), false)
  })

  const ex = (id, sound, order, extra = {}) => ({
    _id: id, key: id, sound, soundLabel: sound, level: 1, levelName: 'L', order, title: id, desc: '', say: '', color: '#000', ...extra,
  })
  const rows = [
    { _id: 'as1', exercise: ex('a2', 'R', 2) },
    { _id: 'as2', exercise: ex('a1', 'R', 1) },
    { _id: 'as3', exercise: ex('a3', 'R', 3), maxAttempts: 4 },
    { _id: 'as4', exercise: ex('b1', 'S', 1) },
  ]
  it('orders steps, opens the first and locks the rest', () => {
    const items = buildItems(rows, [], [])
    assert.deepEqual(items.map((i) => i.id), ['a1', 'a2', 'a3', 'b1'])
    assert.deepEqual(items.map((i) => i.status), ['pending', 'locked', 'locked', 'pending'])
  })
  it('opens the next step after a completion and links nextId', () => {
    const items = buildItems(rows, [], [{ exercise: 'a1', completed: true }])
    assert.deepEqual(items.map((i) => i.status), ['completed', 'pending', 'locked', 'pending'])
    assert.equal(items[0].nextId, 'a2')
    assert.equal(items[2].nextId, null)
  })
  it('calculates best, last, count and attempts left', () => {
    const at = (s, d) => ({ exercise: 'a3', score: s, createdAt: new Date(2026, 0, d), attemptNumber: d })
    const items = buildItems(rows, [at(70, 1), at(90, 2), at(80, 3)], [{ exercise: 'a1', completed: true }, { exercise: 'a2', completed: true }])
    const a3 = items.find((i) => i.id === 'a3')
    assert.equal(a3.best, 90)
    assert.equal(a3.last, 80)
    assert.equal(a3.count, 3)
    assert.equal(a3.attemptsLeft, 1)
  })
  it('knows which exercises have a reference recording', () => {
    const items = buildItems(rows, [], [], { a1: 2 })
    assert.equal(items.find((i) => i.id === 'a1').hasReference, true)
    assert.equal(items.find((i) => i.id === 'b1').hasReference, false)
  })
})

describe('rule-based recommendations', () => {
  const ex = (id, order, extra = {}) => ({ _id: id, key: id, sound: 'R', soundLabel: 'R', level: 1, order, title: `Step ${id}`, ...extra })
  const items = (progress = []) => buildItems([{ _id: 'x1', exercise: ex('a1', 1) }, { _id: 'x2', exercise: ex('a2', 2) }], [], progress)

  it('says so when nothing is assigned', () => {
    const r = buildRecommendations({ child: { age: 5 }, items: [] })
    assert.equal(r.recommendations[0].type, 'no_exercises')
    assert.ok(r.disclaimer.en && r.disclaimer.ar)
  })
  it('suggests the next step and a session length by age', () => {
    const r = buildRecommendations({ child: { age: 4 }, items: items(), lastActivity: new Date() })
    assert.equal(r.recommendations[0].type, 'next_step')
    assert.ok(r.recommendations.some((x) => x.type === 'session_length' && /5 minutes/.test(x.text.en)))
  })
  it('flags a child who keeps scoring low', () => {
    const base = items()
    base[0].attempts = [{ score: 30 }, { score: 40 }, { score: 20 }]
    base[0].count = 3
    const r = buildRecommendations({ child: { age: 6 }, items: base, lastActivity: new Date() })
    assert.ok(r.recommendations.some((x) => x.type === 'struggling' && x.flagTherapist))
  })
  it('reminds after days without practice and congratulates when everything is done', () => {
    const old = new Date(Date.now() - 5 * 86400000)
    assert.ok(buildRecommendations({ child: { age: 6 }, items: items(), lastActivity: old }).recommendations.some((x) => x.type === 'inactive'))
    const done = items([{ exercise: 'a1', completed: true }, { exercise: 'a2', completed: true }])
    assert.equal(buildRecommendations({ child: { age: 6 }, items: done, lastActivity: new Date() }).recommendations[0].type, 'all_done')
  })
})
