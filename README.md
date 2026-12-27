# AI-Powered Personalized Study Planner

A full-stack web app that helps students build a realistic, structured study plan from their syllabus, daily routine, study preferences, available time and exam dates. It tracks daily progress and automatically re-plans when tasks are missed.

Built with the **MERN stack** (MongoDB, Express, React, Node.js) and the **Google Gemini API**.

## Features

**Module 1: Student profile**
- Five-step questionnaire: academic details, class schedule, subjects, exam dates, learning preferences and challenges.
- The saved profile can be edited later.

**Module 2: Syllabus upload and analysis**
- Upload a syllabus as PDF, DOCX, TXT, MD or CSV, or paste the text manually.
- AI extracts subjects, chapters, topics, subtopics and the deadline.
- The student can review, rename, add or delete topics before saving.

**Module 3: Study plan generation**
- Overall goal, subject-wise goals, weekly targets and daily tasks.
- Revision slots 2 and 7 days after each topic, and a practice test at the end of each week.
- Sessions are placed only in free time, around the student's classes, within the daily study hours and preferred timing.
- Realism check: warns when the syllabus cannot be finished before the exam date.

**Module 4: Goal tracking**
- Today's tasks, daily view, weekly view, subject-wise progress and a pending-tasks view.
- Mark tasks as complete.
- "Progress vs plan" shows whether the student is ahead, on track or behind.

**Module 5: AI study suggestions**
- A study coach that gives tips, warnings, extra revision advice and ways to break big topics into smaller tasks.

**Extra features**
- **Self-adjusting plan:** missed tasks are moved to free slots in the coming days, around classes and the daily limit, with a warning if days become overloaded.
- Register, login, logout, and forgot/reset password by email.
- Responsive UI with a custom theme and print support.

## How the plan is built

AI is good at understanding text but unreliable at writing long, exact schedules. So the work is split:

1. **AI (Gemini):** reads the syllabus, estimates the difficulty and hours of each topic, and sets subject priorities.
2. **Our own algorithm:** splits topics into sessions, alternates subjects, avoids class times, adds revision and tests, and checks if the plan fits before the exam.

If the AI call fails, default estimates are used and the plan is still created.

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, Vite, React Router, Axios, Tailwind CSS |
| Backend | Node.js, Express |
| Database | MongoDB with Mongoose |
| AI | Google Gemini API |
| Auth | JWT, bcryptjs |
| Files | multer, pdf-parse, mammoth |
| Email | nodemailer (Gmail SMTP) |

## Project structure

```
Project/
├── client/                 React app (Vite)
│   └── src/
│       ├── pages/          Login, Register, Profile, Syllabus, Plan, password pages
│       ├── components/     Navbar, progress cards, pending list, study coach, reschedule panel
│       └── contexts/       AuthContext (logged-in user)
└── server/                 Express API
    └── src/
        ├── routes/         URL to controller mapping
        ├── controllers/    Request handling (auth, profile, syllabus, plan)
        ├── models/         Mongoose schemas (User, StudentProfile, Subject, StudyPlan)
        ├── middleware/     Auth check and file upload
        └── services/       aiService, rescheduler, fileText, mailer
```

## Getting started

### Prerequisites
- Node.js 18 or newer
- MongoDB running locally, or a MongoDB Atlas connection string
- A free Google Gemini API key from [Google AI Studio](https://aistudio.google.com)

### 1. Clone the repository
```
git clone https://github.com/sima541/ai-study-planner.git
cd ai-study-planner
```

### 2. Set up the server
```
cd server
npm install
```
Create a `.env` file from the example and fill in your values:
```
copy .env.example .env
```
(On macOS or Linux use `cp .env.example .env`.)

Start the server:
```
npm start
```
You should see `MongoDB connected` and `Server running on port 5000`.

### 3. Set up the client
Open a second terminal:
```
cd client
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.

## Environment variables (`server/.env`)

| Variable | Description |
|---|---|
| `PORT` | Server port (default 5000) |
| `NODE_ENV` | `development` or `production` |
| `FRONTEND_URL` | Frontend address, used for CORS and reset links (`http://localhost:5173`) |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | A long random text used to sign login tokens |
| `GOOGLE_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | Gemini model name (default `gemini-flash-latest`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Optional, for password reset emails |

If the SMTP settings are empty, the password reset link is printed in the server terminal instead of being emailed. For Gmail, use an **App Password**, not your normal password.

## How to use

1. Register and log in.
2. Fill in the 5-step profile.
3. Upload or paste your syllabus, review the extracted topics and save.
4. Your plan is generated. Tick tasks as you finish them.
5. If you miss tasks, press **Reschedule missed tasks**.
6. Press **Get study tips** for suggestions from the study coach.

In development mode, a "Demo: pretend today is" date box on the plan page lets you test the reschedule feature without waiting for days to pass.

## API overview

**Auth** (`/api/auth`)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/register`, `/login` | Create account, log in |
| POST | `/forgot-password` | Send a reset link |
| POST | `/reset-password/:token` | Set a new password |
| GET, PUT | `/profile` | Current user |

**Study** (`/api/study`, login required)

| Method | Endpoint | Purpose |
|---|---|---|
| GET, PUT | `/student-profile` | Read or save the student profile |
| POST | `/syllabus/extract-text` | Read text from an uploaded file |
| POST | `/syllabus/upload` | AI extraction of topics |
| PUT | `/syllabus` | Save the reviewed syllabus |
| POST | `/plan/generate` | Generate the study plan |
| GET | `/plan` | Get the plan with progress |
| PATCH | `/plan/tasks/:taskId` | Mark a task complete or incomplete |
| POST | `/plan/adjust` | Reschedule missed tasks |
| POST | `/suggestions` | AI study tips |

## Security

- Passwords are hashed with bcrypt and never stored as plain text.
- Login uses signed JWT tokens, and every study route requires login.
- Password reset tokens are stored only as hashes, expire in 1 hour and work once.
- Secrets live in `.env`, which is excluded from the repository.

## Limitations

- Scanned PDFs and images are not supported, because they contain no text. Paste the text instead.
- One deadline (the nearest exam) is used for all subjects.
- The free Gemini API has daily request limits.

## Future scope

Progress analytics and charts, calendar export, per-subject exam dates, quizzes and flashcards, PWA support and study groups.

## Notes

Parts of this project were written and debugged with the help of AI tools. All features were tested and verified by the author.

## Author

Sima Kumari