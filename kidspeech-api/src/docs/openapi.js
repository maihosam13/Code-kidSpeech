

const ROLES = { parent: 'Mother', therapist: 'Therapist' }

// body: { "field*": "type" }  ("*" = required).  types: string, integer, boolean, file, array<string>, or [enum values]
const ep = (method, path, tag, summary, o = {}) => ({ method, path, tag, summary, ...o })

const endpoints = [
  // Auth
  ep('post', '/auth/register', 'Auth', 'Create an account (a mother also gets her first child)', { public: true, body: { 'name*': 'string', 'email*': 'string', 'password*': 'string', role: ['parent', 'therapist'], language: ['ar', 'en'], childName: 'string', childAge: 'integer', specialty: 'string' } }),
  ep('post', '/auth/login', 'Auth', 'Login. Returns a JWT token', { public: true, body: { 'email*': 'string', 'password*': 'string' } }),
  ep('get', '/auth/me', 'Auth', 'The logged in user (and the children of a mother)'),
  ep('post', '/auth/forgot-password', 'Auth', 'Email a password reset link (same answer for unknown emails)', { public: true, body: { 'email*': 'string' } }),
  ep('post', '/auth/reset-password', 'Auth', 'Set a new password with the token from the email', { public: true, body: { 'token*': 'string', 'password*': 'string' } }),
  ep('patch', '/users/me', 'Account', 'Change name, email, language, notification preferences or therapist profile', { body: { name: 'string', email: 'string', language: ['ar', 'en'], prefs: 'object', profile: 'object' } }),
  ep('patch', '/users/me/password', 'Account', 'Change the password (returns a fresh token)', { body: { 'currentPassword*': 'string', 'newPassword*': 'string' } }),

  // Children
  ep('get', '/children', 'Children', 'Mother: her children. Therapist: only the children linked to her'),
  ep('post', '/children', 'Children', 'Add a child', { roles: ['parent'], body: { 'name*': 'string', 'age*': 'integer', language: ['ar', 'en'], observedDifficulties: 'string' } }),
  ep('get', '/children/{id}', 'Children', 'One child with every assigned step, its status and attempts'),
  ep('patch', '/children/{id}', 'Children', 'Mother: name, age, language, observed difficulties. Therapist: assign sounds', { body: { name: 'string', age: 'integer', language: ['ar', 'en'], observedDifficulties: 'string', sounds: 'array<string>' } }),
  ep('get', '/children/{id}/report', 'Progress', 'Progress report (totals, scores over time, per exercise, recommendations)', { query: { days: 'integer' } }),
  ep('get', '/children/{id}/recommendations', 'Progress', 'Rule-based exercise suggestions (not a replacement for the therapist)'),
  ep('get', '/children/{id}/attempts', 'Attempts', 'Attempt history of a child', { query: { exerciseId: 'string', limit: 'integer' } }),

  // Therapist link
  ep('get', '/therapists', 'Therapist link', 'Look for a therapist', { roles: ['parent'], query: { q: 'string' } }),
  ep('get', '/therapist/dashboard', 'Therapist link', 'Dashboard of the therapist (linked children only)', { roles: ['therapist'] }),
  ep('post', '/children/{id}/therapist-requests', 'Therapist link', 'Ask a therapist to follow the child', { roles: ['parent'], body: { 'therapistId*': 'string', message: 'string' } }),
  ep('get', '/therapist-requests', 'Therapist link', 'Requests of the mother, or requests sent to the therapist', { query: { status: ['pending', 'accepted', 'rejected', 'cancelled', 'ended'] } }),
  ep('patch', '/therapist-requests/{id}', 'Therapist link', 'accept / reject (therapist), cancel (mother), end (either)', { body: { 'action*': ['accept', 'reject', 'cancel', 'end'] } }),

  // Assignments
  ep('get', '/children/{id}/assignments', 'Assigned exercises', 'Exercises assigned to the child'),
  ep('post', '/children/{id}/assignments', 'Assigned exercises', 'Assign exercises (a list, or a whole sound)', { roles: ['therapist'], body: { exerciseIds: 'array<string>', sound: 'string', maxAttempts: 'integer', note: 'string' } }),
  ep('delete', '/children/{id}/assignments/{exerciseId}', 'Assigned exercises', 'Remove an assignment (the history stays)', { roles: ['therapist'] }),

  // Exercises
  ep('get', '/exercises', 'Exercises', 'List exercises', { roles: ['therapist'], query: { lang: ['ar', 'en'], sound: 'string', active: 'boolean' } }),
  ep('post', '/exercises', 'Exercises', 'Create an exercise (YouTube link and/or own video file)', { roles: ['therapist'], multipart: true, body: { 'key*': 'string', 'lang*': ['ar', 'en'], 'sound*': 'string', 'soundLabel*': 'string', 'title*': 'string', 'level*': 'integer', 'order*': 'integer', targetText: 'string', difficulty: ['easy', 'medium', 'hard'], desc: 'string', say: 'string', youtubeUrl: 'string', video: 'file', minAttempts: 'integer', window: 'integer', avgScore: 'integer' } }),
  ep('get', '/exercises/{id}', 'Exercises', 'One exercise', { roles: ['therapist'] }),
  ep('patch', '/exercises/{id}', 'Exercises', 'Edit, activate or deactivate an exercise', { roles: ['therapist'], multipart: true, body: { title: 'string', isActive: 'boolean', difficulty: ['easy', 'medium', 'hard'], youtubeUrl: 'string', video: 'file', level: 'integer', order: 'integer' } }),
  ep('delete', '/exercises/{id}', 'Exercises', 'Delete an exercise (409 if it has attempts: deactivate it)', { roles: ['therapist'] }),

  // Reference audio
  ep('get', '/exercises/{id}/references', 'Reference audio', 'List the reference recordings of an exercise', { roles: ['therapist'] }),
  ep('post', '/exercises/{id}/references', 'Reference audio', 'Upload a reference recording (WAV, private storage)', { roles: ['therapist'], multipart: true, body: { 'audio*': 'file', targetText: 'string', label: 'string', lang: ['ar', 'en'] } }),
  ep('get', '/exercises/{id}/references/{refId}/audio', 'Reference audio', 'Listen to a reference recording', { roles: ['therapist'] }),
  ep('delete', '/exercises/{id}/references/{refId}', 'Reference audio', 'Delete a reference recording', { roles: ['therapist'] }),

  // Attempts
  ep('post', '/attempts', 'Attempts', 'Send the child recording: it is analysed and saved. Sending the same clientAttemptId again is safe', { roles: ['parent'], multipart: true, body: { 'audio*': 'file', 'exerciseId*': 'string', childId: 'string', clientAttemptId: 'string' } }),
  ep('get', '/attempts/{id}', 'Attempts', 'One attempt'),

  // Notifications
  ep('get', '/notifications', 'Notifications', 'My notifications', { query: { unread: 'boolean', limit: 'integer' } }),
  ep('get', '/notifications/unread-count', 'Notifications', 'How many are unread'),
  ep('post', '/notifications/read-all', 'Notifications', 'Mark all as read'),
  ep('patch', '/notifications/{id}/read', 'Notifications', 'Mark one as read'),

  // Messages
  ep('get', '/messages/threads', 'Messages', 'My conversations (one per child)'),
  ep('get', '/messages/threads/{childId}', 'Messages', 'The messages of a conversation'),
  ep('post', '/messages/threads/{childId}', 'Messages', 'Send a message (needs a linked therapist)', { body: { 'text*': 'string' } }),
]

function schemaOf(type) {
  if (Array.isArray(type)) return { type: 'string', enum: type }
  if (type === 'file') return { type: 'string', format: 'binary' }
  if (type === 'array<string>') return { type: 'array', items: { type: 'string' } }
  return { type }
}

function objectSchema(fields) {
  const properties = {}
  const required = []
  for (const [rawKey, type] of Object.entries(fields)) {
    const key = rawKey.replace('*', '')
    properties[key] = schemaOf(type)
    if (rawKey.endsWith('*')) required.push(key)
  }
  return { type: 'object', properties, ...(required.length ? { required } : {}) }
}

function build() {
  const paths = {}

  for (const e of endpoints) {
    const parameters = [...e.path.matchAll(/\{(\w+)\}/g)].map((m) => ({
      name: m[1], in: 'path', required: true, schema: { type: 'string' },
    }))
    for (const [name, type] of Object.entries(e.query || {})) {
      parameters.push({ name, in: 'query', required: false, schema: schemaOf(type) })
    }

    const roles = e.roles?.map((r) => ROLES[r]).join(', ')
    const operation = {
      tags: [e.tag],
      summary: e.summary,
      ...(roles ? { description: `Allowed role: ${roles}.` } : {}),
      security: e.public ? [] : [{ bearerAuth: [] }],
      ...(parameters.length ? { parameters } : {}),
      responses: {
        200: { description: 'Success' },
        400: { description: 'Invalid data (code: validation_error)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        ...(e.public ? {} : { 401: { description: 'Not logged in or session expired' }, 403: { description: 'Not allowed (wrong role, or not your child)' } }),
        404: { description: 'Not found' },
      },
    }

    if (e.body) {
      const type = e.multipart ? 'multipart/form-data' : 'application/json'
      operation.requestBody = { required: true, content: { [type]: { schema: objectSchema(e.body) } } }
    }

    ;(paths[e.path] ||= {})[e.method] = operation
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'KidSpeech API',
      version: '1.0.0',
      description:
        'Backend of KidSpeech: speech training for children (3-10), with a therapist.\n\n' +
        'Click **Authorize** and paste the token you get from /auth/login. ' +
        'The pronunciation score is a training indicator (how similar the child recording is to the reference), not a medical diagnosis.',
    },
    servers: [{ url: '/api/v1' }],
    tags: [...new Set(endpoints.map((e) => e.tag))].map((name) => ({ name })),
    paths,
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      schemas: {
        Error: {
          type: 'object',
          properties: { message: { type: 'string' }, code: { type: 'string' }, details: { type: 'object' } },
        },
      },
    },
  }
}

export const openApiSpec = build()
export const documentedEndpoints = endpoints
