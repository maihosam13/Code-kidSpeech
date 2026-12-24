<script setup>
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import { useChildStore } from '../stores/child'
import { useSessionStore } from '../stores/session'
import { goalsOf, recentOf, summaryOf } from '../utils/childData'

const session = useSessionStore()
const childStore = useChildStore()
const reload = () => childStore.load(session.child.id)
onMounted(reload)

const summary = computed(() => summaryOf(childStore.data))
const child = computed(() => childStore.data?.child)
const speechGoals = computed(() => goalsOf(child.value, summary.value.items))
const recentActivity = computed(() => recentOf(summary.value.attempts))

const tab = ref('progress')
const tabs = [
  { key: 'progress', label: 'Progress' },
  { key: 'exercises', label: 'Exercises' },
  { key: 'reports', label: 'Reports' },
]

const boySrc = '/images/boy.png'
const boyOk = ref(true)
</script>

<template>
  <AppLayout>
    <LoadState :ready="!!childStore.data" :error="childStore.error" @retry="reload">
    <h1 class="fw-bold mb-4">My Child</h1>

    <div class="row g-4">
     
      <div class="col-lg-6">
        <div class="ks-card h-100 d-flex align-items-center gap-3">
          <div class="child-avatar">{{ child.name.charAt(0) }}</div>
          <div>
            <h4 class="fw-bold mb-0">{{ child.name }}</h4>
            <p class="small text-muted mb-2">Age: {{ child.age }} years</p>
            <router-link to="/settings" class="btn btn-ks-outline btn-sm px-3">
              <i class="bi bi-pencil me-1"></i> Edit Profile
            </router-link>
          </div>
        </div>
      </div>

      <div class="col-lg-6">
        <div class="ks-card h-100">
          <h6 class="fw-bold mb-3">Speech Goals</h6>
          <ul class="list-unstyled mb-0 d-grid gap-2">
            <li v-for="g in speechGoals" :key="g.label" class="goal">
              <i
                class="bi"
                :class="g.status === 'done'
                  ? 'bi-check-circle-fill text-success'
                  : 'bi-circle-half text-ks'"
              ></i>
              <span>{{ g.label }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <ul class="ks-tabs mt-4">
      <li v-for="t in tabs" :key="t.key">
        <button
          type="button"
          class="ks-tab"
          :class="{ active: tab === t.key }"
          @click="tab = t.key"
        >
          {{ t.label }}
        </button>
      </li>
    </ul>

    <div class="row g-4 mt-1 align-items-stretch">
      <div class="col-lg-7">
        <div v-if="tab === 'progress'" class="ks-card h-100">
          <h6 class="fw-bold mb-3">Recent Activity</h6>
          <p v-if="!recentActivity.length" class="small text-muted mb-0">
            No attempts yet. Start your first exercise!
          </p>
          <div v-for="a in recentActivity" :key="a.title" class="activity">
            <div class="act-icon" :style="{ background: a.color + '22', color: a.color }">
              <i class="bi" :class="a.icon"></i>
            </div>
            <div class="flex-grow-1">
              <div class="d-flex justify-content-between">
                <span class="fw-bold small">{{ a.title }}</span>
                <span class="fw-bold small">{{ a.score }}%</span>
              </div>
              <div class="bar">
                <div class="bar-fill" :style="{ width: a.score + '%', background: a.color }"></div>
              </div>
              <span class="tiny text-muted">{{ a.when }}</span>
            </div>
          </div>
        </div>

       
        <div v-else-if="tab === 'exercises'" class="ks-card h-100">
          <h6 class="fw-bold mb-3">Assigned Exercises</h6>
          <p class="small text-muted">
            Your child has exercises waiting for them from the therapist.
          </p>
          <router-link to="/exercises" class="btn btn-ks btn-sm px-4">
            Open Exercises
          </router-link>
        </div>

     
        <div v-else class="ks-card h-100">
          <h6 class="fw-bold mb-3">Reports</h6>
          <p class="small text-muted">
            Detailed weekly reports and pronunciation scores are in the Progress page.
          </p>
          <router-link to="/progress" class="btn btn-ks btn-sm px-4">
            View Progress Reports
          </router-link>
        </div>
      </div>

    
      <div class="col-lg-5">
        <div class="mascot-card">
          <div class="bubble">Small steps... Big progress!</div>
          <img v-if="boyOk" :src="boySrc" alt="Child mascot" class="mascot" @error="boyOk = false" />
          <span v-else class="mascot-emoji">🧒</span>
        </div>
      </div>
    </div>
  </LoadState>
  </AppLayout>
</template>

<style scoped>
.child-avatar {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-size: 1.9rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border: 3px solid #fff;
  box-shadow: var(--ks-shadow);
}

.goal {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-weight: 600;
  font-size: 0.9rem;
}

.ks-tabs {
  display: flex;
  gap: 0.5rem;
  list-style: none;
  padding: 0;
  margin-bottom: 0;
  border-bottom: 1px solid var(--ks-border);
}
.ks-tab {
  background: none;
  border: none;
  padding: 0.6rem 1.1rem;
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--ks-muted);
  border-bottom: 3px solid transparent;
  margin-bottom: -1px;
}
.ks-tab.active {
  color: var(--ks-primary);
  border-bottom-color: var(--ks-primary);
}

.activity {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.7rem 0;
}
.activity + .activity { border-top: 1px solid var(--ks-border); }
.act-icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 1.2rem;
  flex-shrink: 0;
}
.bar {
  height: 7px;
  border-radius: 99px;
  background: #eef0f6;
  margin: 0.3rem 0;
  overflow: hidden;
}
.bar-fill { height: 100%; border-radius: 99px; }
.tiny { font-size: 0.75rem; }

.mascot-card {
  height: 100%;
  min-height: 220px;
  border-radius: var(--ks-radius);
  background: linear-gradient(160deg, #e3f6f3 0%, #eceaff 100%);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 0.75rem;
  padding: 1.25rem;
  position: relative;
}
.bubble {
  position: absolute;
  top: 1.1rem;
  right: 1.1rem;
  background: #fff;
  color: var(--ks-primary);
  font-weight: 800;
  font-size: 0.85rem;
  padding: 0.5rem 1rem;
  border-radius: 999px;
  box-shadow: var(--ks-shadow);
}
.mascot { max-height: 190px; }
.mascot-emoji { font-size: 5rem; }
</style>
