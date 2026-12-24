# KidSpeech Database

KidSpeech uses **MongoDB**, accessed through **Mongoose** from `kidspeech-api`.

## Setup

1. Install MongoDB locally, or create a hosted cluster.
2. Add the connection string to the API's `.env` file:

```
MONGO_URI=mongodb://127.0.0.1:27017/kidspeech
MONGO_URI_TEST=mongodb://127.0.0.1:27017/kidspeech_test
```

**The test database is erased on every `npm test` run.** Never point `MONGO_URI_TEST` at the real database.

When `SYNC_INDEXES=true`, the API matches the database indexes to the models at startup.

The API creates collections automatically when it first writes to them.

To seed the database or run the v2 migration, from `kidspeech-api`:

```bash
npm run seed
npm run migrate
```

Both scripts may change data, so back up the database first.

## Collections

| Collection | Purpose |
|------------|---------|
| `users` | User accounts |
| `children` | Children's profiles |
| `therapistassignments` | Links between therapists and children |
| `exercises` | Pronunciation exercises |
| `assignedexercises` | Exercises assigned to a child |
| `attempts` | A child's pronunciation attempts and their results |
| `progresses` | A child's progress over time |
| `referenceaudios` | Reference recordings used for scoring |
| `messages` | Messages between users |
| `notifications` | User notifications |
| `passwordresets` | Password reset requests |

## Backup and restore

These commands need the MongoDB Database Tools.

```bash
# Backup
mongodump --uri="<connection-string>" --out=dump/

# Restore
mongorestore --uri="<connection-string>" dump/
```

## Data privacy

The database holds information about children. Do not commit dumps, exports, real records or connection strings to the repository. Use made-up data for demos and testing.