import { Notification } from '../models/Notification.js'
import { User } from '../models/User.js'

// Texts in both languages: the notification is written in the language of the person who receives it.
const TEXT = {
  link_request: {
    en: (d) => ({ title: 'New link request', body: `${d.parentName} asked to link ${d.childName} to you.` }),
    ar: (d) => ({ title: 'طلب ربط جديد', body: `${d.parentName} طلبت ربط الطفل ${d.childName} بك.` }),
  },
  link_accepted: {
    en: (d) => ({ title: 'Request accepted', body: `${d.therapistName} accepted to follow ${d.childName}.` }),
    ar: (d) => ({ title: 'تم قبول الطلب', body: `وافق ${d.therapistName} على متابعة ${d.childName}.` }),
  },
  link_rejected: {
    en: (d) => ({ title: 'Request declined', body: `${d.therapistName} could not follow ${d.childName}.` }),
    ar: (d) => ({ title: 'تم رفض الطلب', body: `تعذر على ${d.therapistName} متابعة ${d.childName}.` }),
  },
  link_ended: {
    en: (d) => ({ title: 'Link ended', body: `The link for ${d.childName} was ended.` }),
    ar: (d) => ({ title: 'تم إنهاء الربط', body: `تم إنهاء الربط الخاص بـ ${d.childName}.` }),
  },
  exercise_assigned: {
    en: (d) => ({ title: 'New exercises', body: `${d.count} new ${d.count === 1 ? 'exercise was' : 'exercises were'} assigned to ${d.childName}.` }),
    ar: (d) => ({ title: 'تمارين جديدة', body: `تم تخصيص ${d.count} من التمارين الجديدة للطفل ${d.childName}.` }),
  },
  exercise_updated: {
    en: (d) => ({ title: 'Exercise update', body: `"${d.title}" is no longer available for ${d.childName}.` }),
    ar: (d) => ({ title: 'تحديث على تمرين', body: `التمرين "${d.title}" لم يعد متاحًا للطفل ${d.childName}.` }),
  },
  new_message: {
    en: (d) => ({ title: 'New message', body: `${d.fromName} sent you a message about ${d.childName}.` }),
    ar: (d) => ({ title: 'رسالة جديدة', body: `أرسل ${d.fromName} رسالة بخصوص ${d.childName}.` }),
  },
  step_completed: {
    en: (d) => ({ title: 'Step completed', body: `${d.childName} completed "${d.title}".` }),
    ar: (d) => ({ title: 'تم إنهاء خطوة', body: `أنهى ${d.childName} التمرين "${d.title}".` }),
  },
  needs_attention: {
    en: (d) => ({ title: 'Needs your attention', body: `${d.childName} scored low several times in "${d.title}".` }),
    ar: (d) => ({ title: 'يحتاج متابعتك', body: `حصل ${d.childName} على نتائج منخفضة عدة مرات في "${d.title}".` }),
  },
}

// pref: the name of a notification preference the person can switch off (notifyMessages...)
export async function notify({ userId, type, data = {}, pref }) {
  const user = await User.findById(userId).select('language prefs isActive')
  if (!user || user.isActive === false) return null
  if (pref && user.prefs?.[pref] === false) return null

  const make = (TEXT[type]?.[user.language] || TEXT[type]?.en)
  if (!make) return null
  const { title, body } = make(data)
  return Notification.create({ user: userId, type, title, body, data })
}

// A failed notification must never break the real action
export const safeNotify = (args) =>
  notify(args).catch((err) => console.error('Could not create a notification:', err.message))
