// Adds more sounds (letters) to the exercise library through the normal API,
// so no seed file or database edit is needed.
//
//   node add-sounds.mjs --dry                (only prints what it would create)
//   node add-sounds.mjs                      (creates them)
//
// Settings (optional, PowerShell):  $env:API_URL="http://localhost:5000/api"
//   $env:THERAPIST_EMAIL="therapist@example.com"; $env:THERAPIST_PASSWORD="123456"
//   $env:LEVELS="1,2,3"   (use "1" to create only the "sound alone" exercise of each letter)
//
// Safe to run twice: exercises that already exist are skipped.

const API = (process.env.API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
const EMAIL = process.env.THERAPIST_EMAIL || 'therapist@example.com'
const PASSWORD = process.env.THERAPIST_PASSWORD || '123456'
const LEVELS = (process.env.LEVELS || '1,2,3').split(',').map(Number)
const DRY = process.argv.includes('--dry')

// sound = shared code (same code in Arabic and English so one sound is one chip on the child page)
const AR = [
  { sound: 'SAD', label: 'ص', name: 'الصاد', syl: ['صا', 'صو', 'صي'], word: 'صابون', tone: 'صصص...' },
  { sound: 'J', label: 'ج', name: 'الجيم', syl: ['جا', 'جو', 'جي'], word: 'جمل', tone: 'ججج...' },
  { sound: 'SH', label: 'ش', name: 'الشين', syl: ['شا', 'شو', 'شي'], word: 'شمس', tone: 'ششش...' },
  { sound: 'L', label: 'ل', name: 'اللام', syl: ['لا', 'لو', 'لي'], word: 'ليمون', tone: 'للل...' },
  { sound: 'Z', label: 'ز', name: 'الزاي', syl: ['زا', 'زو', 'زي'], word: 'زيت', tone: 'ززز...' },
  { sound: 'TH', label: 'ث', name: 'الثاء', syl: ['ثا', 'ثو', 'ثي'], word: 'ثعلب', tone: 'ثثث...' },
  { sound: 'K', label: 'ك', name: 'الكاف', syl: ['كا', 'كو', 'كي'], word: 'كتاب', tone: 'ككك...' },
]
const EN = [
  { sound: 'TH', label: 'TH', syl: ['tha', 'tho', 'thi'], word: 'think', tone: 'Thhh...' },
  { sound: 'SH', label: 'SH', syl: ['sha', 'sho', 'shi'], word: 'ship', tone: 'Shhh...' },
  { sound: 'L', label: 'L', syl: ['la', 'lo', 'li'], word: 'lion', tone: 'Lll...' },
  { sound: 'Z', label: 'Z', syl: ['za', 'zo', 'zi'], word: 'zebra', tone: 'Zzz...' },
  { sound: 'K', label: 'K', syl: ['ka', 'ko', 'ki'], word: 'kite', tone: 'Kkk...' },
]

function build() {
  const out = []
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
  for (const x of AR) {
    out.push(
      { lang: 'ar', sound: x.sound, soundLabel: x.label, level: 1, order: 1, difficulty: 'easy', levelName: 'الصوت لوحده',
        title: `حرف ${x.name} – الصوت لوحده`, desc: `شاهد الفيديو وقل صوت "${x.label}".`, say: x.tone, targetText: x.label },
      { lang: 'ar', sound: x.sound, soundLabel: x.label, level: 2, order: 2, difficulty: 'medium', levelName: 'مقاطع',
        title: `حرف ${x.name} – مقاطع`, desc: `قل المقاطع ببطء: ${x.syl.join('، ')}.`, say: x.syl.join('  '), targetText: x.syl.join(' ') },
      { lang: 'ar', sound: x.sound, soundLabel: x.label, level: 3, order: 3, difficulty: 'hard', levelName: 'كلمات',
        title: `حرف ${x.name} – كلمة ${x.word}`, desc: `قل كلمة "${x.word}".`, say: x.word, targetText: x.word },
    )
  }
  for (const x of EN) {
    out.push(
      { lang: 'en', sound: x.sound, soundLabel: x.label, level: 1, order: 1, difficulty: 'easy', levelName: 'Sound alone',
        title: `${x.label} Sound – Alone`, desc: `Watch the video and say the sound "${x.label}".`, say: x.tone, targetText: x.label.toLowerCase() },
      { lang: 'en', sound: x.sound, soundLabel: x.label, level: 2, order: 2, difficulty: 'medium', levelName: 'Syllables',
        title: `${x.label} Sound – Syllables`, desc: `Say the syllables slowly: ${x.syl.join(', ')}.`, say: x.syl.map(cap).join('  '), targetText: x.syl.join(' ') },
      { lang: 'en', sound: x.sound, soundLabel: x.label, level: 3, order: 3, difficulty: 'hard', levelName: 'Words',
        title: `${x.label} Sound – Word: ${x.word}`, desc: `Say the word "${x.word}".`, say: x.word, targetText: x.word },
    )
  }
  return out
    .filter((e) => LEVELS.includes(e.level))
    .map((e) => ({ ...e, key: `${e.sound.toLowerCase()}-${e.order}`, youtubeUrl: '' }))
}

async function call(method, path, body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data = {}
  try { data = JSON.parse(text) } catch { data = { raw: text } }
  if (!res.ok) throw Object.assign(new Error(data.message || data.error || text.slice(0, 200)), { status: res.status })
  return data
}

const list = build()
console.log(`${list.length} exercises to add (${list.filter((e) => e.lang === 'ar').length} Arabic, ${list.filter((e) => e.lang === 'en').length} English)`)

if (DRY) {
  for (const e of list) console.log(`  [${e.lang}] ${e.key.padEnd(8)} L${e.level}  ${e.title}  ->  ${e.say}`)
  console.log('\nDry run only. Run without --dry to create them.')
  process.exit(0)
}

const login = await call('POST', '/auth/login', { email: EMAIL, password: PASSWORD })
const token = login.token || login.accessToken || login.jwt
if (!token) {
  console.error('Login worked but no token was found in the answer:', Object.keys(login))
  process.exit(1)
}

let created = 0, skipped = 0, failed = 0
for (const e of list) {
  try {
    await call('POST', '/exercises', e, token)
    created++
    console.log(`+ [${e.lang}] ${e.title}`)
  } catch (err) {
    if (err.status === 409 || /exist|duplicate|already|unique/i.test(err.message)) {
      skipped++
      console.log(`= [${e.lang}] ${e.key} already exists`)
    } else {
      failed++
      console.log(`! [${e.lang}] ${e.key}: ${err.status || ''} ${err.message}`)
    }
  }
}
console.log(`\nDone. Created ${created}, already there ${skipped}, failed ${failed}.`)
if (created) console.log('Next: open each new exercise in the Exercise library, add its YouTube link and reference recording.')
