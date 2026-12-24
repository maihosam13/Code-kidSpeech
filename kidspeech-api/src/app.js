import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import swaggerUi from 'swagger-ui-express'
import { config, paths } from './config.js'
import { openApiSpec } from './docs/openapi.js'
import { errorHandler, notFound } from './middleware/error.js'
import routes from './routes/index.js'

export const app = express()

// This server only sends JSON, so the page-security (CSP) header is not needed
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({ origin: config.clientUrl }))
app.use(express.json({ limit: '1mb' }))

// Only the clinic's own teaching videos are public. Reference and child recordings are private.
app.use('/uploads/videos', express.static(paths.videos))

app.get('/api/health', (req, res) => res.json({ ok: true, name: 'kidspeech-api', version: 'v1' }))

// API documentation (Swagger UI)
app.get('/api/openapi.json', (req, res) => res.json(openApiSpec))
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { customSiteTitle: 'KidSpeech API' }))

// Versioned API. "/api" stays as an alias of "/api/v1", so nothing that already uses it breaks.
app.use('/api/v1', routes)
app.use('/api', routes)

app.use(notFound)
app.use(errorHandler)
