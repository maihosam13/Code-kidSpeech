import { createRouter, createWebHistory } from 'vue-router'
import { useSessionStore } from '../stores/session'

const routes = [
  { path: '/', name: 'landing', component: () => import('../views/LandingView.vue') },
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue') },
  { path: '/signup', name: 'signup', component: () => import('../views/SignupView.vue') },
  { path: '/forgot-password', name: 'forgot-password', component: () => import('../views/ForgotPasswordView.vue') },
  { path: '/reset-password', name: 'reset-password', component: () => import('../views/ResetPasswordView.vue') },
  { path: '/dashboard', name: 'parent-dashboard', component: () => import('../views/ParentDashboardView.vue') },
  { path: '/child', name: 'child-profile', component: () => import('../views/ChildProfileView.vue') },
  { path: '/exercises', name: 'exercises', component: () => import('../views/AssignedExercisesView.vue') },
  { path: '/exercises/:id', name: 'practice', component: () => import('../views/ExercisePracticeView.vue') },
  { path: '/results', name: 'results', component: () => import('../views/ResultsView.vue') },
  { path: '/progress', name: 'progress', component: () => import('../views/ProgressView.vue') },
  { path: '/kids', name: 'kids-home', component: () => import('../views/KidHomeView.vue') },
  { path: '/kids/play/:id', name: 'kids-play', component: () => import('../views/KidPlayView.vue') },
  { path: '/messages', name: 'messages', component: () => import('../views/MessagesView.vue') },
  { path: '/settings', name: 'settings', component: () => import('../views/SettingsView.vue') },

  { path: '/therapist', name: 'therapist-dashboard', component: () => import('../views/TherapistDashboardView.vue') },
  { path: '/therapist/exercises', name: 'therapist-exercises', component: () => import('../views/TherapistExercisesView.vue') },
  { path: '/therapist/patients/:id', name: 'therapist-patient', component: () => import('../views/TherapistPatientView.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

const PUBLIC = ['landing', 'login', 'signup', 'forgot-password', 'reset-password']
const PARENT_ONLY = ['parent-dashboard', 'child-profile', 'exercises', 'practice', 'results', 'progress', 'kids-home', 'kids-play']

router.beforeEach(async (to) => {
  const session = useSessionStore()
  await session.init() 

  const home = () => ({ name: session.role === 'therapist' ? 'therapist-dashboard' : 'parent-dashboard' })

  if (PUBLIC.includes(to.name)) {
    return session.loggedIn && ['login', 'signup'].includes(to.name) ? home() : true
  }
  if (!session.loggedIn) return { name: 'login' }
  if (String(to.name).startsWith('therapist') && session.role !== 'therapist') return home()
  if (PARENT_ONLY.includes(to.name) && session.role !== 'parent') return home()
  return true
})

export default router
