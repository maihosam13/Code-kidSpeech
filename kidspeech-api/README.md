# KidSpeech API

Backend of KidSpeech, a web app that helps children (3 to 10 years) practise pronunciation and lets a
speech therapist follow their progress.

**Stack:** Node.js (ES modules) · Express 4 · MongoDB (Mongoose) · JWT · bcrypt · zod · Swagger/OpenAPI ·
a separate Python service for the audio analysis (wav2vec2-base + DTW).

> The pronunciation score is a **training indicator** (how similar the child's recording is to a reference
> recording). It is **not a diagnosis**, and it is not assumed to equal "pronunciation accuracy" until the
> method is tested on real recordings (see *AI service* below).

## Run it

    npm install
    Copy-Item .env.example .env       # then open .env and set JWT_SECRET (a long random text)
    npm run seed -- --demo            # exercises + demo accounts (safe to run again)
    npm run dev                       # http://localhost:5000     docs: http://localhost:5000/api/docs
    npm run smoke                     # in a second terminal: checks the running API from start to end

MongoDB must be running. Demo accounts (password `123456`): `therapist@example.com`, `mai@example.com`,
`lila@example.com`, `youssef@example.com` (the mothers are already linked to the therapist).

| Script | What it does |
|---|---|
| `npm run dev` / `start` | start the API (with / without auto-restart) |
| `npm run seed` | exercises from `seed-data/` + demo therapist (`-- --demo`: demo mothers, links, assignments) |
| `npm run migrate` | moves data from the first version of the database to this design (see *Upgrading*) |
| `npm test` | all automatic tests (needs MongoDB; uses the **separate** database `MONGO_URI_TEST`, which is erased) |
| `npm run test:unit` | tests of the pure logic only (no database needed) |
| `npm run smoke` | end-to-end check of a running API |
| `npm run check:storage` | checks that reference-recording storage works (local folder or Cloudinary) |

## Folders

    src/
      app.js, server.js, config.js, constants.js
      models/        MongoDB collections and their indexes
      validators/    zod schemas: every input is checked before it reaches a controller
      routes/        URLs, who may call them, rate limits
      controllers/   thin: read the request, call a service, send the answer
      services/      the real work: access rules, progress, attempts + AI, storage, notifications, reports
      middleware/    auth (JWT + roles), validation, uploads, rate limit, error handler
      utils/         pure functions (WAV check, YouTube links, progress rules, recommendations): easy to test
      docs/openapi.js  the API documentation
    scripts/         seed, migrate, smoke, check-storage
    tests/           automatic tests

The audio analysis (`services/attempt.service.js`, `services/ai.service.js`) is separate from the
management of users, children and exercises.

## Data model (MongoDB)

| Collection | Main fields | Relations and constraints |
|---|---|---|
| **Users** | name, email, passwordHash, role (`parent`/`therapist`), language, prefs, therapist profile | email unique |
| **Children** | parent, name, age (3-10), language, observedDifficulties | many per mother; (parent, name) unique, case-insensitive |
| **TherapistAssignments** | child, parent (who asked), therapist, status (`pending`/`accepted`/`rejected`/`cancelled`/`ended`) | **one accepted therapist per child** (partial unique index); no second pending request to the same therapist |
| **Exercises** | key, lang, sound, targetText, level, difficulty, order, title, isActive, `youtube{url,videoId,embedUrl}`, optional own `video`, criteria | (key, lang) unique |
| **ReferenceAudios** | exercise, lang, targetText, storage{provider,key}, duration, sampleRate | must have the same language as the exercise; files are private |
| **AssignedExercises** | child, exercise, assignedBy, status, maxAttempts, note | (child, exercise) unique |
| **Attempts** | child, exercise, attemptNumber, status (`pending`/`processing`/`completed`/`failed`), score, distance, clientAttemptId, error | (child, exercise, attemptNumber) unique; (child, clientAttemptId) unique |
| **Progress** | child, exercise, completed, completedAt | (child, exercise) unique |
| **Notifications** | user, type, title, body, data, readAt | |
| **Messages** | child, sender, senderRole, text | one conversation per child |
| **PasswordResets** | user, tokenHash, expiresAt | only the hash is stored; MongoDB deletes it when it expires |

## Who can do what

* **Mother**: her own account and children; request a therapist; see her children's exercises, attempts, reports; send attempts; messages.
* **Therapist**: only the children whose link request she **accepted**; manage exercises and reference recordings; assign exercises; reports; messages.
* **Child**: has no login (she is 3 to 10 years old). The child practises inside the mother's session, in the child-friendly pages.
* Every child route goes through `getAccessibleChild` (`services/access.js`): the mother must own the child, or the therapist must have an accepted link. Everything else is `403`.
* A mother never receives reference recordings. Therapists listen to them through a protected endpoint only.

## The training cycle

1. The mother links a therapist: `POST /children/:id/therapist-requests`. The therapist accepts.
2. The therapist assigns exercises: `POST /children/:id/assignments`.
3. The child watches the YouTube video (embedded, never downloaded) and records her voice (WAV, 16 kHz, mono; the browser converts it).
4. `POST /attempts`: the file is checked (WAV header, size, duration), the child and the exercise are checked (assigned, not locked, maximum attempts), the attempt is saved as `processing`, the recording and the reference recording(s) go to the AI service, the answer is saved as `completed` (or `failed`).
5. A step is completed only after **several** attempts with a good recent average (`src/constants.js`, per exercise `criteria`). The next step then opens.
6. The therapist is notified when a step is completed or when the last three scores are low.

Safe retries: the browser sends a `clientAttemptId`. The same id again returns the saved result without calling the AI
again, and a `failed` attempt can be retried with the same id. Nothing is lost when the AI service is down or slow.

## AI service (Python)

`kidspeech-ai/main.py`: wav2vec2-base features (layer 8) compared with DTW, converted to 0-100 by two thresholds
(`GOOD_DIST`, `BAD_DIST`). **These two numbers are estimates.** Before showing scores to families you must:

1. record correct and incorrect examples of each target (with the therapist), in each language;
2. run them through the service and look at the `distance` values;
3. set the thresholds so that correct recordings score high and incorrect ones low.

Until this is done, do not present the score as accuracy. The service has to be running (`python -m uvicorn main:app --port 8000`);
if it is not, attempts fail with a clear message (`ai_unreachable`) and are saved as `failed`.

## Environment

See `.env.example`. Nothing secret is in the code. Important ones: `JWT_SECRET`, `MONGO_URI`, `AI_URL`,
`CLIENT_URL`, `STORAGE_PROVIDER`, `CLOUDINARY_URL`, `STORE_CHILD_AUDIO`, `SMTP_*`.

* **Cloudinary** (optional): create a free account, copy the `CLOUDINARY_URL` line from the dashboard into `.env`, set
  `STORAGE_PROVIDER=cloudinary`, run `npm run check:storage`. Reference recordings are uploaded as *authenticated* (private) assets and read with signed links made by the server.
  Without keys the recordings stay in the private folder `uploads/references` (never served).
* **Privacy**: by default the child's voice is **not** stored, only the score and the time (`STORE_CHILD_AUDIO=false`). Decide the policy with the supervisor before changing it.
* **YouTube**: only the link and the video id are stored. The video is shown with the YouTube embed player. `YOUTUBE_VERIFY=true` asks YouTube (oEmbed) whether the video is public and embeddable.

## Upgrading from the first version

    npm install
    npm run migrate -- --link-all-to=therapist@example.com

Moves old reference file names into `ReferenceAudios`, old `sounds` into `AssignedExercises`, numbers the old
attempts, drops the old "one child per mother" index, and (optionally) links the existing children to one therapist.

## Security

JWT (7 days by default) · bcrypt · a password change or reset logs out every older login · zod validation on every
input · uniform error format `{ message, code, details }` · helmet · CORS limited to `CLIENT_URL` · rate limits on
login, register, password reset, uploads and attempts · file type, size and WAV-header checks · the same answer to
"forgot password" for unknown emails · private reference recordings.

## API versioning and documentation

All routes live under `/api/v1` (`/api` is kept as an alias). Open `/api/docs` (Swagger UI), press **Authorize**
and paste the token from `/auth/login`. The raw file is `/api/openapi.json`.

## Not done yet (on purpose)

Real-time messaging (messages refresh by polling) · child login · email notifications (only in-app) ·
weekly report emails · a trained recommendation model (the suggestions are rule-based) · Redis / queues (not needed at this size).
