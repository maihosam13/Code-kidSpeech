<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthLayout from '../layouts/AuthLayout.vue'
import { useSessionStore } from '../stores/session'

const router = useRouter()
const route = useRoute()
const resetDone = route.query.reset === '1' 
const session = useSessionStore()
const loginImg = '/images/login.png'

const form = ref({ identifier: '', password: '', remember: false })
const showPassword = ref(false)
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  const email = form.value.identifier.trim()
  if (!email || !form.value.password) {
    error.value = 'Please enter your email and password.'
    return
  }
  loading.value = true
  try {
    await session.login(email, form.value.password)
    router.push(session.role === 'therapist' ? '/therapist' : '/dashboard')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthLayout :image="loginImg" bubble="You can do it!">
    <h1 class="fw-bold mb-1">Welcome Back!</h1>
    <p class="text-muted mb-4">Log in to continue your child's speech journey.</p>

    <form @submit.prevent="submit" novalidate>
      <div class="mb-3">
        <label class="form-label ks-label" for="identifier">Email</label>
        <input
          id="identifier"
          v-model="form.identifier"
          type="text"
          class="form-control ks-input"
          placeholder="Enter your email"
          autocomplete="email"
        />
      </div>

      <div class="mb-3">
        <label class="form-label ks-label" for="password">Password</label>
        <div class="position-relative">
          <input
            id="password"
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            class="form-control ks-input pe-5"
            placeholder="Enter your password"
            autocomplete="current-password"
          />
          <button
            type="button"
            class="eye-btn"
            aria-label="Show or hide password"
            @click="showPassword = !showPassword"
          >
            <i class="bi" :class="showPassword ? 'bi-eye-slash' : 'bi-eye'"></i>
          </button>
        </div>
      </div>

      <div class="d-flex justify-content-between align-items-center mb-3">
        <div class="form-check">
          <input id="remember" v-model="form.remember" type="checkbox" class="form-check-input" />
          <label class="form-check-label small" for="remember">Remember me</label>
        </div>
        <router-link to="/forgot-password" class="small fw-bold text-ks text-decoration-none">
          Forgot password?
        </router-link>
      </div>

      <p v-if="error" class="text-danger small mb-3">{{ error }}</p>
      <p v-if="resetDone" class="text-success small fw-bold mb-3">
        Your password was changed. Please login with the new one.
      </p>


      <button type="submit" class="btn btn-ks w-100 py-2" :disabled="loading">
        {{ loading ? 'Please wait...' : 'Login' }}
      </button>

      <p class="text-center small mt-4 mb-0">
        Don't have an account?
        <router-link to="/signup" class="fw-bold text-ks text-decoration-none">Register</router-link>
      </p>
    </form>
  </AuthLayout>
</template>

<style scoped>
.ks-label { font-weight: 700; font-size: 0.85rem; }
.demo-hint {
  font-size: 0.75rem;
  color: var(--ks-muted);
  background: var(--ks-bg);
  border-radius: 12px;
  padding: 0.55rem 0.8rem;
  margin-bottom: 1rem;
}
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
.form-check-input:checked {
  background-color: var(--ks-primary);
  border-color: var(--ks-primary);
}
</style>