// Runs every test file in one process:  npm test
// WARNING: it erases the database named in MONGO_URI_TEST (kidspeech_test by default).
import { after } from 'node:test'
import { closeAll } from './helpers.js'
import './auth.test.js'
import './access.test.js'
import './exercises.test.js'
import './attempts.test.js'
import './notifications-messages.test.js'

after(closeAll)
