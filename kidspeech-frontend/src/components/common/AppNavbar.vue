<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useSessionStore } from '../../stores/session'
import ChildSwitcher from './ChildSwitcher.vue'
import NotificationBell from './NotificationBell.vue'

const props = defineProps({
  role: { type: String, default: 'parent' },
  userName: { type: String, default: 'Mai' },
})

const session = useSessionStore()
const logoOk = ref(true)
const logoSrc = '/images/logo.png'

const route = useRoute()

const links = computed(() =>
  props.role === 'therapist'
    ? [
        { to: '/therapist', label: 'Patients', names: ['therapist-dashboard', 'therapist-patient'] },
        { to: '/therapist/exercises', label: 'Exercises', names: ['therapist-exercises'] },
        { to: '/messages', label: 'Messages', names: ['messages'] },
      ]
    : [
        { to: '/dashboard', label: 'Home', names: ['parent-dashboard', 'child-profile'] },
        { to: '/progress', label: 'Progress', names: ['progress'] },
        { to: '/exercises', label: 'Exercises', names: ['exercises', 'practice', 'results'] },
      ]
)

const roleLabel = computed(() => (props.role === 'therapist' ? 'Therapist' : 'Parent'))
const initial = computed(() => props.userName.charAt(0).toUpperCase())
</script>

<template>
  <nav class="navbar navbar-expand-lg app-nav sticky-top">
    <div class="container">
      <router-link to="/" class="navbar-brand d-flex align-items-center">
        <img
          v-if="logoOk"
          :src="logoSrc"
          alt="KidSpeech"
          height="36"
          @error="logoOk = false"
        />
        <span v-else class="brand-text">Kid<span>Speech</span></span>
      </router-link>

      <button
        class="navbar-toggler border-0 shadow-none"
        type="button"
        data-bs-toggle="collapse"
        data-bs-target="#appNav"
        aria-label="Toggle navigation"
      >
        <i class="bi bi-list fs-2"></i>
      </button>

      <div id="appNav" class="collapse navbar-collapse">
        <ul class="navbar-nav mx-auto gap-lg-4">
          <li v-for="l in links" :key="l.to" class="nav-item">
            <router-link :to="l.to" class="nav-link" :class="{ active: l.names.includes(route.name) }">{{ l.label }}</router-link>
          </li>
        </ul>

        <ChildSwitcher v-if="role === 'parent'" class="mt-3 mt-lg-0 me-lg-2" />
        <NotificationBell class="mt-3 mt-lg-0 me-lg-2" />

        <div class="dropdown mt-3 mt-lg-0">
          <button
            class="user-btn dropdown-toggle"
            type="button"
            data-bs-toggle="dropdown"
            aria-expanded="false"
          >
            <span class="avatar">{{ initial }}</span>
            <span class="d-none d-sm-inline fw-bold small">{{ roleLabel }}</span>
          </button>
          <ul class="dropdown-menu dropdown-menu-end shadow border-0">
            <li>
              <router-link to="/settings" class="dropdown-item">
                <i class="bi bi-gear me-2"></i>Settings
              </router-link>
            </li>
            <li>
              <router-link to="/messages" class="dropdown-item">
                <i class="bi bi-chat-dots me-2"></i>Messages
              </router-link>
            </li>
            <li><hr class="dropdown-divider" /></li>
            <li>
              <router-link to="/login" class="dropdown-item text-danger" @click="session.logout()">
                <i class="bi bi-box-arrow-right me-2"></i>Logout
              </router-link>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.app-nav {
  background: #fff;
  border-bottom: 1px solid var(--ks-border);
  padding: 0.55rem 0;
}
.brand-text { font-weight: 800; font-size: 1.4rem; color: var(--ks-primary); }
.brand-text span { color: var(--ks-accent); }

.nav-link {
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--ks-text);
  position: relative;
}
.nav-link:hover { color: var(--ks-primary); }
.nav-link.active { color: var(--ks-primary); }
.nav-link.active::after {
  content: '';
  position: absolute;
  left: 0.5rem;
  right: 0.5rem;
  bottom: 0;
  height: 2px;
  border-radius: 2px;
  background: var(--ks-primary);
}

.user-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: none;
  color: var(--ks-text);
}
.avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--ks-primary);
  color: #fff;
  font-weight: 800;
  display: grid;
  place-items: center;
}
</style>
