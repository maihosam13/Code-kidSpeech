<script setup>
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import { api } from '../api'
import { isToday, relativeDay } from '../utils/childData'

const imgSrc = '/images/therapist.png'
const imgOk = ref(true)
const query = ref('')

const list = ref(null)
const error = ref('')

const requests = ref([]) 
const answering = ref('')

async function reload() {
  error.value = ''
  try {
    const [kids, reqs] = await Promise.all([api.children(), api.therapistRequests('pending')])
    list.value = kids.children
    requests.value = reqs.requests
  } catch (e) {
    error.value = e.message
  }
}

// accept or decline a request: an accepted child appears in the table below
async function answer(r, action) {
  answering.value = r.id
  try {
    await api.answerRequest(r.id, action)
    await reload()
  } catch (e) {
    error.value = e.message
  } finally {
    answering.value = ''
  }
}
onMounted(reload)

const patients = computed(() =>
  (list.value || []).map((c) => {
    const last = c.lastActivity ? new Date(c.lastActivity).getTime() : null
    return { ...c, lastActive: relativeDay(last), activeToday: isToday(last) }
  })
)

const stats = computed(() => [
  { icon: 'bi-people', value: patients.value.length, label: 'Total Patients', cls: 'st-purple' },
  { icon: 'bi-activity', value: patients.value.filter((p) => p.activeToday).length, label: 'Active Today', cls: 'st-green' },
  { icon: 'bi-exclamation-triangle', value: patients.value.filter((p) => p.progress < 50).length, label: 'Need Attention', cls: 'st-orange' },
])

const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? patients.value.filter((p) => p.name.toLowerCase().includes(q)) : patients.value
})

function barColor(p) {
  if (p >= 70) return '#4FD1A5'
  if (p >= 50) return '#F4B860'
  return '#E76F51'
}
</script>

<template>
  <AppLayout>
    <LoadState :ready="!!list" :error="error" @retry="reload">
    <div class="head">
      <div>
        <h1 class="fw-bold mb-1">Therapist Dashboard</h1>
        <p class="text-muted mb-0">Manage your patients and follow their progress.</p>
      </div>
      <img v-if="imgOk" :src="imgSrc" alt="Therapist" class="head-img" @error="imgOk = false" />
      <span v-else class="head-emoji">👩‍⚕️</span>
    </div>

    <!-- Link requests -->
    <div v-if="requests.length" class="ks-card mt-3">
      <h6 class="fw-bold mb-3"><i class="bi bi-person-plus me-1 text-ks"></i> Link requests ({{ requests.length }})</h6>
      <div v-for="r in requests" :key="r.id" class="request-row">
        <div class="flex-grow-1">
          <div class="fw-bold">
            {{ r.child.name }}
            <span class="text-muted small">· {{ r.child.age }} years · {{ r.child.language === 'ar' ? 'Arabic' : 'English' }}</span>
          </div>
          <div class="small text-muted">From {{ r.parent.name }}<span v-if="r.message"> — "{{ r.message }}"</span></div>
        </div>
        <button type="button" class="btn btn-ks btn-sm px-3" :disabled="answering === r.id" @click="answer(r, 'accept')">Accept</button>
        <button type="button" class="btn btn-ks-outline btn-sm px-3" :disabled="answering === r.id" @click="answer(r, 'reject')">Decline</button>
      </div>
    </div>

    <!-- Stats -->
    <div class="row g-3 my-3">
      <div v-for="s in stats" :key="s.label" class="col-md-4">
        <div class="ks-card stat">
          <div class="stat-icon" :class="s.cls"><i class="bi" :class="s.icon"></i></div>
          <div>
            <div class="stat-value">{{ s.value }}</div>
            <div class="small text-muted">{{ s.label }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Patients -->
    <div class="ks-card">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h5 class="fw-bold mb-0">My Patients</h5>
        <div class="search">
          <i class="bi bi-search"></i>
          <input v-model="query" type="text" placeholder="Search by name" aria-label="Search patients" />
        </div>
      </div>

      <div class="table-responsive">
        <table class="table align-middle mb-0">
          <thead>
            <tr>
              <th>Name</th>
              <th>Age</th>
              <th style="min-width: 160px">Progress</th>
              <th>Last Activity</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in visible" :key="p.id">
              <td>
                <div class="d-flex align-items-center gap-2">
                  <span class="avatar">{{ p.name.charAt(0) }}</span>
                  <span class="fw-bold">{{ p.name }}</span>
                </div>
              </td>
              <td>{{ p.age }} years</td>
              <td>
                <div class="d-flex align-items-center gap-2">
                  <div class="bar">
                    <div class="bar-fill" :style="{ width: p.progress + '%', background: barColor(p.progress) }"></div>
                  </div>
                  <span class="small fw-bold">{{ p.progress }}%</span>
                </div>
              </td>
              <td class="small text-muted">{{ p.lastActive }}</td>
              <td class="text-end">
                <router-link :to="`/therapist/patients/${p.id}`" class="btn btn-ks-outline btn-sm px-3">View</router-link>
              </td>
            </tr>
            <tr v-if="!visible.length">
              <td colspan="5" class="text-center text-muted py-4">
                {{ patients.length ? 'No patients match your search.' : 'No patients yet. A child appears here after you accept a link request from her mother.' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </LoadState>
  </AppLayout>
</template>

<style scoped>
.request-row { display: flex; align-items: center; flex-wrap: wrap; gap: 0.7rem; padding: 0.7rem 0; border-top: 1px solid var(--ks-border); }
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.head-img { height: 110px; }
.head-emoji { font-size: 4rem; }

.stat { display: flex; align-items: center; gap: 1rem; }
.stat-icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 1.5rem;
}
.st-purple { background: #ece8ff; color: var(--ks-primary); }
.st-green { background: #def7ef; color: #2fae86; }
.st-orange { background: #fdeee6; color: var(--ks-attention); }
.stat-value { font-size: 1.7rem; font-weight: 800; line-height: 1.1; }

.search {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border: 1.5px solid var(--ks-border);
  border-radius: 999px;
  padding: 0.3rem 0.9rem;
  color: var(--ks-muted);
}
.search input {
  border: none;
  outline: none;
  background: transparent;
  font-size: 0.85rem;
  width: 150px;
}

.table th {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--ks-muted);
  border-bottom-color: var(--ks-border);
}
.avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-weight: 800;
  display: grid;
  place-items: center;
}
.bar {
  flex: 1;
  height: 7px;
  border-radius: 99px;
  background: #eef0f6;
  overflow: hidden;
}
.bar-fill { height: 100%; border-radius: 99px; }
</style>
