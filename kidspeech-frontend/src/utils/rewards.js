
export const starsFor = (score) => (score === null || score === undefined ? 0 : score >= 85 ? 3 : score >= 65 ? 2 : 1)

const dayKey = (ts) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

export function streakOf(timestamps, now = Date.now()) {
  const days = new Set(timestamps.map(dayKey))
  const cursor = new Date(now)
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (days.has(dayKey(cursor))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

const BADGES = [
  { key: 'first_try', icon: 'bi-emoji-smile', color: '#F4B860', en: ['First try', 'Do your first exercise'], ar: ['أول محاولة', 'قم بأول تمرين'] },
  { key: 'first_step', icon: 'bi-flag-fill', color: '#4FD1A5', en: ['Step finished', 'Finish one step'], ar: ['خطوة مكتملة', 'أنهِ خطوة واحدة'] },
  { key: 'three_stars', icon: 'bi-stars', color: '#7C5CFF', en: ['Super star', 'Get 3 stars in an exercise'], ar: ['نجم رائع', 'احصل على 3 نجوم في تمرين'] },
  { key: 'streak_3', icon: 'bi-fire', color: '#E76F51', en: ['3 days in a row', 'Practise 3 days in a row'], ar: ['3 أيام متتالية', 'تدرّب 3 أيام متتالية'] },
  { key: 'ten_tries', icon: 'bi-mic-fill', color: '#5BB4F0', en: ['10 tries', 'Try 10 times'], ar: ['10 محاولات', 'حاول 10 مرات'] },
  { key: 'sound_master', icon: 'bi-trophy-fill', color: '#F4B860', en: ['Sound master', 'Finish every step of a sound'], ar: ['بطل الحرف', 'أنهِ كل خطوات حرف'] },
]

export function rewardsOf(items, now = Date.now()) {
  const stars = {}
  for (const i of items) stars[i.id] = i.count ? starsFor(i.best) : 0

  const times = items.flatMap((i) => i.attempts.map((a) => new Date(a.at).getTime()))
  const completed = items.filter((i) => i.status === 'completed').length

  const bySound = {}
  for (const i of items) (bySound[i.sound] ||= []).push(i)
  const soundMaster = Object.values(bySound).some((list) => list.every((i) => i.status === 'completed'))

  const streak = streakOf(times, now)
  const earned = {
    first_try: times.length >= 1,
    first_step: completed >= 1,
    three_stars: Object.values(stars).some((s) => s === 3),
    streak_3: streak >= 3,
    ten_tries: times.length >= 10,
    sound_master: soundMaster,
  }

  return {
    stars,
    totalStars: Object.values(stars).reduce((a, b) => a + b, 0),
    maxStars: items.length * 3,
    attempts: times.length,
    completed,
    streak,
    badges: BADGES.map((b) => ({ key: b.key, icon: b.icon, color: b.color, en: b.en, ar: b.ar, earned: earned[b.key] })),
    earnedCount: Object.values(earned).filter(Boolean).length,
  }
}
