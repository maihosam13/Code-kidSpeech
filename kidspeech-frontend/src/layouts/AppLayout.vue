<script setup>
import { computed } from 'vue'
import AppNavbar from '../components/common/AppNavbar.vue'
import { useSessionStore } from '../stores/session'
import { firstNameOf } from '../utils/names'

const session = useSessionStore()
const role = computed(() => session.role || 'parent')
const userName = computed(() => firstNameOf(session.user?.name))
</script>

<template>
  <div class="app-shell">
    <AppNavbar :role="role" :user-name="userName" />
    <main class="container app-main">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.app-shell { min-height: 100vh; background: var(--ks-bg); }
.app-main { padding-top: 2rem; padding-bottom: 3rem; }
</style>
