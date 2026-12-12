# 03 — Security and Access Control

> **Status:** Placeholder — populate with the approved Security & Access Control specification.

## 1. Authentication Strategy

- JWT authentication with short-lived access tokens
- Refresh-token rotation
- Secure HTTP-only cookies

## 2. Role-Based Access Control (RBAC)

- Roles: `STUDENT`, `COORDINATOR`, `DEPARTMENT_STAFF`, `SUPER_ADMIN`
- Server-side enforcement on all protected API routes

## 3. Resource-Level Authorization

- Department-scoped task access for Department Staff
- Case ownership checks for Students and Coordinators

## 4. Sensitive Data Isolation

- Wellbeing and counselling records must never be exposed through the general case-management layer.

## 5. HTTP & Application Security

- Helmet security headers
- Strict CORS origin policy
- Zod input validation and sanitization
- Audit logging for privileged actions

## 6. Secret Management

- Environment-only configuration; no hardcoded secrets.
