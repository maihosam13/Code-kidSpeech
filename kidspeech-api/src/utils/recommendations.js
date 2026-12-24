import { isLowStreak } from './progressLogic.js'

// Rule-based suggestions (NOT machine learning, NOT a replacement for the therapist).
// Every rule is simple and explainable. Texts are given in both languages.
export const DISCLAIMER = {
  en: 'These are automatic rule-based suggestions. They do not replace the decisions of the speech therapist.',
  ar: 'هذه اقتراحات آلية تعتمد على قواعد واضحة، ولا تغني عن قرارات أخصائي التخاطب.',
}

const DAY = 24 * 60 * 60 * 1000

// child: { age }, items: output of buildItems, lastActivity: Date | string | null
export function buildRecommendations({ child, items, lastActivity = null, now = Date.now() }) {
  const recs = []
  const add = (r) => recs.push(r)

  if (!items.length) {
    add({
      type: 'no_exercises',
      text: {
        en: 'No exercises are assigned yet. Link a therapist and ask them to assign exercises.',
        ar: 'لا توجد تمارين مخصصة بعد. اربطي الطفل بأخصائي واطلبي منه تخصيص تمارين.',
      },
    })
    return { recommendations: recs, disclaimer: DISCLAIMER }
  }

  // 1) a step that needs the therapist's attention
  for (const it of items) {
    if (it.status === 'completed') continue
    const scores = it.attempts.map((a) => a.score)
    if (isLowStreak(scores)) {
      add({
        type: 'struggling',
        exerciseId: it.id,
        flagTherapist: true,
        text: {
          en: `Recent attempts on "${it.title}" were low. Watch the video again, practice slowly, and tell the therapist.`,
          ar: `نتائج آخر المحاولات في "${it.title}" منخفضة. شاهدوا الفيديو مرة أخرى وتدربوا ببطء وأخبروا الأخصائي.`,
        },
      })
    }
  }

  // 2) continue the step that is already started, otherwise the next open step
  const started = items.find((i) => i.status === 'pending' && i.count > 0)
  const next = started || items.find((i) => i.status === 'pending')
  if (next) {
    const left = Math.max(next.criteria.minAttempts - next.count, 0)
    add({
      type: started ? 'continue' : 'next_step',
      exerciseId: next.id,
      text: started
        ? {
            en: `Continue "${next.title}"${left ? `: about ${left} more ${left === 1 ? 'try' : 'tries'} to finish it` : ''}.`,
            ar: `أكملوا "${next.title}"${left ? `: تبقى حوالي ${left} محاولات لإنهائه` : ''}.`,
          }
        : {
            en: `Start the next step: "${next.title}".`,
            ar: `ابدأوا الخطوة التالية: "${next.title}".`,
          },
    })
  } else if (items.every((i) => i.status === 'completed')) {
    add({
      type: 'all_done',
      text: {
        en: 'All assigned steps are completed. Ask the therapist for the next level.',
        ar: 'تم إنهاء كل الخطوات المخصصة. اطلبوا من الأخصائي المستوى التالي.',
      },
    })
  }

  // 3) a gentle reminder after some days without practice
  const last = lastActivity ? new Date(lastActivity).getTime() : null
  if (next && (last === null || now - last >= 3 * DAY)) {
    add({
      type: 'inactive',
      text: {
        en: 'A short daily practice works better than a long one once in a while.',
        ar: 'تدريب قصير كل يوم أفضل من تدريب طويل مرة كل فترة.',
      },
    })
  }

  // 4) session length by age
  const age = Number(child?.age) || 0
  recs.push(
    age && age <= 4
      ? {
          type: 'session_length',
          text: {
            en: 'At this age, one exercise of about 5 minutes per session is enough.',
            ar: 'في هذا العمر يكفي تمرين واحد لمدة 5 دقائق تقريبًا في كل جلسة.',
          },
        }
      : {
          type: 'session_length',
          text: {
            en: 'One or two exercises (up to about 10 minutes) per session is a good amount.',
            ar: 'تمرين أو اثنان (حتى 10 دقائق تقريبًا) في الجلسة مقدار مناسب.',
          },
        }
  )

  return { recommendations: recs.slice(0, 5), disclaimer: DISCLAIMER }
}
