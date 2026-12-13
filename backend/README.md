# CampusCare backend

## Local setup

Requirements: Node.js 20, npm, and Docker Desktop. From the repository root, copy `.env.example` to `.env` if needed and set `DATABASE_URL` to `postgresql://campuscare:campuscare_dev_password@localhost:5432/campuscare?schema=public`. Generate both JWT values in PowerShell with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"` and paste a different result for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.

Run these commands from the repository root:

```powershell
npm install
npm run db:up
npm run prisma:generate
npm run prisma:migrate
npm run db:seed
npm run typecheck
npm run lint
npm test
npm run dev:backend
```

The API runs at `http://localhost:4000/api/v1`. Seed demo users all use password `Password@123`:

| Role | Email |
|---|---|
| Super admin | `admin@campuscare.test` |
| Coordinator | `priya@campuscare.test` |
| Coordinator | `rohan@campuscare.test` |
| Student | `rahul@campuscare.test` |
| Department staff | `academic@campuscare.test`, `counselling@campuscare.test`, `finance@campuscare.test`, `career@campuscare.test`, `welfare@campuscare.test` |

Use `npm run demo:reset` from the repository root to reseed demo data. The overdue reminder job runs every 15 minutes outside test mode. Startup logs show the server and database status; overdue notifications are idempotent per task and recipient for 24 hours.

## API endpoints

All routes are prefixed with `/api/v1`. Protected means a signed-in active user; ownership, scope and department membership are checked by the API.

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/health`, `/ready` | Public | Liveness and database readiness |
| POST | `/auth/register` | Public | Register a student |
| POST | `/auth/login` | Public | Sign in and receive an access token/cookie |
| POST | `/auth/refresh`, `/auth/logout` | Refresh cookie | Rotate or revoke refresh session |
| GET | `/auth/me` | Protected | Current user and permissions |
| GET | `/lookups/departments`, `/lookups/support-categories` | Protected | Active form choices |
| POST | `/cases` | Student | Submit a case |
| GET | `/cases/mine` | Student | List own cases |
| GET | `/cases` | Coordinator, super admin | List cases in coordinator scope or all cases |
| GET | `/cases/:id` | Student, coordinator, staff, super admin | Role-filtered case details |
| PATCH | `/cases/:id/assign-coordinator` | Coordinator, super admin | Claim or assign coordinator |
| POST | `/cases/:id/reject`, `/request-info`, `/updates`, `/respond` | Owner coordinator; respond is student | Review decision and messages |
| POST/DELETE | `/cases/:id/departments[/:departmentId]` | Owner coordinator | Manage participating departments |
| POST | `/cases/:id/tasks` | Owner coordinator | Create department tasks |
| POST | `/cases/:id/escalate`, `/close`, `/reopen` | Owner coordinator | Escalate or transition case |
| POST | `/cases/:id/follow-ups` | Student | Follow up on own closed case |
| GET | `/tasks/mine`, `/tasks/stats` | Department staff | List own department tasks and counts |
| GET | `/tasks/:id` | Staff, coordinator, super admin | Read permitted task details |
| POST | `/tasks/:id/claim`, `/complete`, `/notes`, `/respond`, `/cancel`, `/waive`, `/reopen` | Staff or owner coordinator as applicable | Work on a task |
| PATCH | `/tasks/:id/status`, `/tasks/:id` | Staff or owner coordinator as applicable | Update task status or details |
| GET | `/notifications` | Protected | List own notifications and unread count |
| PATCH | `/notifications/:id/read`, `/notifications/read-all` | Protected | Mark own notifications read |
| GET/POST/PATCH | `/admin/departments` | Super admin | List, create and update departments |
| POST/DELETE | `/admin/departments/:id/members` | Super admin | Add or deactivate department membership |
| GET/POST/PATCH | `/admin/users` | Super admin | Search, create or update users |
| PUT | `/admin/users/:id/coordinator-scope` | Super admin | Set coordinator scope |
| GET | `/admin/audit-logs` | Super admin | Search audit events (view is audited) |
| GET | `/admin/analytics/overview` | Super admin | Aggregate operational dashboard |
| GET | `/analytics/coordinator-kpis` | Coordinator | Scoped case counts |

For protected calls, send `Authorization: Bearer <accessToken>`. Login and refresh use the HttpOnly refresh cookie automatically in a cookie-aware client. Never put refresh tokens in request JSON or browser local storage.
