<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthLayout from '../layouts/AuthLayout.vue'
import { api } from '../api'

const route = useRoute()
const router = useRouter()

const token = typeof route.query.token === 'string' ? route.query.token : ''
const password = ref('')
const confirm = ref('')
const show = ref(false)
const loading = ref(false)
const error = ref('')
const linkProblem = ref(!token) 

async function submit() {
  error.value = ''
  if (password.value.length < 6) {
    error.value = 'The password must be at least 6 characters.'
    return
  }
  if (password.value !== confirm.value) {
    error.value = 'The two passwords do not match.'
    return
  }
  loading.value = true
  try {
    await api.resetPassword(token, password.value)
    router.push({ name: 'login', query: { reset: 1 } })
  } catch (e) {
    error.value = e.message
    if (e.status === 400 && /link/i.test(e.message)) linkProblem.value = true // invalid or expired
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthLayout image="/images/login.png" bubble="Almost there!">
    <h1 class="fw-bold mb-1">Choose a new password</h1>

    <div v-if="linkProblem" class="notice mt-4">
      <i class="bi bi-link-45deg fs-1 text-danger"></i>
      <p class="fw-bold mb-1 mt-2">This link is not valid</p>
      <p class="small text-muted mb-3">
        {{ error || 'The link is broken, expired, or was already used.' }}
      </p>
      <router-link to="/forgot-password" class="btn btn-ks px-4">Request a new link</router-link>
    </div>

    <template v-else>
      <p class="text-muted mb-4">Use at least 6 characters.</p>
      <form novalidate @submit.prevent="submit">
        <div class="mb-3">
          <label class="form-label ks-label" for="pw">New password</label>
          <div class="position-relative">
            <input
              id="pw"
              v-model="password"
              :type="show ? 'text' : 'password'"
              class="form-control ks-input pe-5"
              placeholder="Enter a new password"
              autocomplete="new-password"
            />
            <button type="button" class="eye-btn" aria-label="Show or hide password" @click="show = !show">
              <i class="bi" :class="show ? 'bi-eye-slash' : 'bi-eye'"></i>
            </button>
          </div>
        </div>

        <div class="mb-3">
          <label class="form-label ks-label" for="pw2">Confirm new password</label>
          <input
            id="pw2"
            v-model="confirm"
            :type="show ? 'text' : 'password'"
            class="form-control ks-input"
            placeholder="Repeat the new password"
            autocomplete="new-password"
          />
        </div>

        <p v-if="error" class="text-danger small fw-bold mb-3">{{ error }}</p>

        <button type="submit" class="btn btn-ks w-100 py-2" :disabled="loading">
          {{ loading ? 'Saving...' : 'Save new password' }}
        </button>
      </form>
    </template>
  </AuthLayout>
</template>

<style scoped>
.ks-label { font-weight: 700; font-size: 0.85rem; }
.ks-input {
  border-radius: 12px;
  padding: 0.65rem 0.9rem;
  border: 1.5px solid var(--ks-border);
  font-size: 0.9rem;
}
.ks-input:focus {
  border-color: var(--ks-primary);
  box-shadow: 0 0 0 3px rgba(124, 92, 255, 0.15);
}
.eye-btn {
  position: absolute;
  top: 50%;
  right: 0.75rem;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: var(--ks-muted);
}
.notice {
  background: var(--ks-soft);
  border-radius: var(--ks-radius);
  padding: 1.25rem;
  text-align: center;
}
</style>
