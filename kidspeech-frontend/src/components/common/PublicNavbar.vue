<script setup>
import { ref } from 'vue'

const logoOk = ref(true)
const logoSrc = '/images/logo.png'
</script>

<template>
  <nav class="navbar navbar-expand-lg ks-nav sticky-top">
    <div class="container">
      <router-link to="/" class="navbar-brand d-flex align-items-center">
        <img
          v-if="logoOk"
          :src="logoSrc"
          alt="KidSpeech"
          height="40"
          @error="logoOk = false"
        />
        <span v-else class="brand-text">Kid<span>Speech</span></span>
      </router-link>

      <button
        class="navbar-toggler border-0 shadow-none"
        type="button"
        data-bs-toggle="collapse"
        data-bs-target="#publicNav"
        aria-label="Toggle navigation"
      >
        <i class="bi bi-list fs-2"></i>
      </button>

      <div id="publicNav" class="collapse navbar-collapse">
        <ul class="navbar-nav mx-auto gap-lg-3">
          <li class="nav-item"><a class="nav-link active" href="#home">Home</a></li>
          <li class="nav-item"><a class="nav-link" href="#about">About</a></li>
          <li class="nav-item"><a class="nav-link" href="#features">Features</a></li>
          <li class="nav-item"><a class="nav-link" href="#contact">Contact</a></li>
        </ul>

        <div class="d-flex align-items-center gap-3 mt-3 mt-lg-0">
          <button class="icon-btn" type="button" aria-label="Toggle theme">
            <i class="bi bi-moon"></i>
          </button>
          <router-link to="/login" class="nav-login">Login</router-link>
          <router-link to="/signup" class="btn btn-ks btn-sm px-4">Register</router-link>
        </div>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.ks-nav {
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--ks-border);
  padding: 0.6rem 0;
}
.brand-text { font-weight: 800; font-size: 1.5rem; color: var(--ks-primary); }
.brand-text span { color: var(--ks-accent); }

.nav-link { font-weight: 600; font-size: 0.9rem; color: var(--ks-text); }
.nav-link:hover,
.nav-link.active { color: var(--ks-primary); }

.nav-login {
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--ks-primary);
  text-decoration: none;
}
.icon-btn {
  background: transparent;
  border: none;
  font-size: 1.1rem;
  color: var(--ks-muted);
}
</style>
