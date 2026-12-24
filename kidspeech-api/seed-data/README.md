# Seed data

One folder per language: `ar/` and `en/`.

Each folder has `exercises.json` (the exercises) and, next to it, the media files:

- `video`      : the teaching video the child watches (animation, examples, music are fine). mp4 / webm / mov
- `references` : the CLEAN reference recording(s) the AI compares with (only the sound / word, no music). WAV only

Example (inside `exercises.json`):

    { "key": "r-1", ..., "video": "r-1.mp4", "references": ["r-1.wav", "r-1-b.wav"] }

Then put `r-1.mp4`, `r-1.wav`, `r-1-b.wav` in the same folder and run `npm run seed`.
The seed script copies them into `uploads/` and links them to the exercise.
Running the seed again is safe: it updates, it does not duplicate.
The reference recording must contain EXACTLY what the child is asked to say, in the same order.
