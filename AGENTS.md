# CampusCare (docs and README still call it UniSync): standing rules for every task

## Source of truth
- docs/01 to docs/09 define the product. docs/10-Our-Amendments.md overrides them ONLY where it says so.
- Never edit anything in docs/. Never touch frontend/. Work only in backend/ and root config files.
- If docs conflict or a detail is missing, choose the simplest option that fits docs 01-10, and list it under "Assumptions" in your final report. Do not stop to ask.

## Stack
- Node 20, Express, TypeScript (strict), PostgreSQL 16, Prisma (not Drizzle), Zod, bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit, cookie-parser, pino + pino-http, Vitest + Supertest.
- Add no other dependency without naming it in the final report.

## Before you code (every task)
- Read the root README.md first. It already defines the root package.json scripts, the single root .env, and the repo layout. Extend them; never rename or replace them. Do not edit the root README.md or anything in docs/.
- Survey first: list backend/ and read the existing modules, services, middleware, utils, prisma/schema.prisma and tests that relate to your task.
- Follow the existing naming, folder layout, error handling and helper functions. Reuse them. Do not duplicate or rewrite working code.
- Run the existing test suite before changing anything. If it is not green, say so in the report and fix only what blocks your task.
- Keep new code consistent with the schema and enums already in prisma/schema.prisma.

## Architecture (modular monolith)
- Each module in src/modules/<name>/ uses: <name>.routes.ts, .controller.ts, .service.ts, .repository.ts, .schemas.ts (Zod), .dto.ts.
- Controllers parse validated input, call a service, return a DTO. Business rules live in services. Prisma is used only in repositories (and in transaction callbacks passed down from services).
- Case status changes go ONLY through src/services/case-status.service.ts. Task status changes go ONLY through src/services/task-status.service.ts. Nothing else writes a status column.
- Multi-table writes use one Prisma transaction.

## API conventions
- Base path /api/v1. GET /api/v1/health already exists (keep it); add GET /api/v1/ready. JSON only.
- Internal ids are UUIDs. Display ids are case_number (CASE-1001) and task_number (TASK-101).
- Timestamps ISO-8601 UTC. Lists accept page, limit (max 100), sort, order and return { items, page, limit, total }.
- Errors: { "error": { "code": "FORBIDDEN", "message": "...", "requestId": "..." } } with codes VALIDATION_ERROR, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONFLICT, INVALID_TRANSITION, RATE_LIMITED, INTERNAL.
- Never return a database row. Return a role-specific DTO.

## Security rules (non-negotiable)
- Deny by default. Every protected route runs: authenticate, active-account check, role check, resource-relationship check, field filtering.
- Never trust a client-sent role, departmentId, studentId or assignedTo for authorization.
- A resource the user may not know exists returns 404. A known resource with a forbidden action returns 403.
- Never log passwords, tokens, refresh cookies or note contents.
- All input validated with Zod. Parameterized queries only.

## Quality bar
- Small, readable functions. No dead code, no TODO placeholders, no commented-out code.
- Every task ends by running: typecheck, lint, and the test suite. Fix failures before finishing.
- Add tests for success, validation failure and unauthorized access for every endpoint you create.

## Explain setup to me (I am a beginner)
- At the end of every task, add a section called "Things you must do yourself". Write it in plain language, step by step, with exact copy-paste commands.
- Cover everything I must install, configure or paste: tools (Node, Docker Desktop, PostgreSQL), packages to install, .env values and exactly what to put in each, the database link (DATABASE_URL) in full, commands to run in order, and how to confirm each step worked.
- If a tool is missing on my machine, say so, say how to install it on Windows (and macOS), and give the check command.
- Never ask me to guess. If a value is a secret, give the command that generates it.

## Final report (max 20 lines, plus the setup section above)
Files created or changed, endpoints added, commands to run, tests passing count, Assumptions, anything not done.