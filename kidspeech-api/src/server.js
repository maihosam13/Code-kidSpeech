import mongoose from 'mongoose'
import { app } from './app.js'
import { config } from './config.js'
import './models/index.js'

try {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
  console.log('MongoDB connected')
} catch (err) {
  console.error('Could not connect to MongoDB:', err.message)
  console.error('Is MongoDB running? Check MONGO_URI in your .env file.')
  process.exit(1)
}

// Makes the database indexes match the models (also removes the old "one child per mother" index)
if (config.syncIndexes) {
  try {
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()))
    console.log('Database indexes are up to date')
  } catch (err) {
    console.error('Could not update the indexes:', err.message)
    console.error('If this is old data, run:  npm run migrate   (then start again)')
  }
}

app.listen(config.port, () => {
  console.log(`KidSpeech API running on http://localhost:${config.port}`)
  console.log(`API documentation:      http://localhost:${config.port}/api/docs`)
  console.log(`AI service expected at: ${config.aiUrl}   storage: ${config.storageProvider}`)
})
