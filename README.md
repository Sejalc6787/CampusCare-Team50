# CampusCare — Unified Campus Case Management Platform

CampusCare is a centralized university support case-management platform built for the **ServiceNow Virtual Co-Innovation Day — Track 03: Joined-Up Case Management**.

## Project Objectives

- Provide a single parent case per student support journey instead of fragmented departmental tickets.
- Coordinate multi-department fulfilment through linked child tasks under one accountable coordinator.
- Enforce strict role-based and department-scoped access control, ensuring sensitive wellbeing/counselling records are never exposed through the general case-management layer.
- Offer students a unified, transparent view of their case progress and consolidated timeline.
- Give Super Admins university-wide operational visibility, configuration, and audit oversight.

## User Roles

1. **Student** — Submits support requests and tracks consolidated case progress.
2. **Coordinator** — Accepts and owns parent cases, dispatches child tasks across departments, and coordinates resolution.
3. **Department Staff** — Manages and updates child tasks scoped strictly to their department.
4. **Super Admin** — Oversees university-wide operations, departments, users, analytics, and audit logs.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui |
| **Backend** | Node.js, Express.js, TypeScript, REST API (`/api/v1`) |
| **Database** | PostgreSQL, Prisma ORM, Prisma Migrations |
| **Auth & Security** | JWT (short-lived access tokens + refresh-token rotation), HTTP-only cookies, RBAC, resource-level authorization, Helmet, CORS |
| **Validation & Tooling** | Zod, Docker Compose, ESLint, Prettier |

## Repository Structure

```text
campuscare/
├── README.md
├── .gitignore
├── .env.example
├── docker-compose.yml
├── package.json
│
├── docs/
│   ├── 01-PRD.md
│   ├── 02-Technical-Architecture.md
│   ├── 03-Security-and-Access.md
│   ├── 04-Frontend-Specification.md
│   ├── 05-Feature-Ticket-List.md
│   ├── 06-UI-UX-Design.md
│   ├── 07-Backend-Schema.md
│   ├── 08-Appflow.md
│   └── 09-Implementation-Plan.md
│
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   └── src/
│       ├── server.ts
│       ├── app.ts
│       ├── config/
│       ├── middleware/
│       ├── modules/
│       │   ├── auth/
│       │   ├── users/
│       │   ├── students/
│       │   ├── departments/
│       │   ├── cases/
│       │   ├── tasks/
│       │   ├── notifications/
│       │   ├── activity/
│       │   ├── analytics/
│       │   └── audit-logs/
│       ├── services/
│       ├── jobs/
│       ├── utils/
│       └── types/
│
└── frontend/
    ├── package.json
    ├── src/
    │   ├── app/
    │   ├── components/
    │   ├── features/
    │   ├── context/
    │   ├── hooks/
    │   ├── lib/
    │   ├── services/
    │   └── types/
    └── public/
```

## Prerequisites

- **Node.js** `>= 20.x` (verified on Node.js 24 LTS)
- **npm** `>= 10.x`
- **Docker** & **Docker Compose** (for local PostgreSQL)
- **Git**

## Environment Configuration

1. Copy the environment template at the repository root:

   ```bash
   cp .env.example .env
   ```

2. Update `.env` with your local PostgreSQL credentials, `DATABASE_URL`, and strong random secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (at least 32 characters each).
3. Copy or link the relevant variables into `backend/.env` and `frontend/.env.local` if running commands directly inside `backend/` or `frontend/` (note: the backend also loads the root `.env` automatically as a fallback).

Never commit `.env`, `backend/.env`, or `frontend/.env.local`.

## Installation

Install both backend and frontend dependencies from the repository root:

```bash
npm run install:all
```

Or install each application independently:

```bash
npm run install:backend
npm run install:frontend
```

## Database Setup

Start the local PostgreSQL container via Docker Compose:

```bash
npm run db:up
```

Generate the Prisma Client and run migrations:

```bash
npm run prisma:generate
npm run prisma:migrate
```

Stop PostgreSQL when finished:

```bash
npm run db:down
```

## Local Development

Run the backend and frontend development servers in separate terminals from the repository root:

```bash
# Terminal 1 — Backend API (default: http://localhost:4000)
npm run dev:backend

# Terminal 2 — Frontend App (default: http://localhost:3000)
npm run dev:frontend
```

Verify the backend health check:

- `GET http://localhost:4000/api/v1/health`

## Root Utility Scripts

| Command | Description |
| --- | --- |
| `npm run install:frontend` | Install frontend dependencies |
| `npm run install:backend` | Install backend dependencies |
| `npm run install:all` | Install both backend and frontend dependencies |
| `npm run dev:frontend` | Start Next.js development server |
| `npm run dev:backend` | Start Express TypeScript development server |
| `npm run build` | Build backend and frontend |
| `npm run typecheck` | Run TypeScript type checks across backend and frontend |
| `npm run lint` | Run ESLint across backend and frontend |
| `npm run db:up` | Start local PostgreSQL container |
| `npm run db:down` | Stop local PostgreSQL container |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Run Prisma development migrations |
| `npm run prisma:status` | Check Prisma migration status |
| `npm run db:seed` | Seed demo departments, categories, and user accounts |
| `npm run demo:reset` | Reset demo data to the initial seeded state |

## Demo Accounts (Seed Data)

After running `npm run db:seed`, sign in at `http://localhost:3000/login` by selecting the matching role portal. All seeded demo accounts use the password **`Password@123`**:

### Student Dashboard (`/student`)

| Name | Email | Password |
| --- | --- | --- |
| Rahul Student | `rahul@campuscare.test` | `Password@123` |
| Ananya Student | `ananya@campuscare.test` | `Password@123` |
| Karan Student | `karan@campuscare.test` | `Password@123` |

### Department Staff Dashboard (`/department`)

| Department | Email | Password |
| --- | --- | --- |
| Academic Support | `academic@campuscare.test` | `Password@123` |
| Academic Support (2nd Staff) | `academic2@campuscare.test` | `Password@123` |
| Counselling & Wellbeing *(Sensitive)* | `counselling@campuscare.test` | `Password@123` |
| Financial Assistance | `finance@campuscare.test` | `Password@123` |
| Career Guidance | `career@campuscare.test` | `Password@123` |
| Student Welfare | `welfare@campuscare.test` | `Password@123` |

### Coordinator Dashboard (`/coordinator`)

| Name | Email | Password |
| --- | --- | --- |
| Priya Sharma | `priya@campuscare.test` | `Password@123` |
| Rohan Mehta | `rohan@campuscare.test` | `Password@123` |

### Super Admin Dashboard (`/admin`)

| Name | Email | Password |
| --- | --- | --- |
| Super Admin | `admin@campuscare.test` | `Password@123` |

