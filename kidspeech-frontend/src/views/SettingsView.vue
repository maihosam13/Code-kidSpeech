<script setup>
import { computed, reactive, ref, watch } from 'vue'
import AppLayout from '../layouts/AppLayout.vue'
import { api } from '../api'
import { useSessionStore } from '../stores/session'

const session = useSessionStore()
const isTherapist = computed(() => session.role === 'therapist')
const prefs = computed(() => session.user?.prefs || {})

const allSections = [
  { key: 'profile', label: 'My Profile', icon: 'bi-person' },
  { key: 'children', label: 'My Children', icon: 'bi-people', parentOnly: true },
  { key: 'therapist', label: 'My Therapist', icon: 'bi-person-heart', parentOnly: true },
  { key: 'notifications', label: 'Notifications', icon: 'bi-bell' },
  { key: 'language', label: 'Language', icon: 'bi-translate' },
  { key: 'help', label: 'Help & Support', icon: 'bi-question-circle' },
]
const sections = computed(() => allSections.filter((s) => !s.parentOnly || !isTherapist.value))
const section = ref('profile')

//profile + password
const editing = ref(false)
const saving = ref(false)
const form = reactive({ name: '', email: '', childName: '', childAge: 5, specialty: '', bio: '' })
const pw = reactive({ current: '', next: '', confirm: '' })
const show = reactive({ current: false, next: false, confirm: false })
const error = ref('')
const success = ref('')

function fillForm() {
  form.name = session.user?.name || ''
  form.email = session.user?.email || ''
  form.childName = session.child?.name || ''
  form.childAge = session.child?.age ?? 5
  form.specialty = session.user?.profile?.specialty || ''
  form.bio = session.user?.profile?.bio || ''
}
fillForm()
watch(editing, (on) => {
  if (!on) fillForm()
})

function startEdit() {
  success.value = ''
  error.value = ''
  editing.value = true
}

async function save() {
  error.value = ''
  success.value = ''

  // 1) check everything first, so nothing is half-saved
  if (editing.value) {
    if (!form.name.trim()) return (error.value = 'Please enter your name.')
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return (error.value = 'Please enter a valid email address.')
    if (!isTherapist.value) {
      if (!form.childName.trim()) return (error.value = "Please enter your child's name.")
      const age = Number(form.childAge)
      if (!Number.isInteger(age) || age < 3 || age > 10) return (error.value = "Please enter an age between 3 and 10.")
    }
  }
  const wantsPassword = pw.current || pw.next || pw.confirm
  if (wantsPassword) {
    if (!pw.current) return (error.value = 'Please enter your current password.')
    if (pw.next.length < 6) return (error.value = 'The new password must be at least 6 characters.')
    if (pw.next !== pw.confirm) return (error.value = 'The new passwords do not match.')
  }
  if (!editing.value && !wantsPassword) return (success.value = 'Nothing to save.')

  // 2) save to the backend
  saving.value = true
  try {
    if (editing.value) {
      await session.saveProfile({
        name: form.name,
        email: form.email,
        ...(isTherapist.value ? { profile: { specialty: form.specialty, bio: form.bio } } : {}),
      })
      if (!isTherapist.value) await session.saveChild({ name: form.childName, age: Number(form.childAge) })
      editing.value = false
    }
    if (wantsPassword) {
      await session.changePassword(pw.current, pw.next)
      pw.current = pw.next = pw.confirm = ''
    }
    success.value = 'Your changes have been saved.'
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}

// notifications + language (saved on the server as soon as you change them) 
const prefMsg = ref('')
const langMsg = ref('')

async function setPref(key, value) {
  prefMsg.value = ''
  try {
    await session.saveProfile({ prefs: { [key]: value } })
    prefMsg.value = 'Saved.'
  } catch (e) {
    prefMsg.value = e.message
  }
}

async function setLang(lang) {
  langMsg.value = ''
  try {
    await session.saveProfile({ language: lang })
    langMsg.value = 'Saved. Exercises, videos and recordings now use the chosen language.'
  } catch (e) {
    langMsg.value = e.message
  }
}

// my children (mothers)
const kids = reactive({
  busy: false, error: '', msg: '',
  form: { name: '', age: 5, language: session.user?.language || 'en', observedDifficulties: '' },
  edit: { language: 'en', observedDifficulties: '' },
})
function fillKidEdit() {
  kids.edit.language = session.child?.language || 'en'
  kids.edit.observedDifficulties = session.child?.observedDifficulties || ''
}
fillKidEdit()
watch(() => session.child?.id, fillKidEdit)

async function saveKidEdit() {
  kids.busy = true
  kids.error = ''
  kids.msg = ''
  try {
    await session.saveChild({ language: kids.edit.language, observedDifficulties: kids.edit.observedDifficulties })
    kids.msg = 'Saved.'
  } catch (e) {
    kids.error = e.message
  } finally {
    kids.busy = false
  }
}

async function addKid() {
  kids.error = ''
  kids.msg = ''
  const f = kids.form
  const age = Number(f.age)
  if (!f.name.trim()) return (kids.error = "Please enter the child's name.")
  if (!Number.isInteger(age) || age < 3 || age > 10) return (kids.error = 'Please enter an age between 3 and 10.')
  kids.busy = true
  try {
    await session.addChild(
      { name: f.name.trim(), age, language: f.language, observedDifficulties: f.observedDifficulties.trim() },
      false
    )
    kids.msg = `${f.name.trim()} was added. Use "Switch to" to see her page.`
    f.name = ''
    f.observedDifficulties = ''
  } catch (e) {
    kids.error = e.message
  } finally {
    kids.busy = false
  }
}

// my therapist (mothers)
const link = reactive({ loading: false, busy: false, error: '', msg: '', therapist: null, pending: null, list: [], q: '' })
let searchTimer = null

async function loadLink() {
  if (isTherapist.value || !session.child) return
  link.loading = true
  link.error = ''
  try {
    const [d, reqs] = await Promise.all([api.child(session.child.id), api.therapistRequests('pending')])
    link.therapist = d.child.therapist
    link.pending = reqs.requests.find((r) => r.child.id === session.child.id) || null
    link.list = !link.therapist && !link.pending ? (await api.therapists(link.q)).therapists : []
  } catch (e) {
    link.error = e.message
  } finally {
    link.loading = false
  }
}
watch(section, (s) => {
  if (s === 'therapist') loadLink()
})

function searchTherapists() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(loadLink, 300)
}

async function linkAction(fn, okMessage) {
  link.busy = true
  link.error = ''
  link.msg = ''
  try {
    await fn()
    link.msg = okMessage
    await loadLink()
  } catch (e) {
    link.error = e.message
  } finally {
    link.busy = false
  }
}
const requestTherapist = (t) =>
  linkAction(() => api.requestTherapist(session.child.id, t.id), 'Request sent. You will be notified when the therapist answers.')
const cancelRequest = () => linkAction(() => api.answerRequest(link.pending.id, 'cancel'), 'Request cancelled.')
const endLink = () => {
  if (confirm('End the link with this therapist? She will no longer see your child.')) {
    linkAction(() => api.answerRequest(link.therapist.linkId, 'end'), 'The link was ended.')
  }
}

// help
const faqs = [
  {
    q: 'How is my child’s score calculated?',
    a: 'Your child’s recording is compared with a reference recording of the correct sound. The score shows how similar the two are. It is a practice guide, not a diagnosis.',
  },
  {
    q: 'When does the next step unlock?',
    a: 'A step is completed after several attempts, when the average of the latest attempts is good enough. One lucky attempt is never enough.',
  },
  {
    q: 'The microphone does not work. What should I do?',
    a: 'Allow microphone access when the browser asks, and make sure no other app is using the microphone. If it still does not work, try another browser.',
  },
]
const openFaq = ref(0)

const boySrc = '/images/boy.png'
const boyOk = ref(true)
</script>

<template>
  <AppLayout>
    <h1 class="fw-bold mb-4">Settings</h1>

    <div class="settings-card">
      <!-- Menu -->
      <aside class="menu">
        <nav class="menu-list">
          <button
            v-for="s in sections"
            :key="s.key"
            type="button"
            class="menu-item"
            :class="{ active: section === s.key }"
            @click="section = s.key"
          >
            <i class="bi" :class="s.icon"></i>
            <span>{{ s.label }}</span>
          </button>
        </nav>

        <div class="thanks d-none d-lg-flex">
          <div class="bubble">Thank you for being here!</div>
          <img v-if="boyOk" :src="boySrc" alt="Mascot" class="thanks-img" @error="boyOk = false" />
          <span v-else class="thanks-emoji">🧒</span>
        </div>
      </aside>

      <!-- Content -->
      <section class="content">
        <!-- My Profile -->
        <div v-if="section === 'profile'">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h5 class="fw-bold mb-0">My Profile</h5>
            <button v-if="!editing" type="button" class="btn btn-ks-outline btn-sm px-3" @click="startEdit">
              <i class="bi bi-pencil me-1"></i> Edit
            </button>
            <button v-else type="button" class="btn btn-sm text-muted" @click="editing = false">Cancel</button>
          </div>

          <div class="d-flex align-items-center gap-3 mb-3">
            <span class="avatar">{{ (session.user?.name || '?').replace(/^Dr\.?\s*/i, '').charAt(0).toUpperCase() }}</span>
            <div>
              <div class="fw-bold">{{ session.user?.name }}</div>
              <div class="small text-muted">{{ session.user?.email }}</div>
            </div>
          </div>

          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label ks-label" for="name">Full name</label>
              <input id="name" v-model="form.name" class="form-control ks-input" :disabled="!editing" />
            </div>
            <div class="col-md-6">
              <label class="form-label ks-label" for="email">Email</label>
              <input id="email" v-model="form.email" type="email" class="form-control ks-input" :disabled="!editing" />
            </div>

            <template v-if="!isTherapist">
              <div class="col-md-6">
                <label class="form-label ks-label" for="childName">Child's name</label>
                <input id="childName" v-model="form.childName" class="form-control ks-input" :disabled="!editing" />
              </div>
              <div class="col-md-6">
                <label class="form-label ks-label" for="childAge">Child's age</label>
                <input
                  id="childAge"
                  v-model="form.childAge"
                  type="number"
                  min="3"
                  max="10"
                  class="form-control ks-input"
                  :disabled="!editing"
                />
              </div>
            </template>
            <template v-else>
              <div class="col-md-6">
                <label class="form-label ks-label" for="specialty">Specialty</label>
                <input id="specialty" v-model="form.specialty" class="form-control ks-input" maxlength="100" :disabled="!editing" placeholder="e.g. Speech and language therapy" />
              </div>
              <div class="col-12">
                <label class="form-label ks-label" for="bio">About you (mothers see this)</label>
                <textarea id="bio" v-model="form.bio" rows="3" maxlength="500" class="form-control ks-input" :disabled="!editing"></textarea>
              </div>
            </template>
          </div>

          <hr class="my-4" />

          <h6 class="fw-bold mb-3">Change Password</h6>
          <div class="row g-3">
            <div v-for="f in [
              { key: 'current', label: 'Current password', ph: 'Enter current password' },
              { key: 'next', label: 'New password', ph: 'Enter new password' },
              { key: 'confirm', label: 'Confirm new password', ph: 'Confirm new password' },
            ]" :key="f.key" class="col-md-4">
              <label class="form-label ks-label" :for="'pw-' + f.key">{{ f.label }}</label>
              <div class="position-relative">
                <input
                  :id="'pw-' + f.key"
                  v-model="pw[f.key]"
                  :type="show[f.key] ? 'text' : 'password'"
                  class="form-control ks-input pe-5"
                  :placeholder="f.ph"
                  autocomplete="new-password"
                />
                <button type="button" class="eye-btn" aria-label="Show or hide password" @click="show[f.key] = !show[f.key]">
                  <i class="bi" :class="show[f.key] ? 'bi-eye-slash' : 'bi-eye'"></i>
                </button>
              </div>
            </div>
          </div>

          <p v-if="error" class="text-danger small fw-bold mt-3 mb-0">{{ error }}</p>
          <p v-if="success" class="text-success small fw-bold mt-3 mb-0">{{ success }}</p>

          <button type="button" class="btn btn-ks px-4 mt-3" :disabled="saving" @click="save">
            {{ saving ? 'Saving...' : 'Save Changes' }}
          </button>
        </div>

        <!-- My Children (mothers) -->
        <div v-else-if="section === 'children'">
          <h5 class="fw-bold mb-3">My Children</h5>
          <div v-for="c in session.children" :key="c.id" class="therapist-row">
            <span class="avatar">{{ c.name.charAt(0).toUpperCase() }}</span>
            <div class="flex-grow-1">
              <div class="fw-bold" dir="auto">{{ c.name }}</div>
              <div class="small text-muted">{{ c.age }} years · {{ c.language === 'ar' ? 'Arabic' : 'English' }}</div>
            </div>
            <span v-if="c.id === session.child?.id" class="badge text-bg-primary">On screen</span>
            <button v-else type="button" class="btn btn-ks-outline btn-sm" @click="session.selectChild(c.id)">Switch to</button>
          </div>

          <h6 class="fw-bold mt-4 mb-2" dir="auto">{{ session.child?.name }}: training language and notes</h6>
          <div class="row g-3">
            <div class="col-md-4">
              <label class="form-label ks-label" for="kLang">Training language</label>
              <select id="kLang" v-model="kids.edit.language" class="form-select ks-input">
                <option value="en">English</option>
                <option value="ar">العربية (Arabic)</option>
              </select>
            </div>
            <div class="col-md-8">
              <label class="form-label ks-label" for="kNotes">What you noticed (optional)</label>
              <textarea id="kNotes" v-model="kids.edit.observedDifficulties" rows="2" maxlength="500" class="form-control ks-input" dir="auto"></textarea>
            </div>
          </div>
          <p class="tiny text-muted mt-2 mb-2">Changing the language shows the exercises of the other language (the therapist assigns them).</p>
          <button type="button" class="btn btn-ks btn-sm px-4" :disabled="kids.busy" @click="saveKidEdit">Save</button>

          <h6 class="fw-bold mt-4 mb-2">Add another child</h6>
          <div class="row g-3">
            <div class="col-md-5">
              <label class="form-label ks-label" for="nName">Name</label>
              <input id="nName" v-model="kids.form.name" class="form-control ks-input" dir="auto" maxlength="60" />
            </div>
            <div class="col-md-3">
              <label class="form-label ks-label" for="nAge">Age (3 to 10)</label>
              <input id="nAge" v-model="kids.form.age" type="number" min="3" max="10" class="form-control ks-input" />
            </div>
            <div class="col-md-4">
              <label class="form-label ks-label" for="nLang">Training language</label>
              <select id="nLang" v-model="kids.form.language" class="form-select ks-input">
                <option value="en">English</option>
                <option value="ar">العربية (Arabic)</option>
              </select>
            </div>
            <div class="col-12">
              <label class="form-label ks-label" for="nNotes">What you noticed (optional)</label>
              <textarea id="nNotes" v-model="kids.form.observedDifficulties" rows="2" maxlength="500" class="form-control ks-input" dir="auto"></textarea>
            </div>
          </div>
          <button type="button" class="btn btn-ks-outline btn-sm px-4 mt-3" :disabled="kids.busy" @click="addKid">Add child</button>

          <p v-if="kids.error" class="small text-danger fw-bold mt-3 mb-0">{{ kids.error }}</p>
          <p v-if="kids.msg" class="small text-success fw-bold mt-3 mb-0">{{ kids.msg }}</p>
        </div>

        <!-- My Therapist (mothers) -->
        <div v-else-if="section === 'therapist'">
          <h5 class="fw-bold mb-3">My Therapist</h5>
          <p v-if="link.loading" class="small text-muted">Loading...</p>
          <p v-if="link.error" class="small text-danger fw-bold">{{ link.error }}</p>

          <div v-if="link.therapist" class="soft-box">
            <div class="d-flex align-items-center gap-3">
              <span class="avatar">{{ link.therapist.name.replace(/^Dr\.?\s*/i, '').charAt(0).toUpperCase() }}</span>
              <div class="flex-grow-1">
                <div class="fw-bold">{{ link.therapist.name }}</div>
                <div class="small text-muted">{{ link.therapist.specialty || 'Speech therapist' }}</div>
              </div>
              <button type="button" class="btn btn-ks-outline btn-sm" :disabled="link.busy" @click="endLink">End link</button>
            </div>
            <p class="small text-success fw-bold mt-3 mb-0">{{ session.child?.name }} is followed by this therapist.</p>
          </div>

          <div v-else-if="link.pending" class="soft-box">
            <p class="fw-bold mb-1">Request sent to {{ link.pending.therapist.name }}</p>
            <p class="small text-muted mb-3">Waiting for the therapist to accept.</p>
            <button type="button" class="btn btn-ks-outline btn-sm" :disabled="link.busy" @click="cancelRequest">Cancel request</button>
          </div>

          <div v-else-if="!link.loading">
            <p class="small text-muted">
              Choose a speech therapist to follow {{ session.child?.name }}. She will see the progress and assign the exercises.
            </p>
            <div class="search mb-3">
              <i class="bi bi-search"></i>
              <input v-model="link.q" type="text" placeholder="Search by name" aria-label="Search therapists" @input="searchTherapists" />
            </div>
            <p v-if="!link.list.length" class="small text-muted">No therapists found.</p>
            <div v-for="t in link.list" :key="t.id" class="therapist-row">
              <span class="avatar">{{ t.name.replace(/^Dr\.?\s*/i, '').charAt(0).toUpperCase() }}</span>
              <div class="flex-grow-1">
                <div class="fw-bold">{{ t.name }}</div>
                <div class="small text-muted">{{ t.specialty || 'Speech therapist' }}</div>
                <div v-if="t.bio" class="small text-muted">{{ t.bio }}</div>
              </div>
              <button type="button" class="btn btn-ks btn-sm px-3" :disabled="link.busy" @click="requestTherapist(t)">Send request</button>
            </div>
          </div>
          <p v-if="link.msg" class="small fw-bold text-success mt-3 mb-0">{{ link.msg }}</p>
        </div>

        <!-- Notifications -->
        <div v-else-if="section === 'notifications'">
          <h5 class="fw-bold mb-3">Notifications</h5>
          <label class="switch-row">
            <span>
              <span class="fw-bold d-block">New messages</span>
              <span class="small text-muted">When {{ isTherapist ? 'a parent' : 'the therapist' }} sends you a message.</span>
            </span>
            <input
              :checked="prefs.notifyMessages"
              type="checkbox"
              class="form-check-input"
              @change="setPref('notifyMessages', $event.target.checked)"
            />
          </label>
          <label class="switch-row">
            <span>
              <span class="fw-bold d-block">Exercise reminders</span>
              <span class="small text-muted">A friendly reminder to practice.</span>
            </span>
            <input
              :checked="prefs.notifyReminders"
              type="checkbox"
              class="form-check-input"
              @change="setPref('notifyReminders', $event.target.checked)"
            />
          </label>
          <label class="switch-row">
            <span>
              <span class="fw-bold d-block">Weekly progress report</span>
              <span class="small text-muted">A short summary every week.</span>
            </span>
            <input
              :checked="prefs.notifyReports"
              type="checkbox"
              class="form-check-input"
              @change="setPref('notifyReports', $event.target.checked)"
            />
          </label>
          <p class="tiny text-muted mt-3 mb-0">Your choices are saved automatically. {{ prefMsg }}</p>
        </div>

        <!-- Language -->
        <div v-else-if="section === 'language'">
          <h5 class="fw-bold mb-3">Language</h5>
          <label class="switch-row">
            <span class="fw-bold">English</span>
            <input :checked="session.user?.language === 'en'" type="radio" name="lang" class="form-check-input" @change="setLang('en')" />
          </label>
          <label class="switch-row">
            <span class="fw-bold">العربية (Arabic)</span>
            <input :checked="session.user?.language === 'ar'" type="radio" name="lang" class="form-check-input" @change="setLang('ar')" />
          </label>
          <p class="tiny text-muted mt-3 mb-0">
            {{ langMsg || 'The exercises, videos and reference recordings follow this language. The full Arabic screens are coming soon.' }}
          </p>
        </div>

        <!-- Help -->
        <div v-else>
          <h5 class="fw-bold mb-3">Help &amp; Support</h5>
          <div v-for="(f, i) in faqs" :key="f.q" class="faq">
            <button type="button" class="faq-q" @click="openFaq = openFaq === i ? -1 : i">
              <span>{{ f.q }}</span>
              <i class="bi" :class="openFaq === i ? 'bi-chevron-up' : 'bi-chevron-down'"></i>
            </button>
            <p v-if="openFaq === i" class="faq-a">{{ f.a }}</p>
          </div>
          <p class="small mt-3 mb-0">
            Still need help? Write to us at
            <a href="mailto:support@kidspeech.example" class="fw-bold text-ks text-decoration-none">support@kidspeech.example</a>
          </p>
        </div>
      </section>
    </div>
  </AppLayout>
</template>

<style scoped>
.settings-card {
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: var(--ks-radius-lg);
  box-shadow: var(--ks-shadow);
  overflow: hidden;
}
@media (min-width: 992px) {
  .settings-card { flex-direction: row; min-height: 520px; }
}

.menu {
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid var(--ks-border);
}
@media (min-width: 992px) {
  .menu { width: 250px; flex-shrink: 0; border-bottom: none; border-right: 1px solid var(--ks-border); justify-content: space-between; }
}
.menu-list { display: flex; gap: 0.3rem; padding: 0.8rem; overflow-x: auto; }
@media (min-width: 992px) {
  .menu-list { flex-direction: column; overflow: visible; }
}
.menu-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  white-space: nowrap;
  background: transparent;
  border: none;
  border-radius: 12px;
  padding: 0.65rem 0.9rem;
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--ks-muted);
  text-align: left;
}
.menu-item:hover { background: var(--ks-bg); }
.menu-item.active { background: var(--ks-soft); color: var(--ks-primary); }

.thanks { position: relative; align-items: flex-end; padding: 1rem; min-height: 150px; }
.thanks-img { height: 120px; }
.thanks-emoji { font-size: 4rem; }
.bubble {
  position: absolute;
  top: 0.3rem;
  right: 0.8rem;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-weight: 800;
  font-size: 0.75rem;
  padding: 0.4rem 0.8rem;
  border-radius: 14px;
  max-width: 150px;
}

.content { flex: 1; padding: 1.5rem; }
.avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-weight: 800;
  font-size: 1.4rem;
  display: grid;
  place-items: center;
}

.ks-label { font-weight: 700; font-size: 0.85rem; }
.ks-input {
  border-radius: 12px;
  padding: 0.6rem 0.9rem;
  border: 1.5px solid var(--ks-border);
  font-size: 0.9rem;
}
.ks-input:focus { border-color: var(--ks-primary); box-shadow: 0 0 0 3px rgba(124, 92, 255, 0.15); }
.ks-input:disabled { background: var(--ks-bg); color: var(--ks-muted); }
.eye-btn {
  position: absolute;
  top: 50%;
  right: 0.75rem;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: var(--ks-muted);
}
.tiny { font-size: 0.75rem; }

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.9rem 0;
  border-bottom: 1px solid var(--ks-border);
  cursor: pointer;
}
.form-check-input { width: 1.2rem; height: 1.2rem; flex-shrink: 0; }
.form-check-input:checked { background-color: var(--ks-primary); border-color: var(--ks-primary); }

.faq { border-bottom: 1px solid var(--ks-border); }
.faq-q {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  background: none;
  border: none;
  padding: 0.9rem 0;
  font-weight: 700;
  font-size: 0.9rem;
  text-align: left;
}
.soft-box { background: var(--ks-soft); border-radius: var(--ks-radius); padding: 1.1rem; }
.therapist-row { display: flex; align-items: center; gap: 0.9rem; padding: 0.8rem 0; border-bottom: 1px solid var(--ks-border); }
.search { display: flex; align-items: center; gap: 0.5rem; border: 1.5px solid var(--ks-border); border-radius: 999px; padding: 0.3rem 0.9rem; color: var(--ks-muted); }
.search input { border: none; outline: none; background: transparent; font-size: 0.85rem; flex: 1; }
.faq-a { font-size: 0.85rem; color: var(--ks-muted); padding-bottom: 0.9rem; margin: 0; }
</style>
