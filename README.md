# KidSpeech

KidSpeech is a web-based platform that helps children aged 3–10 practice and improve their pronunciation through interactive exercises with AI-assisted scoring.

The platform connects parents and speech therapists in one place, allowing them to create exercises, follow the child's progress, and review pronunciation attempts.

## Features

- Parent and Therapist accounts.
- Parents can manage multiple children.
- Protected Child Mode accessed through the parent's account. The child can only exit this mode after solving a simple math question.
- Therapists can accept or reject connection requests from parents.
- Therapists can create and assign pronunciation exercises to children.
- Exercises include learning videos and therapist reference audio.
- Children can record their pronunciation directly in the browser.
- AI-assisted pronunciation scoring.
- Parents and therapists can track children's attempts and progress.
- Messaging between parents and therapists.
- Support for Arabic and English pronunciation exercises.

## Target Sounds

The platform supports the following target sounds:

| Language | Target Sounds |
|---|---|
| Arabic | ر، س، ص، ج، ش، ل، ز، ث، ك |
| English | K, R, SH, TH, S, L|

Exercises are organized into different levels, including sounds, syllables, and words.

## Project Architecture

KidSpeech consists of three main parts:

### 1. Frontend
- Vue 3
- Vite
- Pinia
- Vue Router
- Bootstrap

The frontend provides separate interfaces for parents and therapists, along with a child-friendly practice mode.

### 2. Backend API
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication

The backend manages authentication, users, children, exercises, assignments, attempts, progress, and messaging.

### 3. AI Service
- Python
- FastAPI
- PyTorch
- Hugging Face Transformers
- Librosa
- NumPy

The AI service evaluates recorded pronunciation by comparing the child's audio with the therapist's reference audio.

## How AI Scoring Works

1. The child records a word using the browser.
2. The recorded audio is sent to the backend.
3. The backend sends the audio and reference recording to the AI service.
4. The AI service processes both audio recordings.
5. It extracts audio features using the `facebook/mms-300m` model.
6. Dynamic Time Warping (DTW) with cosine distance is used to compare the extracted features.
7. The AI service returns a similarity score between 0 and 100.
8. The backend saves the result and updates the child's progress.

### Scoring Thresholds

The system uses two distance thresholds. These are the default values, and the `GOOD_DIST` and `BAD_DIST` environment variables override them:

- `GOOD_DIST = 0.275`
- `BAD_DIST = 0.32`

A lower distance means the two recordings are more similar.

The score is 100 at `GOOD_DIST` or below, 0 at `BAD_DIST` or above, and linear in between. When there are several reference recordings, the closest one decides.

### Exercise Completion Rule

A child can move to the next step after:
- Completing at least 3 attempts.
- Achieving an average score of 90 or higher across the last 3 attempts.

## AI Service Endpoints

The AI service provides the following endpoints:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Checks if the AI service is running. |
| POST | `/evaluate` | Evaluates a child's pronunciation recording. |

## Project Structure

```text
KidSpeech/
│
├── kidspeech-frontend/
│
├── kidspeech-api/
│
├── kidspeech-ai/
│
├── database/
│   └── README.md
│
├── .gitignore
│
└── README.md
```

## Getting Started

### Requirements

Make sure you have installed:

- Node.js 20.19+ or 22.12+, and npm
- Python 3.9+
- MongoDB (running before you start the API)

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd KidSpeech
```

### 2. Setup the Backend API

```bash
cd kidspeech-api
npm install
```

Create a `.env` file based on `.env.example` and add your environment variables.

Start the backend:

```bash
npm run dev
```

### 3. Setup the AI Service

Open a new terminal:

```bash
cd kidspeech-ai
```

Create and activate a virtual environment:

```bash
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
```

Install the required packages:

```bash
pip install fastapi uvicorn python-multipart librosa numpy torch transformers
```

Start the AI service:

```bash
uvicorn main:app --reload --port 8000
```

### 4. Setup the Frontend

Open another terminal:

```bash
cd kidspeech-frontend
npm install
npm run dev
```

The frontend will run on the local development address shown in the terminal.

## Environment Variables

The backend requires environment variables for:

- MongoDB connection.
- JWT authentication.
- AI service URL.
- Other application settings.

Create your own `.env` file using `.env.example` as a reference.

**Never upload your actual `.env` file or private credentials to GitHub.**

## Database

KidSpeech uses MongoDB with Mongoose.

For database setup, collections, seed data, migrations, backup, and restore instructions, see:

`database/README.md`

## Important Notes

- The child does not have a separate account. Child Mode is accessed through the parent's account.
- The AI scoring feature supports pronunciation practice and is not a medical diagnosis.
- The platform is designed to support practice at home and does not replace professional speech therapy.
- Do not upload real children's recordings or personal information to a public repository.