# UniSync: Our Amendments (override docs 01-09 only where stated)

## A. Shared Full Case Block (visibility)
GET /cases/:id returns a different DTO per role.

DEPARTMENT_STAFF: allowed only if their department has a task on the case, otherwise 404. DTO contains:
- ownTask: full details, including the department's own notes.
- caseContext: caseNumber, summary, support categories, priority, status. No student contact details.
- siblingTasks[]: for each OTHER task: taskNumber, departmentName, status, dueAt, assignee display name, and its notes with visibility CASE_TEAM_INTERNAL (with author name and department). Add completionSummary only if that department has is_sensitive = false. If the sibling department is_sensitive = true, return ONLY departmentName, taskNumber, status, dueAt.
- Note visibility: STUDENT_VISIBLE = student + team. CASE_TEAM_INTERNAL = coordinator + every department on the case. DEPARTMENT_INTERNAL = coordinator + the author's own department only. RESTRICTED = never returned by case or task endpoints; creating one is rejected in the MVP.
- timeline: activity rows with audience STUDENT or CASE_TEAM, plus DEPARTMENT rows whose metadata.departmentId equals the user's department.
- Staff may modify only their own department's task. Reading siblings never allows writing them.

COORDINATOR: everything except RESTRICTED notes, including all departments' notes and the full timeline.

STUDENT: caseNumber, summary, student-safe status label, department progress (departmentName + label NOT_STARTED / IN_PROGRESS / COMPLETED derived from task status), timeline rows with audience STUDENT, case_messages, closingSummary once closed, own follow-ups. Never notes or completion summaries.

SUPER_ADMIN: caseNumber, status, priority, dates, coordinator name, department names, task counts. Never summary text, description or notes.

## B. Case ownership
- PATCH /cases/:id/assign-coordinator: a COORDINATOR with an empty body self-claims. It must be atomic: UPDATE cases SET coordinator_id = :me, status = 'UNDER_REVIEW' WHERE id = :id AND coordinator_id IS NULL. Zero rows updated returns 409 CONFLICT ("already claimed"). SUPER_ADMIN may assign or reassign by coordinatorId (audited).
- After a claim, only the owner coordinator (or SUPER_ADMIN by reassign) may: reject, request-info, send updates, add/remove departments, create/edit/cancel/waive/reopen tasks, respond to a task, escalate, close, reopen the case. Other coordinators in scope may READ and get 403 on these actions.
- Every seeded coordinator gets a coordinator_scopes row with scope_type UNIVERSITY. GET /cases takes view = unassigned | mine | all | closed.

## C. Status rules (enums exactly as in doc 07; priority default is NORMAL)
Resolved task states = COMPLETED, CANCELLED, WAIVED.

Case transitions:
- SUBMITTED to UNDER_REVIEW: claim.
- UNDER_REVIEW to REJECTED: reason required.
- UNDER_REVIEW to WAITING_FOR_STUDENT: request-info. Student respond returns it to UNDER_REVIEW (if no tasks yet) or runs recompute.
- First task created: case becomes ASSIGNED.
- Derived, run after EVERY task change while the case is ASSIGNED, IN_PROGRESS, READY_TO_CLOSE or REOPENED: (1) at least one task, all resolved, at least one COMPLETED: READY_TO_CLOSE. (2) else any task IN_PROGRESS or WAITING_FOR_INFORMATION: IN_PROGRESS. (3) else ASSIGNED.
- READY_TO_CLOSE to CLOSED: coordinator close only. Closing from any other status returns 409 INVALID_TRANSITION.
- CLOSED to REOPENED: reopen with reason. A new task then triggers recompute.
- WAITING_FOR_DEPARTMENT exists in the enum but is unused in the MVP.

Task transitions: PENDING to ASSIGNED (claim) to IN_PROGRESS to WAITING_FOR_INFORMATION and back to IN_PROGRESS, then COMPLETED (completion_summary at least 10 characters). Coordinator may move any unresolved task to CANCELLED or WAIVED with a reason (stored in tasks.status_reason). Coordinator may reopen a COMPLETED task (reason, audited) to IN_PROGRESS. Staff may set IN_PROGRESS only on a task assigned to them.

## D. Schema additions (one new Prisma migration on top of doc 07)
- cases: previous_case_id uuid null FK cases; is_escalated boolean default false; escalated_at timestamptz null; escalation_reason text null; rejection_reason text null; closing_summary text null.
- tasks: task_number varchar(30) unique not null (from sequence, TASK-101 onward); status_reason text null. Partial unique index on (case_id, department_id) WHERE status NOT IN ('COMPLETED','CANCELLED','WAIVED').
- cases.case_number from a sequence starting at 1001, formatted CASE-1001.
- departments: is_sensitive boolean default false.
- refresh_sessions: id uuid pk, user_id fk, token_hash text unique, expires_at, revoked_at null, replaced_by uuid null, user_agent text null, ip text null, created_at.
- case_messages: id uuid pk, case_id fk, sender_id fk, message_type enum (UPDATE, INFO_REQUEST, REPLY), body text, created_at. This is the student-visible conversation.
- Creating a task for a department that has no case_departments row creates that row in the same transaction.

## E. Endpoints (doc 02 inventory plus these; all under /api/v1)
Auth: POST /auth/register, /auth/login, /auth/refresh, /auth/logout; GET /auth/me.
Lookups (any signed-in user): GET /lookups/support-categories, GET /lookups/departments (active, id and name only).
Cases:
- POST /cases (STUDENT): summary, description?, categoryIds[], preferredContactMethod?, consent (must be true), previousCaseId? (must be the student's own CLOSED case).
- GET /cases/mine (STUDENT). GET /cases (COORDINATOR, SUPER_ADMIN). GET /cases/:id (role DTO, section A).
- PATCH /cases/:id/assign-coordinator. POST /cases/:id/reject {reason}. POST /cases/:id/request-info {message}. POST /cases/:id/respond (STUDENT) {body}. POST /cases/:id/updates {body}: student-visible message.
- POST /cases/:id/departments {departmentId}; DELETE /cases/:id/departments/:departmentId (only if no open task for it). Both audited.
- POST /cases/:id/tasks: { tasks: [{ departmentId, title, instructions?, priority?, dueAt }] }, 1 to 6 items, one transaction.
- POST /cases/:id/escalate {reason}. POST /cases/:id/close {closingSummary (10-1000 chars, student-visible), internalNote?}. POST /cases/:id/follow-ups (STUDENT, closed case) {message}. POST /cases/:id/reopen {reason, followUpId?}.
Tasks:
- GET /tasks/mine (DEPARTMENT_STAFF queue; filters status, overdue, assigned = me | unassigned, q). GET /tasks/:id.
- POST /tasks/:id/claim. PATCH /tasks/:id/status {status: IN_PROGRESS | WAITING_FOR_INFORMATION, note?}. POST /tasks/:id/complete {completionSummary}. POST /tasks/:id/notes {content, visibility}.
- Owner coordinator: PATCH /tasks/:id (title, instructions, priority, dueAt), POST /tasks/:id/cancel {reason}, POST /tasks/:id/waive {reason}, POST /tasks/:id/respond {message} (answers WAITING_FOR_INFORMATION), POST /tasks/:id/reopen {reason}.
Notifications: GET /notifications (with unreadCount), PATCH /notifications/:id/read, PATCH /notifications/read-all.
Admin (SUPER_ADMIN): GET/POST/PATCH /admin/departments; POST and DELETE /admin/departments/:id/members; GET/POST/PATCH /admin/users; PUT /admin/users/:id/coordinator-scope; GET /admin/analytics/overview; GET /admin/audit-logs.

## F. Follow-up
A student on a CLOSED case posts a follow-up (follow_ups row, status OPEN). The coordinator is notified and may reopen (marks the follow-up handled). The student may instead open a new linked case with previousCaseId.

## G. Auth details
- Access JWT 15 minutes, returned in the JSON body. Refresh token = 64 random bytes, stored only as an HMAC-SHA256 hash (keyed with JWT_REFRESH_SECRET) in refresh_sessions, sent as an HttpOnly, SameSite=Lax cookie scoped to /api/v1/auth, 7 days, rotated on every refresh. Reusing a revoked refresh token revokes all of that user's sessions.
- Passwords: bcryptjs, cost 12. Register creates STUDENT only; role is server-assigned.
- CORS: origin FRONTEND_URL, credentials true. Rate limits: login and register 10 per 15 minutes per IP; refresh 30.

## H. Notifications (type: recipient)
CASE_SUBMITTED: coordinators in scope. COORDINATOR_ASSIGNED: student. TASK_ASSIGNED: department queue (all active members). TASK_CLAIMED, TASK_STATUS_CHANGED, TASK_COMPLETED, TASK_NEEDS_INFO: owner coordinator. TASK_INFO_ANSWERED: task assignee. CASE_UPDATE and INFO_REQUESTED: student. STUDENT_RESPONDED, FOLLOW_UP_SUBMITTED: owner coordinator. CASE_READY_TO_CLOSE: owner coordinator. TASK_OVERDUE: assignee (or department queue) and owner coordinator. CASE_ESCALATED: assignees of overdue tasks and super admins. CASE_CLOSED, CASE_REOPENED: student and the case team.

## I. Audit events
USER_CREATED, USER_DEACTIVATED, ROLE_CHANGED, DEPARTMENT_CREATED, DEPARTMENT_UPDATED, MEMBERSHIP_CHANGED, COORDINATOR_ASSIGNED, DEPARTMENT_ADDED, DEPARTMENT_REMOVED, TASK_CREATED, TASK_STATUS_CHANGED, TASK_CANCELLED, TASK_WAIVED, TASK_REOPENED, CASE_ESCALATED, CASE_CLOSED, CASE_REOPENED.

## J. Seed data (fictional; dev password Password@123)
- Departments: Academic Support (ACAD), Counselling and Wellbeing (COUNS, is_sensitive = true), Financial Assistance (FIN), Career Guidance (CAREER), Student Welfare (WELF).
- Users: admin@unisync.test (SUPER_ADMIN); priya@unisync.test and rohan@unisync.test (COORDINATOR, UNIVERSITY scope); one staff per department: academic@, counselling@, finance@, career@, welfare@ (all @unisync.test), plus a second Academic staff; students rahul@, ananya@, karan@ (@unisync.test).
- Support categories: Academic, Financial, Wellbeing, Career, Welfare, Other.
- Sample cases: one SUBMITTED and unassigned; one IN_PROGRESS with three tasks in mixed states; one CLOSED. Rahul's demo case is created live.