<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import ProgressRing from '../components/common/ProgressRing.vue'
import ReportPanel from '../components/common/ReportPanel.vue'
import { api } from '../api'
import { useChildStore } from '../stores/child'
import { summaryOf } from '../utils/childData'

const route = useRoute()
const childStore = useChildStore()

const data = computed(() => childStore.data)
const summaryData = computed(() => summaryOf(childStore.data))
const patient = computed(() =>
  data.value
    ? { ...data.value.child, progress: summaryData.value.progress, lastActive: summaryData.value.lastActive }
    : null
)
const items = computed(() => summaryData.value.items)
const allAttempts = computed(() => summaryData.value.attempts)

// ----- sounds assigned by the therapist
const soundOptions = ref([]) // [{ sound, label }]
const chosen = ref([])
const saving = ref(false)
const soundMsg = ref('')
const soundErr = ref(false)

const changed = computed(
  () => [...chosen.value].sort().join() !== [...(data.value?.child.sounds || [])].sort().join()
)

async function load() {
  await childStore.load(route.params.id)
  if (!childStore.data) return
  chosen.value = [...childStore.data.child.sounds]
  try {
    const { exercises } = await api.exercises(childStore.data.child.language)
    const seen = new Map()
    for (const e of exercises) if (!seen.has(e.sound)) seen.set(e.sound, e.soundLabel)
    soundOptions.value = [...seen].map(([sound, label]) => ({ sound, label }))
  } catch {
    /* the chips just stay empty */
  }
  await loadAssign()
}
onMounted(load)

// assign exercises one by one 
const library = ref([]) // the exercises in the child's language
const assignedIds = ref(new Set())
const maxAttempts = ref('')
const assignMsg = ref('')
const assignBusy = ref('')

async function loadAssign() {
  const d = childStore.data
  if (!d) return
  try {
    const [lib, asg] = await Promise.all([
      api.exerciseList({ lang: d.child.language }),
      api.assignments(route.params.id),
    ])
    library.value = lib.exercises
    assignedIds.value = new Set(asg.assignments.map((a) => a.exercise.id))
  } catch (e) {
    assignMsg.value = e.message
  }
}

async function assignOne(e) {
  assignBusy.value = e.id
  assignMsg.value = ''
  try {
    await api.assign(route.params.id, {
      exerciseIds: [e.id],
      ...(maxAttempts.value !== '' ? { maxAttempts: Number(maxAttempts.value) } : {}),
    })
    await childStore.load(route.params.id)
    await loadAssign()
  } catch (err) {
    assignMsg.value = err.message
  } finally {
    assignBusy.value = ''
  }
}

async function removeOne(e) {
  assignBusy.value = e.id
  assignMsg.value = ''
  try {
    await api.unassign(route.params.id, e.id)
    await childStore.load(route.params.id)
    await loadAssign()
  } catch (err) {
    assignMsg.value = err.message
  } finally {
    assignBusy.value = ''
  }
}

function toggleSound(sound) {
  soundMsg.value = ''
  chosen.value = chosen.value.includes(sound)
    ? chosen.value.filter((s) => s !== sound)
    : [...chosen.value, sound]
}

async function saveSounds() {
  soundMsg.value = ''
  if (!chosen.value.length) {
    soundErr.value = true
    soundMsg.value = 'Choose at least one sound.'
    return
  }
  saving.value = true
  try {
    await api.updateChild(route.params.id, { sounds: chosen.value })
    await childStore.load(route.params.id)
    soundErr.value = false
    soundMsg.value = 'Saved. The child now sees these exercises.'
  } catch (e) {
    soundErr.value = true
    soundMsg.value = e.message
  } finally {
    saving.value = false
  }
}

const groups = computed(() => {
  const map = {}
  for (const e of items.value) (map[e.sound] ||= []).push(e)
  return Object.keys(map).map((sound) => ({ sound, color: map[sound][0].color, list: map[sound] }))
})

const summary = computed(() => {
  const recent = allAttempts.value.slice(0, 5)
  return [
    {
      icon: 'bi-check2-circle',
      label: 'Steps completed',
      value: `${items.value.filter((e) => e.status === 'completed').length} of ${items.value.length}`,
    },
    { icon: 'bi-mic', label: 'Total attempts', value: allAttempts.value.length },
    {
      icon: 'bi-graph-up-arrow',
      label: 'Average of last 5',
      value: recent.length ? Math.round(recent.reduce((a, b) => a + b.score, 0) / recent.length) + '%' : '—',
    },
  ]
})

const statusText = { completed: 'Completed', pending: 'In progress', locked: 'Locked' }

function when(ts) {
  return new Date(ts).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}
function barColor(v) {
  if (v >= 75) return '#4FD1A5'
  if (v >= 50) return '#F4B860'
  return '#E76F51'
}
</script>

<template>
  <AppLayout>
    <LoadState :ready="!!patient" :error="childStore.error" @retry="load">
    <router-link to="/therapist" class="back-link">
      <i class="bi bi-chevron-left"></i> Back to patients
    </router-link>

    <!-- Header -->
    <div class="ks-card head mt-2">
      <span class="avatar">{{ patient.name.charAt(0) }}</span>
      <div class="flex-grow-1">
        <h2 class="fw-bold mb-0">{{ patient.name }}</h2>
        <p class="small text-muted mb-1">Age: {{ patient.age }} years</p>
        <p class="small text-muted mb-2">Last activity: {{ patient.lastActive }}</p>
        <router-link to="/messages" class="btn btn-ks-outline btn-sm px-3">
          <i class="bi bi-chat-dots me-1"></i> Message parent
        </router-link>
      </div>
      <div class="text-center">
        <ProgressRing :value="patient.progress" :size="96" />
        <div class="small fw-bold mt-1">Overall progress</div>
      </div>
    </div>

    <!-- Assigned sounds -->
    <div class="ks-card mt-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h6 class="fw-bold mb-1">Assigned sounds</h6>
          <p class="small text-muted mb-0">Choose which sounds {{ patient.name }} practices.</p>
        </div>
        <div class="d-flex flex-wrap gap-2 align-items-center">
          <button
            v-for="s in soundOptions"
            :key="s.sound"
            type="button"
            class="sound-chip"
            :class="{ on: chosen.includes(s.sound) }"
            @click="toggleSound(s.sound)"
          >
            {{ s.label }}
          </button>
          <button type="button" class="btn btn-ks btn-sm px-3" :disabled="saving || !changed" @click="saveSounds">
            Save
          </button>
        </div>
      </div>
      <p v-if="soundMsg" class="small fw-bold mt-2 mb-0" :class="soundErr ? 'text-danger' : 'text-success'">
        {{ soundMsg }}
      </p>
    </div>

    <!-- Assign exercises one by one -->
    <div class="ks-card mt-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div>
          <h6 class="fw-bold mb-1">Assign exercises</h6>
          <p class="small text-muted mb-0">
            Exercises in {{ patient.language === 'ar' ? 'Arabic' : 'English' }}. The child sees an exercise only after you assign it.
          </p>
        </div>
        <div class="d-flex align-items-center gap-2">
          <label class="small fw-bold" for="maxA">Max attempts</label>
          <input id="maxA" v-model="maxAttempts" type="number" min="1" max="100" class="form-control form-control-sm" style="width: 90px" placeholder="none" />
        </div>
      </div>
      <p v-if="assignMsg" class="small fw-bold text-danger">{{ assignMsg }}</p>
      <p v-if="!library.length" class="small text-muted mb-0">No exercises in this language yet. Create them from the Exercises page.</p>
      <div v-for="e in library" :key="e.id" class="lib-row">
        <div class="flex-grow-1">
          <div class="fw-bold small" dir="auto">{{ e.soundLabel }} · {{ e.title }}</div>
          <div class="tiny text-muted">
            Level {{ e.level }} · {{ e.difficulty }}
            <span v-if="!e.referencesCount" class="text-danger fw-bold">· no reference recording</span>
            <span v-if="!e.isActive"> · hidden</span>
          </div>
        </div>
        <button v-if="assignedIds.has(e.id)" type="button" class="btn btn-ks-outline btn-sm" :disabled="assignBusy === e.id" @click="removeOne(e)">Remove</button>
        <button v-else type="button" class="btn btn-ks btn-sm" :disabled="assignBusy === e.id || !e.isActive" @click="assignOne(e)">Assign</button>
      </div>
    </div>

    <!-- Summary -->
    <div class="row g-3 my-1">
      <div v-for="s in summary" :key="s.label" class="col-md-4">
        <div class="ks-card sum">
          <div class="sum-icon"><i class="bi" :class="s.icon"></i></div>
          <div>
            <div class="sum-value">{{ s.value }}</div>
            <div class="small text-muted">{{ s.label }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Steps by sound -->
    <section v-for="g in groups" :key="g.sound" class="mt-4">
      <h5 class="fw-bold mb-3">{{ g.sound }} Sound</h5>
      <div class="d-grid gap-3">
        <div v-for="e in g.list" :key="e.id" class="ks-card step" :class="{ locked: e.status === 'locked' }">
          <div class="flex-grow-1">
            <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
              <h6 class="fw-bold mb-0">{{ e.title }}</h6>
              <span class="chip" :class="'chip-' + e.status">{{ statusText[e.status] }}</span>
            </div>
            <div class="small text-muted">
              Level {{ e.level }} · {{ e.levelName }} · {{ e.count }}
              {{ e.count === 1 ? 'attempt' : 'attempts' }}
              <template v-if="e.count"> · Best {{ e.best }}% · Last {{ e.last }}%</template>
            </div>
          </div>

          <!-- one bar per attempt -->
          <div v-if="e.count" class="spark" aria-label="Scores of each attempt">
            <span
              v-for="(a, i) in e.attempts.slice(-10)"
              :key="i"
              class="spark-bar"
              :style="{ height: Math.max(a.score, 8) + '%', background: barColor(a.score) }"
              :title="a.score + '%'"
            ></span>
          </div>
          <span v-else class="small text-muted">No attempts yet</span>
        </div>
      </div>
    </section>

    <!-- Recent attempts -->
    <section class="mt-4">
      <h5 class="fw-bold mb-3">Recent attempts</h5>
      <div class="ks-card">
        <p v-if="!allAttempts.length" class="text-muted small mb-0">No attempts yet.</p>
        <div v-for="(a, i) in allAttempts.slice(0, 8)" :key="i" class="attempt">
          <span class="dot" :style="{ background: a.color }"></span>
          <div class="flex-grow-1">
            <div class="fw-bold small">{{ a.title }}</div>
            <div class="tiny text-muted">{{ when(a.at) }}</div>
          </div>
          <span class="fw-bold small">{{ a.score }}%</span>
        </div>
      </div>
    </section>
  <ReportPanel class="mt-4" :child-id="route.params.id" />
    </LoadState>
  </AppLayout>
</template>

<style scoped>
.back-link {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--ks-muted);
  text-decoration: none;
}
.back-link:hover { color: var(--ks-primary); }

.head { display: flex; align-items: center; gap: 1.1rem; flex-wrap: wrap; }
.avatar {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-size: 2rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  border: 3px solid #fff;
  box-shadow: var(--ks-shadow);
}

.sum { display: flex; align-items: center; gap: 0.9rem; }
.sum-icon {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--ks-soft);
  color: var(--ks-primary);
  display: grid;
  place-items: center;
  font-size: 1.3rem;
}
.sum-value { font-size: 1.4rem; font-weight: 800; line-height: 1.1; }

.lib-row { display: flex; align-items: center; gap: 0.8rem; padding: 0.55rem 0; border-top: 1px solid var(--ks-border); }
.tiny { font-size: 0.75rem; }
.sound-chip {
  min-width: 44px;
  border: 1.5px solid var(--ks-border);
  background: #fff;
  color: var(--ks-muted);
  font-weight: 800;
  border-radius: 12px;
  padding: 0.3rem 0.8rem;
}
.sound-chip.on { background: var(--ks-primary); border-color: var(--ks-primary); color: #fff; }

.step { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
.step.locked { opacity: 0.6; }
.chip {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.12rem 0.6rem;
  border-radius: 999px;
}
.chip-completed { background: #def7ef; color: #2fae86; }
.chip-pending { background: var(--ks-soft); color: var(--ks-primary); }
.chip-locked { background: #eef0f6; color: var(--ks-muted); }

.spark { display: flex; align-items: flex-end; gap: 3px; height: 38px; }
.spark-bar { width: 8px; border-radius: 3px 3px 0 0; }

.attempt { display: flex; align-items: center; gap: 0.8rem; padding: 0.6rem 0; }
.attempt + .attempt { border-top: 1px solid var(--ks-border); }
.dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.tiny { font-size: 0.75rem; }
</style>
