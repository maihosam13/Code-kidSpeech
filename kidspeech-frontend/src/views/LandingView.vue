<script setup>
import { ref } from 'vue'
import PublicNavbar from '../components/common/PublicNavbar.vue'

const heroOk = ref(true)
const heroSrc = '/images/hero.png'

const features = [
  { icon: 'bi-cpu', title: 'AI Assessment', text: 'Accurate pronunciation analysis powered by AI.' },
  { icon: 'bi-person-check', title: 'Therapist Support', text: 'Exercises assigned and reviewed by specialists.' },
  { icon: 'bi-graph-up-arrow', title: 'Track Progress', text: "Follow your child's improvement over time." },
  { icon: 'bi-shield-check', title: 'Safe & Friendly', text: 'A calm, kid-friendly space to practice.' },
]

const steps = [
  { icon: 'bi-clipboard2-check', title: 'Therapist Assigns', text: 'The therapist chooses the target sound and exercises.' },
  { icon: 'bi-play-circle', title: 'Watch & Practice', text: 'Your child watches a short video and learns the sound.' },
  { icon: 'bi-mic', title: 'Record Pronunciation', text: 'Record the voice right inside the website.' },
  { icon: 'bi-robot', title: 'AI Checks & Score', text: 'AI compares the sound and gives friendly feedback.' },
  { icon: 'bi-bar-chart-line', title: 'Track Progress', text: 'See results, stars and improvement every week.' },
]
</script>

<template>
  <PublicNavbar />

  <!-- Hero -->
  <header id="home" class="hero">
    <div class="container">
      <div class="row align-items-center gy-5">
        <div class="col-lg-6">
          <span class="hero-badge">Speech Therapy Made Fun</span>
          <h1 class="hero-title">
            Helping <span class="text-ks">Little Voices</span> Grow Stronger
          </h1>
          <p class="hero-text">
            KidSpeech helps children practice and improve their pronunciation
            through AI-powered assessment and fun, guided exercises, supported by
            their therapist and parents.
          </p>
          <div class="d-flex flex-wrap gap-3">
            <router-link to="/signup" class="btn btn-ks btn-lg px-4">Get Started</router-link>
            <a href="#how" class="btn btn-ks-outline btn-lg px-4">Learn More</a>
          </div>
        </div>

        <div class="col-lg-6 text-center">
          <img
            v-if="heroOk"
            :src="heroSrc"
            alt="Child practicing speech with a parent"
            class="img-fluid hero-img"
            @error="heroOk = false"
          />
          <div v-else class="hero-placeholder">
            <i class="bi bi-image"></i>
            <span>Put hero.png in public/images</span>
          </div>
        </div>
      </div>
    </div>
  </header>

  <!-- Features -->
  <section id="features" class="features">
    <div class="container">
      <div class="row g-4">
        <div v-for="f in features" :key="f.title" class="col-6 col-lg-3">
          <div class="d-flex align-items-start gap-3">
            <div class="feature-icon"><i class="bi" :class="f.icon"></i></div>
            <div>
              <h6 class="fw-bold mb-1">{{ f.title }}</h6>
              <p class="small text-muted mb-0">{{ f.text }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- How it works -->
  <section id="how" class="how">
    <div class="container">
      <div class="d-flex justify-content-between align-items-end mb-4">
        <div>
          <span class="small text-ks fw-bold">Simple Steps</span>
          <h2 class="fw-bold mb-0">How It Works</h2>
        </div>
        <a href="#about" class="text-ks fw-bold small text-decoration-none">
          Learn More <i class="bi bi-arrow-right"></i>
        </a>
      </div>

      <div class="row g-3">
        <div v-for="(s, i) in steps" :key="s.title" class="col-6 col-md-4 col-lg">
          <div class="step-card h-100">
            <div class="step-top">
              <span class="step-num">{{ i + 1 }}</span>
              <div class="step-icon"><i class="bi" :class="s.icon"></i></div>
            </div>
            <h6 class="fw-bold mt-3 mb-1">{{ s.title }}</h6>
            <p class="small text-muted mb-0">{{ s.text }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <footer id="contact" class="footer">
    <div class="container text-center small text-muted">
      © 2026 KidSpeech. Small steps, big voices.
    </div>
  </footer>
</template>

<style scoped>
.hero {
  padding: 4rem 0 3rem;
  background: linear-gradient(180deg, #f3efff 0%, var(--ks-bg) 100%);
}
.hero-badge {
  display: inline-block;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-weight: 700;
  font-size: 0.8rem;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  margin-bottom: 1rem;
}
.hero-title {
  font-weight: 800;
  font-size: clamp(2rem, 5vw, 3.2rem);
  line-height: 1.15;
  margin-bottom: 1rem;
}
.hero-text {
  color: var(--ks-muted);
  font-size: 1.05rem;
  max-width: 480px;
  margin-bottom: 1.75rem;
}
.hero-img { max-height: 380px; }
.hero-placeholder {
  height: 320px;
  border: 2px dashed var(--ks-secondary);
  border-radius: var(--ks-radius-lg);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  color: var(--ks-secondary);
  font-weight: 600;
}
.hero-placeholder i { font-size: 2.5rem; }

.features { padding: 2rem 0; background: var(--ks-surface); }
.feature-icon {
  flex: 0 0 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--ks-soft);
  color: var(--ks-primary);
  display: grid;
  place-items: center;
  font-size: 1.25rem;
}

.how { padding: 3.5rem 0; }
.step-card {
  background: var(--ks-surface);
  border-radius: var(--ks-radius);
  box-shadow: var(--ks-shadow);
  padding: 1.1rem;
  transition: transform 0.2s;
}
.step-card:hover { transform: translateY(-4px); }
.step-top { display: flex; justify-content: space-between; align-items: center; }
.step-num {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--ks-primary);
  color: #fff;
  font-weight: 700;
  font-size: 0.8rem;
  display: grid;
  place-items: center;
}
.step-icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: var(--ks-soft);
  color: var(--ks-primary);
  display: grid;
  place-items: center;
  font-size: 1.5rem;
}

.footer { padding: 1.5rem 0; border-top: 1px solid var(--ks-border); }
</style>
