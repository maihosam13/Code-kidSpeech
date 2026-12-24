<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '../../api'
import { useSessionStore } from '../../stores/session'

// A report built only from the real attempts of one child: totals, how the similarity score changes
// over time, every exercise, and rule-based suggestions (NOT a replacement for the therapist).
const props = defineProps({ childId: { type: String, required: true } })

const session = useSessionStore()
const lang = computed(() => session.user?.language || 'en')

const days = ref(30)
const data = ref(null)
const error = ref('')
const loading = ref(false)

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await api.report(props.childId, days.value)
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
onMounted(load)
watch([days, () => props.childId], load)

const totals = computed(() => {
  const t = data.value?.totals
  if (!t) return []
  return [
    { label: 'Assigned steps', value: t.assigned, icon: 'bi-list-check' },
    { label: 'Completed', value: t.completed, icon: 'bi-check2-circle' },
    { label: 'Not completed', value: t.notCompleted, icon: 'bi-hourglass-split' },
    { label: 'Attempts', value: t.attemptsInPeriod, icon: 'bi-mic' },
    { label: 'Average similarity', value: t.averageScore === null ? '—' : t.averageScore + '%', icon: 'bi-graph-up-arrow' },
  ]
})

// line chart of the average score per day
const W = 600
const H = 220
const PAD = { l: 34, r: 14, t: 14, b: 30 }
const points = computed(() => {
  const s = data.value?.series || []
  const innerW = W - PAD.l - PAD.r
  return s.map((p, i) => ({
    ...p,
    x: PAD.l + (s.length === 1 ? innerW / 2 : (i * innerW) / (s.length - 1)),
    y: PAD.t + (1 - p.avgScore / 100) * (H - PAD.t - PAD.b),
  }))
})
const line = computed(() => points.value.map((p) => `${p.x},${p.y}`).join(' '))
const gridY = (v) => PAD.t + (1 - v / 100) * (H - PAD.t - PAD.b)

const shortDate = (d) => new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' })
const when = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
const statusText = { completed: 'Completed', pending: 'In progress', locked: 'Locked' }

const icons = {
  no_exercises: 'bi-info-circle',
  struggling: 'bi-exclamation-triangle',
  continue: 'bi-arrow-repeat',
  next_step: 'bi-play-circle',
  all_done: 'bi-trophy',
  inactive: 'bi-alarm',
  session_length: 'bi-clock',
}
</script>

<template>
  <section>
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h5 class="fw-bold mb-0">Progress report</h5>
      <div class="btn-group btn-group-sm" role="group" aria-label="Period">
        <button
          v-for="d in [7, 30, 90]"
          :key="d"
          type="button"
          class="btn"
          :class="days === d ? 'btn-ks' : 'btn-ks-outline'"
          @click="days = d"
        >
          {{ d }} days
        </button>
      </div>
    </div>

    <p v-if="error" class="text-danger small fw-bold">{{ error }}</p>
    <p v-else-if="!data && loading" class="text-muted small">Loading...</p>

    <template v-if="data">
      <!-- totals -->
      <div class="row g-3 mb-3">
        <div v-for="t in totals" :key="t.label" class="col-6 col-md">
          <div class="ks-card total">
            <i class="bi" :class="t.icon"></i>
            <div class="value">{{ t.value }}</div>
            <div class="small text-muted">{{ t.label }}</div>
          </div>
        </div>
      </div>

      <div class="ks-card mb-3">
        <h6 class="fw-bold mb-2">Similarity score over time</h6>
        <p v-if="!points.length" class="small text-muted mb-0">No completed attempts in this period yet.</p>
        <div v-else class="chart-wrap">
          <svg :viewBox="`0 0 ${W} ${H}`" role="img" aria-label="Average similarity score per day">
            <g v-for="v in [0, 50, 100]" :key="v">
              <line :x1="PAD.l" :x2="W - PAD.r" :y1="gridY(v)" :y2="gridY(v)" class="grid" />
              <text :x="PAD.l - 6" :y="gridY(v) + 4" class="axis" text-anchor="end">{{ v }}</text>
            </g>
            <polyline v-if="points.length > 1" :points="line" class="trend" />
            <g v-for="p in points" :key="p.date">
              <circle :cx="p.x" :cy="p.y" r="4.5" class="dot"><title>{{ shortDate(p.date) }}: {{ p.avgScore }}% ({{ p.attempts }})</title></circle>
              <text :x="p.x" :y="H - 8" class="axis" text-anchor="middle">{{ shortDate(p.date) }}</text>
            </g>
          </svg>
        </div>
        <p class="tiny text-muted mt-2 mb-0">A training indicator: how similar the child's recordings are to the reference. It is not a diagnosis.</p>
      </div>

      <div class="ks-card mb-3">
        <h6 class="fw-bold mb-2">Suggestions</h6>
        <div v-for="(r, i) in data.recommendations" :key="i" class="rec">
          <i class="bi" :class="icons[r.type] || 'bi-lightbulb'"></i>
          <span dir="auto">{{ r.text[lang] || r.text.en }}</span>
          <span v-if="r.flagTherapist" class="badge text-bg-warning ms-1">Tell the therapist</span>
        </div>
        <p class="tiny text-muted mt-2 mb-0" dir="auto">{{ data.disclaimer[lang] || data.disclaimer.en }}</p>
      </div>

      <div class="ks-card mb-3">
        <h6 class="fw-bold mb-2">Every exercise</h6>
        <p v-if="!data.byExercise.length" class="small text-muted mb-0">No exercises are assigned yet.</p>
        <div v-else class="table-responsive">
          <table class="table table-sm align-middle mb-0">
            <thead>
              <tr><th>Exercise</th><th>Status</th><th class="text-end">Attempts</th><th class="text-end">Best</th><th class="text-end">Average</th><th class="text-end">Last</th></tr>
            </thead>
            <tbody>
              <tr v-for="e in data.byExercise" :key="e.exerciseId">
                <td dir="auto">{{ e.title }}</td>
                <td><span class="chip" :class="'chip-' + e.status">{{ statusText[e.status] }}</span></td>
                <td class="text-end">{{ e.attemptsCount }}</td>
                <td class="text-end">{{ e.best === null ? '—' : e.best + '%' }}</td>
                <td class="text-end">{{ e.average === null ? '—' : e.average + '%' }}</td>
                <td class="text-end">{{ e.last === null ? '—' : e.last + '%' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

     
      <div v-if="data.recent.length" class="ks-card">
        <h6 class="fw-bold mb-2">Latest results</h6>
        <div v-for="(r, i) in data.recent" :key="i" class="latest">
          <span class="flex-grow-1" dir="auto">{{ r.title }}</span>
          <span class="tiny text-muted">{{ when(r.at) }}</span>
          <strong class="score">{{ r.score }}%</strong>
        </div>
        <p v-if="data.totals.failedAttempts" class="tiny text-muted mt-2 mb-0">
          {{ data.totals.failedAttempts }} attempt(s) could not be analysed (technical problem). They are not counted as progress.
        </p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.total { text-align: center; padding: 0.9rem 0.5rem; }
.total i { font-size: 1.3rem; color: var(--ks-primary); }
.total .value { font-size: 1.5rem; font-weight: 800; line-height: 1.1; }
.chart-wrap svg { width: 100%; height: auto; }
.grid { stroke: var(--ks-border); stroke-width: 1; }
.axis { fill: var(--ks-muted); font-size: 11px; }
.trend { fill: none; stroke: var(--ks-primary); stroke-width: 2.5; stroke-linejoin: round; }
.dot { fill: #fff; stroke: var(--ks-primary); stroke-width: 2.5; }
.rec { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.45rem 0; font-size: 0.9rem; }
.rec i { color: var(--ks-primary); margin-top: 0.15rem; }
.chip { font-size: 0.7rem; font-weight: 700; padding: 0.12rem 0.6rem; border-radius: 999px; }
.chip-completed { background: #def7ef; color: #2fae86; }
.chip-pending { background: var(--ks-soft); color: var(--ks-primary); }
.chip-locked { background: #eef0f6; color: var(--ks-muted); }
.latest { display: flex; align-items: center; gap: 0.8rem; padding: 0.45rem 0; border-top: 1px solid var(--ks-border); font-size: 0.9rem; }
.latest:first-of-type { border-top: none; }
.score { min-width: 3rem; text-align: end; }
.tiny { font-size: 0.75rem; }
</style>
