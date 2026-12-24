<script setup>
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import { useChildStore } from '../stores/child'
import { useSessionStore } from '../stores/session'

const session = useSessionStore()
const childStore = useChildStore()
const reload = () => childStore.load(session.child.id)
onMounted(reload)

const child = computed(() => childStore.data?.child)
const filter = ref('all')

const items = computed(() => childStore.data?.items || [])

const counts = computed(() => ({
  all: items.value.length,
  pending: items.value.filter((e) => e.status === 'pending').length,
  completed: items.value.filter((e) => e.status === 'completed').length,
}))

const tabs = computed(() => [
  { key: 'all', label: `All (${counts.value.all})` },
  { key: 'pending', label: `Pending (${counts.value.pending})` },
  { key: 'completed', label: `Completed (${counts.value.completed})` },
])

const groups = computed(() => {
  const visible =
    filter.value === 'all' ? items.value : items.value.filter((e) => e.status === filter.value)

  const map = {}
  for (const e of visible) (map[e.sound] ||= []).push(e)

  return Object.keys(map).map((sound) => {
    const all = items.value.filter((e) => e.sound === sound)
    return {
      sound,
      label: all[0].soundLabel,
      color: all[0].color,
      done: all.filter((e) => e.status === 'completed').length,
      total: all.length,
      list: map[sound],
    }
  })
})

const octoSrc = '/images/octopus.png'
const octoOk = ref(true)
</script>

<template>
  <AppLayout>
    <LoadState :ready="!!childStore.data" :error="childStore.error" @retry="reload">
    <h1 class="fw-bold mb-1">Assigned Exercises</h1>
    <p class="text-muted mb-4">
      These are the exercises your therapist has assigned for {{ child.name }}.
      Finish a step to unlock the next one.
    </p>

    <!-- Filters -->
    <div class="filters mb-4">
      <button
        v-for="t in tabs"
        :key="t.key"
        type="button"
        class="filter-btn"
        :class="{ active: filter === t.key }"
        @click="filter = t.key"
      >
        {{ t.label }}
      </button>
    </div>

    <!-- Groups -->
    <section v-for="g in groups" :key="g.sound" class="mb-4">
      <div class="group-head">
        <span class="group-badge" :style="{ background: g.color + '22', color: g.color }">
          {{ g.label }}
        </span>
        <h5 class="fw-bold mb-0">{{ g.label }} Sound</h5>
        <span class="group-count">{{ g.done }} of {{ g.total }} completed</span>
      </div>

      <div class="d-grid gap-3">
        <div
          v-for="e in g.list"
          :key="e.id"
          class="ks-card exercise"
          :class="{ locked: e.status === 'locked' }"
        >
          <div class="badge-box" :style="{ background: e.color + '22', color: e.color }">
            <i v-if="e.status === 'locked'" class="bi bi-lock-fill"></i>
            <i v-else-if="e.status === 'completed'" class="bi bi-check-lg"></i>
            <template v-else>{{ e.soundLabel }}</template>
          </div>

          <div class="flex-grow-1">
            <h6 class="fw-bold mb-1">{{ e.title }}</h6>
            <p class="small text-muted mb-2">{{ e.desc }}</p>
            <span class="level-chip">Level {{ e.level }} · {{ e.levelName }}</span>
            <span v-if="e.status === 'completed'" class="best-chip">
              Best {{ e.best }}%
            </span>
          </div>

          <div class="text-end">
            <button v-if="e.status === 'locked'" class="btn btn-ks btn-sm px-4" disabled>
              Locked
            </button>
            <router-link
              v-else
              :to="`/exercises/${e.id}`"
              class="btn btn-sm px-4"
              :class="e.status === 'completed' ? 'btn-ks-outline' : 'btn-ks'"
            >
              {{ e.status === 'completed' ? 'Review' : 'Start' }}
            </router-link>
            <div class="tiny text-muted mt-1">{{ e.stepLabel }}</div>
          </div>
        </div>
      </div>
    </section>

    <div v-if="!groups.length" class="text-center text-muted py-4">
      <p class="mb-1">No exercises here yet.</p>
      <router-link v-if="!items.length" to="/settings" class="fw-bold text-ks text-decoration-none">
        Ask a speech therapist to follow your child
      </router-link>
    </div>

    <div class="mascot-row">
      <div class="bubble">You got this!</div>
      <img v-if="octoOk" :src="octoSrc" alt="Octopus mascot" class="mascot" @error="octoOk = false" />
      <span v-else class="mascot-emoji">🐙</span>
    </div>

  </LoadState>
  </AppLayout>
</template>

<style scoped>
.filters { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.filter-btn {
  border: 1.5px solid var(--ks-border);
  background: #fff;
  color: var(--ks-muted);
  font-weight: 700;
  font-size: 0.85rem;
  padding: 0.4rem 1.1rem;
  border-radius: 999px;
  transition: all 0.2s;
}
.filter-btn.active {
  background: var(--ks-primary);
  border-color: var(--ks-primary);
  color: #fff;
}

.group-head { display: flex; align-items: center; gap: 0.7rem; margin-bottom: 0.9rem; }
.group-badge {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-weight: 800;
}
.group-count { margin-left: auto; font-size: 0.8rem; color: var(--ks-muted); font-weight: 700; }

.exercise {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}
.exercise.locked { opacity: 0.6; }
.badge-box {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  font-size: 1.6rem;
  font-weight: 800;
  flex-shrink: 0;
}
.level-chip,
.best-chip {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.15rem 0.65rem;
  border-radius: 999px;
  margin-right: 0.4rem;
}
.level-chip { background: var(--ks-soft); color: var(--ks-primary); }
.best-chip { background: #def7ef; color: #2fae86; }
.tiny { font-size: 0.75rem; }

.mascot-row {
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1.5rem;
}
.bubble {
  background: #fff;
  color: var(--ks-primary);
  font-weight: 800;
  padding: 0.55rem 1.1rem;
  border-radius: 999px;
  box-shadow: var(--ks-shadow);
  margin-bottom: 2rem;
}
.mascot { height: 120px; }
.mascot-emoji { font-size: 3.5rem; }

.reset-link {
  background: none;
  border: none;
  color: var(--ks-muted);
  font-size: 0.75rem;
  text-decoration: underline;
}
</style>
