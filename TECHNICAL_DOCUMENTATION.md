# CampusCare — Technical Documentation

> **Product:** CampusCare (ServiceNow Virtual Co-Innovation Day — Track 03: Joined-Up Case Management)  
> **Architecture:** Modular Monolith Backend (Express + TypeScript + Prisma + PostgreSQL 16) & Next.js App Router Frontend

---

## 1. System Overview & Core Principles

CampusCare is a centralized university student support and case-management platform designed around **one parent case per student support journey** and **multiple department-scoped child tasks**.

### Key Architectural Guarantees
1. **Single Parent Case:** Students submit one request (`CASE-1001+`) rather than opening separate departmental tickets.
2. **Accountable Ownership:** Each accepted case has a single owner `COORDINATOR` claimed atomically (`UPDATE ... WHERE coordinator_id IS NULL`).
3. **Department Isolation & Privacy:** `DEPARTMENT_STAFF` see only their own department's task plus a redacted **Shared Full Case Block** (`is_sensitive` departments like *Counselling & Wellbeing* hide notes and completion summaries from sibling departments).
4. **Admin Privacy Boundary:** `SUPER_ADMIN` oversees university-wide operations, departments, users, analytics, and audit logs, but never sees student case summaries, descriptions, or task notes.
5. **Server-Side Authority:** All authentication, RBAC, scope checks, and state transitions are enforced on the Express backend; frontend route guards are UX-only complements.

### High-Level Architecture

```mermaid
flowchart LR
  Browser["Next.js 15 Frontend (Port 3000)"]
  API["Express.js REST API /api/v1 (Port 4000)"]
  Auth["JWT + HttpOnly Refresh Cookie"]
  Services["Domain Services (CaseStatus, TaskStatus, AccessPolicy, Scope, Audit)"]
  Prisma["Prisma ORM"]
  DB["PostgreSQL 16 (Port 5432)"]
  Job["Overdue Reminders Job (15m interval)"]

  Browser -->|"Bearer Access Token + Cookies"| API
  API --> Auth
  API --> Services
  Services --> Prisma
  Job --> Prisma
  Prisma --> DB
```

---

## 2. Technology Stack & Repository Layout

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 15.5 (App Router), React 19, TypeScript (strict), Tailwind CSS 3, Lucide Icons, Zod |
| **Backend** | Node.js 20+, Express 4, TypeScript (strict), Zod, `bcryptjs` (cost 12), `jsonwebtoken`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `pino` + `pino-http` |
| **Database** | PostgreSQL 16, Prisma ORM (`@prisma/client` 6.x), Prisma Migrations |
| **Testing** | Vitest 5, Supertest 7 |

```text
CampusCare-Team50/
├── package.json              # Root monorepo scripts (dev, build, lint, typecheck, test, prisma)
├── .env.example              # Environment variable template
├── docker-compose.yml        # Optional local PostgreSQL 16 container
├── docs/                     # Product specs & 10-Our-Amendments.md
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma     # PostgreSQL schema & sequences
│   │   ├── migrations/       # SQL migrations
│   │   ├── seed.ts           # Idempotent demo seed (@campuscare.test)
│   │   └── demo-reset.ts     # Demo data reset utility
│   └── src/
│       ├── app.ts            # Express app, Helmet, CORS, Pino HTTP, /api/v1 router
│       ├── server.ts         # HTTP server + 15-minute overdue reminder scheduler
│       ├── config/           # Zod env validation & Prisma client singleton
│       ├── middleware/       # authenticate, authorize, validate, notFound, errorHandler
│       ├── modules/          # auth, users, students, departments, lookups, cases, tasks, notifications, analytics, admin
│       ├── services/         # case-status, task-status, access-policy, scope, audit
│       └── jobs/             # overdue-reminders.job.ts
└── frontend/
    └── src/
        ├── app/              # App Router pages (/, /login, /register, /profile, /notifications, /student, /department, /coordinator, /admin)
        ├── components/       # AppShell, NotificationsPopover, RouteGuard, UI primitives
        ├── context/          # AuthContext (in-memory access token + silent cookie refresh)
        ├── features/         # Role-specific feature views & modals
        ├── hooks/            # useDebounce
        ├── lib/              # env validation, formatting, className helpers
        ├── services/         # Typed API clients under NEXT_PUBLIC_API_URL
        └── types/            # Shared DTO & enum TypeScript definitions
```

---

## 3. Database Schema (PostgreSQL 16 + Prisma)

Display IDs are generated via PostgreSQL sequences:
- `cases.case_number` → `CASE-1001` onward (`case_number_seq`)
- `tasks.task_number` → `TASK-101` onward (`task_number_seq`)

```mermaid
erDiagram
  User ||--o| Student : "has profile"
  User ||--o{ DepartmentMember : "belongs to"
  Department ||--o{ DepartmentMember : "has staff"
  User ||--o{ CoordinatorScope : "scoped by"
  User ||--o{ RefreshSession : "authenticates"
  Student ||--o{ Case : "submits"
  User ||--o{ Case : "coordinates"
  Case ||--o{ CaseSupportCategory : "tagged"
  SupportCategory ||--o{ CaseSupportCategory : "categorizes"
  Case ||--o{ CaseDepartment : "involves"
  Department ||--o{ CaseDepartment : "participates"
  Case ||--o{ Task : "contains"
  Department ||--o{ Task : "owns"
  User ||--o{ Task : "assigned"
  Task ||--o{ TaskNote : "has notes"
  Case ||--o{ CaseMessage : "student thread"
  Case ||--o{ FollowUp : "post-closure"
  Case ||--o{ ActivityLog : "timeline"
  Case ||--o{ Notification : "alerts"
  Case ||--o{ AuditLog : "audits"
```

### Core Enums
- **`UserRole`:** `STUDENT`, `COORDINATOR`, `DEPARTMENT_STAFF`, `SUPER_ADMIN`
- **`CaseStatus`:** `SUBMITTED`, `UNDER_REVIEW`, `WAITING_FOR_STUDENT`, `WAITING_FOR_DEPARTMENT`, `ASSIGNED`, `IN_PROGRESS`, `READY_TO_CLOSE`, `REJECTED`, `CLOSED`, `REOPENED`
- **`TaskStatus`:** `PENDING`, `ASSIGNED`, `IN_PROGRESS`, `WAITING_FOR_INFORMATION`, `COMPLETED`, `CANCELLED`, `WAIVED`
- **`Priority`:** `LOW`, `NORMAL`, `HIGH`, `URGENT`
- **`NoteVisibility`:** `STUDENT_VISIBLE`, `CASE_TEAM_INTERNAL`, `DEPARTMENT_INTERNAL`, `RESTRICTED` *(rejected in MVP)*
- **`Audience`:** `STUDENT`, `CASE_TEAM`, `DEPARTMENT`

---

## 4. Security, Authentication & RBAC

### Authentication Flow
1. **Access Token:** Signed HS256 JWT (`15m` TTL, `iss: campuscare-api`, `aud: campuscare-client`), returned in JSON response and stored **only in React memory** (never `localStorage`).
2. **Refresh Token:** 64 random bytes hashed with `HMAC-SHA256` (keyed by `JWT_REFRESH_SECRET`) in `refresh_sessions`, stored in an `HttpOnly`, `SameSite=Lax` cookie (`campuscare_refresh`) scoped to `/api/v1/auth` (`7d` TTL).
3. **Token Rotation & Reuse Detection:** Every `/auth/refresh` rotates the session. Reusing a revoked token immediately revokes all sessions for that user.
4. **Rate Limiting:** `/auth/login` and `/auth/register` are limited to `10` requests per `15` minutes per IP; `/auth/refresh` is limited to `30`.

### Role-Based Access & DTO Filtering

| Role | Permitted Dashboards & Data | Restricted / Hidden |
| --- | --- | --- |
| **Student** | `/student/**`, own cases, `STUDENT_VISIBLE` messages, derived department progress (`NOT_STARTED` / `IN_PROGRESS` / `COMPLETED`), `STUDENT` timeline | Internal notes, task completion summaries, other students' cases |
| **Department Staff** | `/department/**`, own department's task queue, `GET /cases/:id` only when department has a task (otherwise `404`), sibling task summaries unless `is_sensitive = true` | Uninvolved cases (`404`), student personal contact details, sibling sensitive notes/summaries |
| **Coordinator** | `/coordinator/**`, cases within `CoordinatorScope` (`UNIVERSITY` or `DEPARTMENT`), atomic claim, task orchestration, student updates | Other coordinators' owned cases (read-only within scope; `403` on mutations) |
| **Super Admin** | `/admin/**`, operational analytics, department/user/scope management, audit logs, case metadata & coordinator reassignment | Student case `summary`, `description`, and `notes` (omitted from Super Admin DTOs) |

---

## 5. Case & Task Lifecycle

All case status transitions run exclusively through `backend/src/services/case-status.service.ts` and task transitions through `backend/src/services/task-status.service.ts`.

```mermaid
stateDiagram-v2
  [*] --> SUBMITTED : Student creates case
  SUBMITTED --> UNDER_REVIEW : Coordinator claims
  UNDER_REVIEW --> REJECTED : Coordinator rejects (reason)
  UNDER_REVIEW --> WAITING_FOR_STUDENT : Request info
  WAITING_FOR_STUDENT --> UNDER_REVIEW : Student responds (no tasks)
  UNDER_REVIEW --> ASSIGNED : First task created
  ASSIGNED --> IN_PROGRESS : Any task IN_PROGRESS / WAITING_FOR_INFO
  IN_PROGRESS --> READY_TO_CLOSE : All tasks resolved & >=1 COMPLETED
  READY_TO_CLOSE --> CLOSED : Coordinator closes (summary)
  CLOSED --> REOPENED : Coordinator reopens (reason)
```

---

## 6. REST API Inventory (`/api/v1`)

- **System:** `GET /health`, `GET /ready`
- **Auth:** `POST /auth/register` (Student only), `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- **Lookups:** `GET /lookups/support-categories`, `GET /lookups/departments`
- **Cases:**
  - `POST /cases`, `GET /cases/mine`, `POST /cases/:id/respond`, `POST /cases/:id/follow-ups` *(Student)*
  - `GET /cases`, `GET /cases/:id`, `PATCH /cases/:id/assign-coordinator`
  - `POST /cases/:id/reject`, `POST /cases/:id/request-info`, `POST /cases/:id/updates`
  - `POST /cases/:id/departments`, `DELETE /cases/:id/departments/:departmentId`
  - `POST /cases/:id/escalate`, `POST /cases/:id/close`, `POST /cases/:id/reopen`
- **Tasks:**
  - `GET /tasks/stats`, `GET /tasks/mine`, `GET /tasks/:id`
  - `POST /cases/:id/tasks` *(batch 1–6 in one transaction)*
  - `POST /tasks/:id/claim`, `PATCH /tasks/:id/status`, `POST /tasks/:id/complete`, `POST /tasks/:id/notes`
  - `PATCH /tasks/:id`, `POST /tasks/:id/cancel`, `POST /tasks/:id/waive`, `POST /tasks/:id/reopen`, `POST /tasks/:id/respond`
- **Notifications:** `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`
- **Analytics:** `GET /analytics/coordinator-kpis`
- **Admin (`SUPER_ADMIN`):**
  - `GET /admin/analytics/overview`
  - `GET / POST / PATCH /admin/departments`, `POST / DELETE /admin/departments/:id/members`
  - `GET / POST / PATCH /admin/users`, `PUT /admin/users/:id/coordinator-scope`
  - `GET /admin/audit-logs`

---

## 7. Frontend Architecture

- **Design System:** Google Stitch-inspired light theme (`#2463EB` / `#004BC6` Campus Blue, `#FAF8FF` surface, `#F3F3FE` containers) with `Red Hat Text`, `Instrument Sans`, and `Source Code Pro` typography.
- **Centralized API Client (`frontend/src/services/api.ts`):** Uses `NEXT_PUBLIC_API_URL`, attaches `Authorization: Bearer <token>`, sends `credentials: 'include'`, performs single-flight `401` refresh retries, and redirects expired sessions to `/login?expired=1`.
- **Auth & Route Protection:** `AuthProvider` bootstraps sessions via `/auth/refresh`; `RoleAuthPortal` validates the backend-returned `user.role` against the selected portal; `RouteGuard` enforces role routes and handles browser `pageshow`/`popstate` back-navigation after logout.
- **Navigation (`AppShell`):** Collapsible desktop sidebar, responsive mobile hamburger drawer, notifications popover (`30s` polling), and profile dropdown linking to `/profile`.

---

## 8. Environment, Commands & Verification

### Required Environment Variables
- **Root `.env`:** `DATABASE_URL`, `BACKEND_PORT` (`4000`), `NODE_ENV`, `FRONTEND_URL` (`http://localhost:3000`), `JWT_ACCESS_SECRET` (32+ chars), `JWT_REFRESH_SECRET` (32+ chars), `JWT_ACCESS_EXPIRES_IN` (`15m`), `JWT_REFRESH_EXPIRES_IN` (`7d`).
- **`frontend/.env.local`:** `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`.

### Standard Commands
```powershell
npm run install:all            # Install backend & frontend dependencies
npm run prisma:generate        # Generate Prisma Client
npm run prisma:migrate:deploy  # Apply database migrations
npm run db:seed                # Seed @campuscare.test demo accounts
npm run dev:backend            # Start API on http://localhost:4000
npm run dev:frontend           # Start Next.js on http://localhost:3000
npm run typecheck              # TypeScript checks (backend + frontend)
npm run lint                   # ESLint checks (backend + frontend)
npm test                       # Vitest integration & unit suite (115 tests)
npm run build                  # Production build
```
