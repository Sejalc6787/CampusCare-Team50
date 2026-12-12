# 02 — Technical Architecture

> **Status:** Placeholder — populate with the approved Technical Architecture specification.

## 1. System Overview

- Separate Next.js (App Router) frontend and Express.js REST API backend (`/api/v1`)
- PostgreSQL as the single source of truth via Prisma ORM

## 2. High-Level Architecture Diagram

_To be populated from approved Technical Architecture document._

## 3. Backend Module Architecture

- `auth`, `users`, `students`, `departments`, `cases`, `tasks`, `notifications`, `activity`, `analytics`, `audit-logs`

## 4. Frontend Architecture

- Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui
- Feature-sliced organization under `src/features/`

## 5. API Design Conventions

- Versioned REST endpoints under `/api/v1`
- Zod request validation and centralized error handling

## 6. Data Persistence & Migrations

- PostgreSQL managed via Docker Compose (local) and Prisma Migrations

## 7. Background Jobs & Notifications

_To be populated from approved Technical Architecture document._

## 8. Deployment & Observability

_To be populated from approved Technical Architecture document._
