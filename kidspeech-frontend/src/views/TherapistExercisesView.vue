<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import ReferencePanel from '../components/common/ReferencePanel.vue'
import { api } from '../api'

const list = ref(null)
const error = ref('')
const filterLang = ref('')
const notice = ref('')
const noticeError = ref(false)

async function reload() {
  error.value = ''
  try {
    list.value = (await api.exerciseList(filterLang.value ? { lang: filterLang.value } : {})).exercises
  } catch (e) {
    error.value = e.message
  }
}
onMounted(reload)

// grouped by language and sound
const groups = computed(() => {
  const map = {}
  for (const e of list.value || []) {
    const k = `${e.lang}|${e.sound}`
    ;(map[k] ||= { key: k, lang: e.lang, sound: e.sound, label: e.soundLabel, list: [] }).list.push(e)
  }
  return Object.values(map)
})

function say(message, isError = false) {
  notice.value = message
  noticeError.value = isError
}

// create / edit 
const editing = ref(null) // null | 'new' | an exercise id
const editorEl = ref(null)
const saving = ref(false)
const formError = ref('')
const formWarning = ref('')
const advanced = ref(false)

const blank = () => ({
  lang: 'en', sound: '', soundLabel: '', key: '', level: 1, levelName: '', order: 1, difficulty: 'easy',
  title: '', desc: '', say: '', targetText: '', youtubeUrl: '', minAttempts: '', window: '', avgScore: '',
})
const form = reactive(blank())

function open(mode, e) {
  formError.value = ''
  formWarning.value = ''
  notice.value = ''
  Object.assign(form, blank())
  if (e) {
    Object.assign(form, {
      lang: e.lang, sound: e.sound, soundLabel: e.soundLabel, key: e.key, level: e.level, levelName: e.levelName || '',
      order: e.order, difficulty: e.difficulty, title: e.title, desc: e.desc || '', say: e.say || '',
      targetText: e.targetText || '', youtubeUrl: e.youtube?.url || '',
      minAttempts: e.criteria?.minAttempts ?? '', window: e.criteria?.window ?? '', avgScore: e.criteria?.avgScore ?? '',
    })
    advanced.value = e.criteria != null
  }
  editing.value = mode
  nextTick(() => editorEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
const startNew = () => open('new')
const startEdit = (e) => open(e.id, e)

function payload() {
  const p = {
    title: form.title.trim(),
    desc: form.desc.trim(),
    say: form.say.trim(),
    targetText: form.targetText.trim(),
    level: Number(form.level),
    levelName: form.levelName.trim(),
    order: Number(form.order),
    difficulty: form.difficulty,
    youtubeUrl: form.youtubeUrl.trim(), // "" removes the video
  }
  for (const k of ['minAttempts', 'window', 'avgScore']) {
    if (form[k] !== '' && form[k] !== null) p[k] = Number(form[k])
  }
  return p
}

async function save() {
  formError.value = ''
  formWarning.value = ''

  if (!form.title.trim()) return (formError.value = 'Please enter a title.')
  if (editing.value === 'new') {
    if (!form.sound.trim() || !form.soundLabel.trim()) return (formError.value = 'Please enter the sound (for example R) and how it is written (R or ر).')
  }
  if (!Number.isInteger(Number(form.level)) || !Number.isInteger(Number(form.order))) {
    return (formError.value = 'Level and order must be whole numbers.')
  }

  saving.value = true
  try {
    let res
    if (editing.value === 'new') {
      const key = form.key.trim() || `${form.sound.trim().toLowerCase()}-${form.order}`
      res = await api.createExercise({
        ...payload(), key, lang: form.lang, sound: form.sound.trim().toUpperCase(), soundLabel: form.soundLabel.trim(),
      })
    } else {
      res = await api.updateExercise(editing.value, payload())
    }
    say(editing.value === 'new' ? 'Exercise created. Now add its reference recording.' : 'Exercise saved.')
    formWarning.value = res.warning || ''
    if (!res.warning) editing.value = null
    await reload()
  } catch (e) {
    formError.value = e.message
  } finally {
    saving.value = false
  }
}

//  activate / delete 
async function toggleActive(e) {
  try {
    await api.updateExercise(e.id, { isActive: !e.isActive })
    say(e.isActive ? 'The exercise is hidden from children now. Mothers of children who had it were notified.' : 'The exercise is active again.')
    await reload()
  } catch (err) {
    say(err.message, true)
  }
}

async function remove(e) {
  if (!confirm(`Delete "${e.title}"? This cannot be undone.`)) return
  try {
    await api.deleteExercise(e.id)
    say('Exercise deleted.')
    await reload()
  } catch (err) {
    // an exercise with attempts belongs to the history of a child: switch it off instead
    say(err.code === 'has_attempts' ? 'This exercise has attempts in the history, so it cannot be deleted. Use "Hide" instead.' : err.message, true)
  }
}

// reference recordings
const refFor = ref(null) // the exercise whose recordings are open
const refPanel = ref(null)
function openRefs(e) {
  refFor.value = e
  nextTick(() => refPanel.value?.$el?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
</script>

<template>
  <AppLayout>
    <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
      <div>
        <h1 class="fw-bold mb-1">Exercise library</h1>
        <p class="text-muted mb-0">
          Create exercises, add the YouTube video and the clean reference recording, then assign them to your children from their page.
        </p>
      </div>
      <button type="button" class="btn btn-ks px-4" @click="startNew"><i class="bi bi-plus-lg me-1"></i> New exercise</button>
    </div>

    <p v-if="notice" class="small fw-bold" :class="noticeError ? 'text-danger' : 'text-success'">{{ notice }}</p>

    <!-- editor -->
    <div v-if="editing" ref="editorEl" class="ks-card mb-4">
      <h5 class="fw-bold mb-3">{{ editing === 'new' ? 'New exercise' : 'Edit exercise' }}</h5>
      <div class="row g-3">
        <template v-if="editing === 'new'">
          <div class="col-md-3">
            <label class="form-label small fw-bold" for="f-lang">Language</label>
            <select id="f-lang" v-model="form.lang" class="form-select">
              <option value="en">English</option>
              <option value="ar">العربية (Arabic)</option>
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-bold" for="f-sound">Sound (code)</label>
            <input id="f-sound" v-model="form.sound" class="form-control" maxlength="10" placeholder="R" />
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-bold" for="f-label">Written as</label>
            <input id="f-label" v-model="form.soundLabel" class="form-control" dir="auto" maxlength="10" placeholder="R or ر" />
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-bold" for="f-key">Key (optional)</label>
            <input id="f-key" v-model="form.key" class="form-control" maxlength="40" placeholder="r-1" />
          </div>
        </template>

        <div class="col-md-8">
          <label class="form-label small fw-bold" for="f-title">Title</label>
          <input id="f-title" v-model="form.title" class="form-control" dir="auto" maxlength="120" />
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-bold" for="f-diff">Difficulty</label>
          <select id="f-diff" v-model="form.difficulty" class="form-select">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div class="col-md-3">
          <label class="form-label small fw-bold" for="f-level">Level</label>
          <input id="f-level" v-model="form.level" type="number" min="1" max="20" class="form-control" />
        </div>
        <div class="col-md-5">
          <label class="form-label small fw-bold" for="f-lname">Level name</label>
          <input id="f-lname" v-model="form.levelName" class="form-control" dir="auto" maxlength="60" placeholder="Sound alone / Syllables / Words" />
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-bold" for="f-order">Order inside the sound</label>
          <input id="f-order" v-model="form.order" type="number" min="1" max="100" class="form-control" />
        </div>

        <div class="col-md-6">
          <label class="form-label small fw-bold" for="f-say">Shown to the child</label>
          <input id="f-say" v-model="form.say" class="form-control" dir="auto" maxlength="80" placeholder="Rrr... / رمان" />
        </div>
        <div class="col-md-6">
          <label class="form-label small fw-bold" for="f-target">Target letter or word</label>
          <input id="f-target" v-model="form.targetText" class="form-control" dir="auto" maxlength="80" />
        </div>
        <div class="col-12">
          <label class="form-label small fw-bold" for="f-desc">Instructions</label>
          <textarea id="f-desc" v-model="form.desc" rows="2" class="form-control" dir="auto" maxlength="500"></textarea>
        </div>
        <div class="col-12">
          <label class="form-label small fw-bold" for="f-yt">YouTube link</label>
          <input id="f-yt" v-model="form.youtubeUrl" class="form-control" placeholder="https://www.youtube.com/watch?v=..." />
          <div class="form-text">
            The video is only shown inside the page with the YouTube player. It is never downloaded or re-uploaded, so use a video that
            allows embedding. We check the link when you save.
          </div>
        </div>

        <div class="col-12">
          <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" @click="advanced = !advanced">
            {{ advanced ? 'Hide' : 'Show' }} when a step counts as completed
          </button>
          <div v-if="advanced" class="row g-3 mt-0">
            <div class="col-md-4">
              <label class="form-label small fw-bold" for="f-min">Minimum attempts</label>
              <input id="f-min" v-model="form.minAttempts" type="number" min="1" max="20" class="form-control" placeholder="3 (default)" />
            </div>
            <div class="col-md-4">
              <label class="form-label small fw-bold" for="f-win">Average of the last</label>
              <input id="f-win" v-model="form.window" type="number" min="1" max="20" class="form-control" placeholder="3 (default)" />
            </div>
            <div class="col-md-4">
              <label class="form-label small fw-bold" for="f-avg">Average score needed</label>
              <input id="f-avg" v-model="form.avgScore" type="number" min="1" max="100" class="form-control" placeholder="75 (default)" />
            </div>
            <p class="small text-muted mb-0">Leave empty to use the default values. They should be decided with the speech therapist.</p>
          </div>
        </div>
      </div>

      <p v-if="formError" class="text-danger small fw-bold mt-3 mb-0">{{ formError }}</p>
      <p v-if="formWarning" class="text-warning small fw-bold mt-3 mb-0">{{ formWarning }}</p>
      <div class="d-flex gap-2 mt-3">
        <button type="button" class="btn btn-ks px-4" :disabled="saving" @click="save">{{ saving ? 'Saving...' : 'Save' }}</button>
        <button type="button" class="btn btn-ks-outline px-4" @click="editing = null">{{ formWarning ? 'Close' : 'Cancel' }}</button>
      </div>
    </div>

    <!-- reference recordings -->
    <ReferencePanel
      v-if="refFor"
      ref="refPanel"
      :key="refFor.id"
      class="mb-4"
      :exercise="refFor"
      @changed="reload"
      @close="refFor = null"
    />

    <!-- library -->
    <div class="mb-3 d-flex align-items-center gap-2">
      <label class="small fw-bold" for="lang-filter">Language</label>
      <select id="lang-filter" v-model="filterLang" class="form-select form-select-sm w-auto" @change="reload">
        <option value="">All</option>
        <option value="en">English</option>
        <option value="ar">العربية</option>
      </select>
    </div>

    <LoadState :ready="!!list" :error="error" @retry="reload">
      <p v-if="!groups.length" class="text-muted text-center py-4">No exercises yet. Press "New exercise".</p>

      <section v-for="g in groups" :key="g.key" class="mb-4">
        <h6 class="fw-bold mb-2" dir="auto">
          {{ g.label }} · {{ g.lang === 'ar' ? 'Arabic' : 'English' }}
        </h6>
        <div class="d-grid gap-2">
          <div v-for="e in g.list" :key="e.id" class="ks-card ex" :class="{ off: !e.isActive }">
            <div class="flex-grow-1">
              <div class="fw-bold" dir="auto">{{ e.order }}. {{ e.title }}</div>
              <div class="small text-muted">
                Level {{ e.level }}<span v-if="e.levelName" dir="auto"> · {{ e.levelName }}</span> · {{ e.difficulty }}
              </div>
              <div class="mt-1 d-flex flex-wrap gap-1">
                <span v-if="e.youtube" class="tag tag-ok"><i class="bi bi-youtube"></i> YouTube</span>
                <span v-else class="tag">No video</span>
                <span v-if="e.referencesCount" class="tag tag-ok"><i class="bi bi-mic-fill"></i> {{ e.referencesCount }} reference</span>
                <span v-else class="tag tag-bad"><i class="bi bi-exclamation-triangle"></i> No reference</span>
                <span v-if="!e.isActive" class="tag">Hidden</span>
              </div>
            </div>
            <div class="d-flex flex-wrap gap-1">
              <button type="button" class="btn btn-ks-outline btn-sm" @click="openRefs(e)"><i class="bi bi-mic"></i> Recordings</button>
              <button type="button" class="btn btn-ks-outline btn-sm" @click="startEdit(e)"><i class="bi bi-pencil"></i> Edit</button>
              <button type="button" class="btn btn-sm text-muted" @click="toggleActive(e)">{{ e.isActive ? 'Hide' : 'Show' }}</button>
              <button type="button" class="btn btn-sm text-danger" aria-label="Delete" @click="remove(e)"><i class="bi bi-trash"></i></button>
            </div>
          </div>
        </div>
      </section>
    </LoadState>
  </AppLayout>
</template>

<style scoped>
.ex { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
.ex.off { opacity: 0.6; }
.tag {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: #eef0f6;
  color: var(--ks-muted);
}
.tag-ok { background: #def7ef; color: #2fae86; }
.tag-bad { background: #fdeee6; color: var(--ks-attention); }
</style>
