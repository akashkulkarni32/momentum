# Momentum 🚀

A modern Google Calendar–style task + calendar system built with Next.js, Prisma, and PostgreSQL.

## Features

- **3 Task Modes**: Anytime, Deadline, and Scheduled
- **Recurrence**: Daily, Weekly, Monthly with flexible rules
- **Streaks**: Track consecutive completions per recurring task
- **Today View**: Scheduled timeline + free time section
- **Calendar**: Month view with Google Calendar–style grid
- **Inbox**: Pending, Completed, Failed, Deleted tabs with search
- **Auth**: Email/password (+ optional Google OAuth)

## Setup

### 1. Prerequisites
- Node.js 18+
- PostgreSQL database

### 2. Clone & Install

```bash
cd momentum
npm install
```

### 3. Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in your values:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/momentum"
NEXTAUTH_SECRET="run: openssl rand -base64 32"
NEXTAUTH_URL="http://localhost:3000"

# Optional Google OAuth:
# GOOGLE_CLIENT_ID=...
# GOOGLE_CLIENT_SECRET=...
```

### 4. Database Setup

```bash
# Generate Prisma client
npx prisma generate

# Run migrations (creates tables)
npx prisma migrate dev --name init

# (Optional) Open Prisma Studio to view data
npx prisma studio
```

### 5. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — you'll be redirected to `/login`. Register a new account and start using Momentum!

## Project Structure

```
app/
  (app)/              # Protected routes (require auth)
    today/            # Today view
    tasks/            # Task inbox
    calendar/         # Month calendar
  api/auth/           # NextAuth handlers + register
  login/              # Login page
  register/           # Register page
actions/
  tasks.ts            # All server actions (CRUD, fetch, streaks)
components/
  ui/                 # shadcn-style UI components
  TaskForm.tsx        # Create/edit task modal
  Sidebar.tsx         # Navigation sidebar
  AuthProvider.tsx    # Client-side session provider
lib/
  auth.ts             # NextAuth configuration
  db.ts               # Prisma client singleton
  recurrence.ts       # Recurrence engine + streak calculator
  types.ts            # TypeScript types
prisma/
  schema.prisma       # Database schema
middleware.ts         # Route protection
```

## Data Model

- **User**: Standard NextAuth user with hashed password
- **Task**: Supports ANYTIME / DEADLINE / SCHEDULED modes, optional recurrence JSON
- **TaskOccurrence**: One row per task-per-date, tracks PENDING / COMPLETED / FAILED status

## Recurrence

Recurrence rules are stored as JSON on the Task:
```json
{
  "frequency": "WEEKLY",
  "interval": 1,
  "byWeekdays": [1, 3, 5],
  "startDate": "2024-01-01",
  "endDate": null
}
```

Occurrences are **generated on demand** when pages load, ensuring no duplicates via `upsert`.
