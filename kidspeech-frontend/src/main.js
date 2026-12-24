import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './assets/styles/variables.css'
import './assets/styles/base.css'
import App from './App.vue'
import router from './router'
import { setUnauthorizedHandler } from './api/client'
import { useSessionStore } from './stores/session'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia).use(router)

// Expired or invalid session: logout and go to the login page
const session = useSessionStore(pinia)
setUnauthorizedHandler(() => {
  session.logout()
  router.push({ name: 'login' })
})

app.mount('#app')
