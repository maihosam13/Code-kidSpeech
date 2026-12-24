<script setup>
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import { useChildStore } from '../stores/child'
import { useSessionStore } from '../stores/session'
import ProgressRing from '../components/common/ProgressRing.vue'
import ReportPanel from '../components/common/ReportPanel.vue'
import { achievementsOf, soundStatsOf, summaryOf } from '../utils/childData'

const session = useSessionStore()
const childStore = useChildStore()
const reload = () => childStore.load(session.child.id)
onMounted(reload)

const summary = computed(() => summaryOf(childStore.data))
const child = computed(() => ({ ...childStore.data?.child, progress: summary.value.progress }))
const soundScores = computed(() =>
  soundStatsOf(childStore.data?.child, summary.value.items, summary.value.attempts)
)
const achievements = computed(() => achievementsOf(summary.value.items, summary.value.attempts))

const girlSrc = '/images/girl.png'
const girlOk = ref(true)
</script>

<template>
  <AppLayout>
    <LoadState :ready="!!childStore.data" :error="childStore.error" @retry="reload">
    <h1 class="fw-bold mb-1">Progress Reports</h1>
    <p class="text-muted mb-4">See how {{ child.name }} is improving over time.</p>

    <div class="row g-4">
      <!-- Overall progress -->
      <div class="col-lg-3">
        <div class="ks-card h-100 text-center d-flex flex-column align-items-center">
          <ProgressRing :value="child.progress" :size="120" :stroke="11" />
          <h6 class="fw-bold mt-3 mb-0">Overall Progress</h6>

          <div class="girl-wrap mt-auto">
            <div class="bubble">You're making great progress!</div>
            <img v-if="girlOk" :src="girlSrc" alt="Girl mascot" class="girl" @error="girlOk = false" />
            <span v-else class="girl-emoji">👧</span>
          </div>
        </div>
      </div>

      <!-- Scores chart -->
      <div class="col-lg-5">
        <div class="ks-card h-100">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h6 class="fw-bold mb-0">Pronunciation Scores</h6>
            <div class="legend">
              <span><i class="dot dot-light"></i> First attempts</span>
              <span><i class="dot dot-main"></i> Latest attempts</span>
            </div>
          </div>

          <div class="chart">
            <div class="y-axis">
              <span>100</span><span>75</span><span>50</span><span>25</span><span>0</span>
            </div>
            <div class="plot">
              <div v-for="s in soundScores" :key="s.sound" class="group">
                <div class="bars">
                  <div v-if="s.before !== null" class="bar bar-light" :style="{ height: s.before + '%' }" :title="`${s.before}%`"></div>
                  <div v-if="s.now !== null" class="bar bar-main" :style="{ height: s.now + '%' }" :title="`${s.now}%`"></div>
                </div>
                <span class="label">{{ s.label }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Achievements -->
      <div class="col-lg-4">
        <div class="ks-card h-100">
          <h6 class="fw-bold mb-3">Recent Achievements</h6>
          <ul class="list-unstyled mb-0">
            <li v-for="a in achievements" :key="a.text" class="achievement">
              <span class="ach-icon" :style="{ background: a.color + '22', color: a.color }">
                <i class="bi" :class="a.icon"></i>
              </span>
              <span class="fw-bold small">{{ a.text }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  <ReportPanel class="mt-4" :child-id="session.child.id" />
    </LoadState>
  </AppLayout>
</template>

<style scoped>
.girl-wrap {
  position: relative;
  padding-top: 3.2rem;
  display: flex;
  justify-content: center;
}
.bubble {
  position: absolute;
  top: 0;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-weight: 800;
  font-size: 0.75rem;
  padding: 0.4rem 0.8rem;
  border-radius: 14px;
  max-width: 170px;
}
.girl { max-height: 130px; }
.girl-emoji { font-size: 4rem; }

.legend { display: flex; gap: 0.9rem; font-size: 0.75rem; color: var(--ks-muted); }
.dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 3px;
  margin-right: 0.25rem;
}
.dot-light { background: #cfc5ff; }
.dot-main { background: var(--ks-primary); }

.chart { display: flex; gap: 0.6rem; height: 230px; }
.y-axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  font-size: 0.7rem;
  color: var(--ks-muted);
  padding-bottom: 1.6rem;
}
.plot {
  flex: 1;
  display: flex;
  justify-content: space-around;
  border-left: 1px solid var(--ks-border);
}
.group {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.bars {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 5px;
  border-bottom: 1px solid var(--ks-border);
}
.bar { width: 16px; border-radius: 6px 6px 0 0; transition: height 0.5s; }
.bar-light { background: #cfc5ff; }
.bar-main { background: var(--ks-primary); }
.label { font-size: 0.8rem; font-weight: 700; margin-top: 0.4rem; height: 1.2rem; }

.achievement {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.65rem 0;
}
.achievement + .achievement { border-top: 1px solid var(--ks-border); }
.ach-icon {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 1.1rem;
  flex-shrink: 0;
}
</style>
