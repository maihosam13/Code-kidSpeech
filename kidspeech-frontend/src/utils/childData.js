

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

export function relativeDay(ts) {
  if (!ts) return 'No activity yet'
  const d = new Date(ts)
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000)
  if (days <= 0) return 'Today, ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

export function isToday(ts) {
  return !!ts && new Date(ts).toDateString() === new Date().toDateString()
}

export function attemptsOf(items) {
  return items
    .flatMap((e) =>
      e.attempts.map((a) => ({
        score: a.score,
        at: new Date(a.at).getTime(),
        exerciseId: e.id,
        title: e.title,
        color: e.color,
        sound: e.sound,
      }))
    )
    .sort((a, b) => b.at - a.at)
}

export function summaryOf(data) {
  const items = data?.items || []
  const last = data?.lastActivity ? new Date(data.lastActivity).getTime() : null
  return {
    items,
    attempts: attemptsOf(items),
    progress: data?.progress ?? 0,
    lastActive: relativeDay(last),
    activeToday: isToday(last),
  }
}

export function focusOf(items) {
  const current = items.find((e) => e.status === 'pending')
  if (current) return current.title
  return items.length ? 'All steps completed 🎉' : 'No exercises assigned yet'
}

export function goalsOf(child, items) {
  return (child?.sounds || []).map((sound) => {
    const list = items.filter((e) => e.sound === sound)
    const done = list.length > 0 && list.every((e) => e.status === 'completed')
    return { label: `Pronunciation of ${list[0]?.soundLabel || sound}`, status: done ? 'done' : 'progress' }
  })
}

export function recentOf(attempts) {
  return attempts.slice(0, 3).map((a) => ({
    title: a.title,
    when: relativeDay(a.at),
    score: a.score,
    color: a.color,
    icon: 'bi-mic',
  }))
}

const avg = (arr) => (arr.length ? Math.round(arr.reduce((x, y) => x + y, 0) / arr.length) : null)


export function soundStatsOf(child, items, attempts) {
  return (child?.sounds || []).map((sound) => {
    const scores = attempts
      .filter((a) => a.sound === sound)
      .sort((a, b) => a.at - b.at)
      .map((a) => a.score)
    return {
      sound,
      label: items.find((e) => e.sound === sound)?.soundLabel || sound,
      before: scores.length > 3 ? avg(scores.slice(0, 3)) : null,
      now: avg(scores.slice(-3)),
    }
  })
}

export function achievementsOf(items, attempts) {
  const done = items.filter((e) => e.status === 'completed').length
  const list = []
  if (done) list.push({ icon: 'bi-check2-circle', text: `Completed ${done} ${done === 1 ? 'step' : 'steps'}`, color: '#4FD1A5' })
  if (attempts.length) {
    list.push({ icon: 'bi-mic', text: `${attempts.length} practice attempts`, color: '#7C5CFF' })
    list.push({ icon: 'bi-trophy', text: `Best score ${Math.max(...attempts.map((a) => a.score))}%`, color: '#F4B860' })
  }
  if (!list.length) list.push({ icon: 'bi-stars', text: 'Start your first exercise!', color: '#F4B860' })
  return list
}
