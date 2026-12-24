// Adds the new sounds to seed-data/ar/exercises.json and seed-data/en/exercises.json,
// in exactly the same shape as R and S. Run it inside the kidspeech-api folder:
//
//   node merge-sounds.mjs        then        npm run seed
//
// Safe to run twice: keys that are already in the file are skipped.
// A backup (exercises.json.bak) is written next to each file the first time.
import fs from 'node:fs'
import path from 'node:path'

const SEED = process.env.SEED_DIR || path.join(process.cwd(), 'seed-data')

// ======= EDIT HERE: one line per letter =======================================
// sound = short code (same code in Arabic and English for the same sound)
const AR = [
  { sound: 'SAD', label: 'ص', name: 'الصاد', syl: ['صا', 'صو', 'صي'], word: 'صابون', tone: 'صصص...', color: '#F4A261' },
  { sound: 'J', label: 'ج', name: 'الجيم', syl: ['جا', 'جو', 'جي'], word: 'جمل', tone: 'ججج...', color: '#E76F51' },
  { sound: 'SH', label: 'ش', name: 'الشين', syl: ['شا', 'شو', 'شي'], word: 'شمس', tone: 'ششش...', color: '#3B92D6' },
  { sound: 'L', label: 'ل', name: 'اللام', syl: ['لا', 'لو', 'لي'], word: 'ليمون', tone: 'للل...', color: '#E56BA5' },
  { sound: 'Z', label: 'ز', name: 'الزاي', syl: ['زا', 'زو', 'زي'], word: 'زيت', tone: 'ززز...', color: '#2A9D8F' },
  { sound: 'TH', label: 'ث', name: 'الثاء', syl: ['ثا', 'ثو', 'ثي'], word: 'ثعلب', tone: 'ثثث...', color: '#B08968' },
  { sound: 'K', label: 'ك', name: 'الكاف', syl: ['كا', 'كو', 'كي'], word: 'كتاب', tone: 'ككك...', color: '#6C8EAD' },
]
const EN = [
  { sound: 'TH', label: 'TH', syl: ['tha', 'tho', 'thi'], word: 'think', tone: 'Thhh...', color: '#B08968' },
  { sound: 'SH', label: 'SH', syl: ['sha', 'sho', 'shi'], word: 'ship', tone: 'Shhh...', color: '#3B92D6' },
  { sound: 'L', label: 'L', syl: ['la', 'lo', 'li'], word: 'lion', tone: 'Lll...', color: '#E56BA5' },
  { sound: 'Z', label: 'Z', syl: ['za', 'zo', 'zi'], word: 'zebra', tone: 'Zzz...', color: '#2A9D8F' },
  { sound: 'K', label: 'K', syl: ['ka', 'ko', 'ki'], word: 'kite', tone: 'Kkk...', color: '#6C8EAD' },
]
// ==============================================================================

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const base = (x, level, order, levelName) => ({
  key: `${x.sound.toLowerCase()}-${order}`, sound: x.sound, soundLabel: x.label, level, levelName, order,
})
const tail = (x) => ({ color: x.color, video: '', references: [] })

const arabic = (x) => [
  { ...base(x, 1, 1, 'الصوت لوحده'), title: `حرف ${x.name} – الصوت لوحده`, desc: `شاهد الفيديو وقل صوت "${x.label}".`, say: x.tone, ...tail(x) },
  { ...base(x, 2, 2, 'مقاطع'), title: `حرف ${x.name} – مقاطع`, desc: `قل المقاطع ببطء: ${x.syl.join('، ')}.`, say: x.syl.join('  '), ...tail(x) },
  { ...base(x, 3, 3, 'كلمات'), title: `حرف ${x.name} – كلمة ${x.word}`, desc: `قل كلمة "${x.word}".`, say: x.word, ...tail(x) },
]
const english = (x) => [
  { ...base(x, 1, 1, 'Sound alone'), title: `${x.label} Sound – Alone`, desc: `Watch the video and say the sound "${x.label}".`, say: x.tone, ...tail(x) },
  { ...base(x, 2, 2, 'Syllables'), title: `${x.label} Sound – Syllables`, desc: `Say the syllables slowly: ${x.syl.join(', ')}.`, say: x.syl.map(cap).join('  '), ...tail(x) },
  { ...base(x, 3, 3, 'Words'), title: `${x.label} Sound – Word: ${x.word}`, desc: `Say the word "${x.word}".`, say: x.word, ...tail(x) },
]

function merge(lang, items) {
  const file = path.join(SEED, lang, 'exercises.json')
  if (!fs.existsSync(file)) return console.error(`! ${file} not found. Run this inside the kidspeech-api folder.`)
  const raw = fs.readFileSync(file, 'utf8').replace(/^﻿/, '')
  const list = JSON.parse(raw)
  if (!fs.existsSync(file + '.bak')) fs.writeFileSync(file + '.bak', raw)

  const have = new Set(list.map((e) => e.key))
  let added = 0
  for (const e of items) {
    if (have.has(e.key)) continue
    list.push(e)
    have.add(e.key)
    added++
  }
  fs.writeFileSync(file, JSON.stringify(list, null, 2) + '\n', 'utf8')
  console.log(`${lang}: added ${added} exercises (now ${list.length} in the file)`)
}

merge('ar', AR.flatMap(arabic))
merge('en', EN.flatMap(english))
console.log('\nNext:  npm run seed')
