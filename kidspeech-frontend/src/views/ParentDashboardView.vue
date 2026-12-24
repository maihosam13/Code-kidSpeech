<script setup>
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import { useChildStore } from '../stores/child'
import { useSessionStore } from '../stores/session'
import ProgressRing from '../components/common/ProgressRing.vue'
import { focusOf, summaryOf } from '../utils/childData'
import { firstNameOf } from '../utils/names'

const session = useSessionStore()
const childStore = useChildStore()
const reload = () => childStore.load(session.child.id)
onMounted(reload)

const parent = computed(() => ({ firstName: firstNameOf(session.user?.name) }))
const summary = computed(() => summaryOf(childStore.data))
const child = computed(() => ({
  ...childStore.data?.child,
  progress: summary.value.progress,
  focus: focusOf(summary.value.items),
}))

const bearSrc = '/images/bear.png'
const bearOk = ref(true)

const tiles = [
  { to: '/exercises', icon: 'bi-journal-check', title: 'Assigned Exercises', text: 'View and start exercises', cls: 'tile-purple' },
  { to: '/progress', icon: 'bi-graph-up-arrow', title: "My Child's Progress", text: 'See improvement over time', cls: 'tile-green' },
  { to: '/messages', icon: 'bi-chat-dots', title: 'Messages', text: 'Talk with the therapist', cls: 'tile-blue' },
]
</script>

<template>
  <AppLayout>
    <LoadState :ready="!!childStore.data" :error="childStore.error" @retry="reload">
    <h1 class="fw-bold mb-1">Hello, {{ parent.firstName }}! 👋</h1>
    <p class="text-muted mb-4">Here's how your child is doing today.</p>

    <div class="row g-4 mb-4">
      <!-- Child card -->
      <div class="col-lg-8">
        <div class="ks-card h-100 d-flex align-items-center gap-3">
          <div class="child-avatar">{{ child.name.charAt(0) }}</div>
          <div class="flex-grow-1">
            <h4 class="fw-bold mb-0">{{ child.name }}</h4>
            <p class="small text-muted mb-1">Age: {{ child.age }} years</p>
            <p class="small mb-2">
              Current Focus: <strong>{{ child.focus }}</strong>
            </p>
            <router-link to="/child" class="btn btn-ks-outline btn-sm px-3">
              View Profile
            </router-link>
          </div>
        </div>
      </div>

      <!-- Overall progress -->
      <div class="col-lg-4">
        <div class="ks-card h-100 d-flex align-items-center justify-content-between">
          <div>
            <h6 class="fw-bold mb-1">Overall Progress</h6>
            <p class="small text-success fw-bold mb-0">Great progress!</p>
            <p class="small text-muted mb-0">Keep it up 🌟</p>
          </div>
          <ProgressRing :value="child.progress" :size="96" />
        </div>
      </div>
    </div>

    <!-- Child mode -->
    <router-link to="/kids" class="kid-cta mb-3">
      <span class="kid-cta-icon"><i class="bi bi-controller"></i></span>
      <span class="flex-grow-1">
        <strong class="d-block">Start playing with {{ child.name }}</strong>
        <span class="small">Big buttons, stars and badges for the child. A grown-up question protects the way back.</span>
      </span>
      <i class="bi bi-chevron-right"></i>
    </router-link>

    <!-- Tiles -->
    <div class="row g-3">
      <div v-for="t in tiles" :key="t.title" class="col-md-4">
        <router-link :to="t.to" class="tile" :class="t.cls">
          <i class="bi tile-icon" :class="t.icon"></i>
          <div>
            <h6 class="fw-bold mb-0">{{ t.title }}</h6>
            <span class="small">{{ t.text }}</span>
          </div>
        </router-link>
      </div>
    </div>

    <!-- Mascot -->
    <div class="mascot-row">
      <div class="bubble">You're doing great!</div>
      <img v-if="bearOk" :src="bearSrc" alt="Bear mascot" class="mascot" @error="bearOk = false" />
      <span v-else class="mascot-emoji">🧸</span>
    </div>
  </LoadState>
  </AppLayout>
</template>

<style scoped>
.child-avatar {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-size: 2rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border: 3px solid #fff;
  box-shadow: var(--ks-shadow);
}

.tile {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 1.25rem;
  border-radius: var(--ks-radius);
  text-decoration: none;
  color: var(--ks-text);
  height: 100%;
  transition: transform 0.2s;
}
.tile:hover { transform: translateY(-4px); }
.tile-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: #fff;
  display: grid;
  place-items: center;
  font-size: 1.4rem;
  flex-shrink: 0;
}
.tile-purple { background: #ece8ff; }
.tile-purple .tile-icon { color: var(--ks-primary); }
.tile-green { background: #def7ef; }
.tile-green .tile-icon { color: #2fae86; }
.tile-blue { background: #e0f0fd; }
.tile-blue .tile-icon { color: #3b92d6; }

.kid-cta {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.1rem 1.25rem;
  border-radius: var(--ks-radius);
  background: linear-gradient(135deg, #7c5cff 0%, #9b8af8 100%);
  color: #fff;
  text-decoration: none;
  box-shadow: 0 10px 24px rgba(124, 92, 255, 0.35);
}
.kid-cta:hover { color: #fff; transform: translateY(-2px); }
.kid-cta-icon {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.22);
  display: grid;
  place-items: center;
  font-size: 1.7rem;
}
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
.mascot { height: 140px; }
.mascot-emoji { font-size: 4rem; }
</style>
