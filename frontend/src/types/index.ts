export const USER_ROLES = [
  'STUDENT',
  'COORDINATOR',
  'DEPARTMENT_STAFF',
  'SUPER_ADMIN',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const CASE_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'WAITING_FOR_STUDENT',
  'WAITING_FOR_DEPARTMENT',
  'ASSIGNED',
  'IN_PROGRESS',
  'READY_TO_CLOSE',
  'REJECTED',
  'CLOSED',
  'REOPENED',
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

export const TASK_STATUSES = [
  'PENDING',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_FOR_INFORMATION',
  'COMPLETED',
  'CANCELLED',
  'WAIVED',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const NOTE_VISIBILITIES = [
  'STUDENT_VISIBLE',
  'CASE_TEAM_INTERNAL',
  'DEPARTMENT_INTERNAL',
] as const;
export type NoteVisibility = (typeof NOTE_VISIBILITIES)[number];

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorDetail {
  field?: string;
  path?: string;
  message: string;
}

export interface ApiErrorResponse {
  success?: false;
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: ApiErrorDetail[];
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export interface HealthStatus {
  status: string;
  service: string;
  environment: string;
  database: 'connected' | 'disconnected';
  uptimeSeconds: number;
  timestamp: string;
}

export interface ReadinessStatus {
  status: 'ready';
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentIds: string[];
  permissions: string[];
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export interface LookupOption {
  id: string;
  name: string;
}

export interface TimelineEntry {
  eventType: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface StudentMessage {
  type: 'UPDATE' | 'INFO_REQUEST' | 'REPLY';
  body: string;
  senderName: string;
  createdAt: string;
}

export interface CoordinatorMessage {
  id: string;
  type: 'UPDATE' | 'INFO_REQUEST' | 'REPLY';
  body: string;
  sender: { id: string; name: string };
  createdAt: string;
}

export interface FollowUpItem {
  id: string;
  message: string;
  status: 'OPEN' | 'HANDLED';
  createdAt: string;
}

export interface StudentDepartmentProgress {
  department: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
}

export interface StudentCaseDto {
  id: string;
  caseNumber: string;
  status: CaseStatus;
  statusLabel: string;
  priority: Priority;
  submittedAt: string | null;
  createdAt: string;
  categories: LookupOption[];
  departments: LookupOption[];
  summary: string;
  description: string | null;
  rejectionReason: string | null;
  closingSummary: string | null;
  coordinator: { name: string } | null;
  tasks: StudentDepartmentProgress[];
  messages: StudentMessage[];
  timeline: TimelineEntry[];
  followUps: FollowUpItem[];
}

export interface TaskNoteItem {
  id?: string;
  visibility: NoteVisibility;
  content: string;
  authorName: string;
  departmentName: string;
  createdAt?: string;
}

export interface CaseTaskSummary {
  id?: string;
  taskNumber: string;
  departmentId?: string;
  departmentName: string;
  isSensitive?: boolean;
  status: TaskStatus;
  dueAt: string | null;
  assigneeName?: string | null;
  completionSummary?: string | null;
  notes?: TaskNoteItem[];
}

export interface DepartmentCaseDto {
  caseContext: {
    caseNumber: string;
    summary: string;
    supportCategories: string[];
    priority: Priority;
    status: CaseStatus;
  };
  ownTask: CaseTaskSummary | null;
  siblingTasks: CaseTaskSummary[];
  timeline: TimelineEntry[];
}

export interface CoordinatorCaseDto {
  id: string;
  caseNumber: string;
  status: CaseStatus;
  priority: Priority;
  submittedAt: string | null;
  createdAt: string;
  categories: LookupOption[];
  departments: LookupOption[];
  summary: string;
  description: string | null;
  coordinator: { id: string; name: string } | null;
  student?: { name: string };
  tasks: CaseTaskSummary[];
  messages: CoordinatorMessage[];
  timeline: TimelineEntry[];
  followUps: FollowUpItem[];
}

export interface AdminCaseDto {
  id: string;
  caseNumber: string;
  status: CaseStatus;
  priority: Priority;
  submittedAt: string | null;
  createdAt: string;
  categories: LookupOption[];
  departments: LookupOption[];
  coordinator: string | null;
  taskCount: number;
  timeline: TimelineEntry[];
}

export interface CaseListItem {
  id?: string;
  caseNumber: string;
  summary?: string;
  priority: Priority;
  status: CaseStatus;
  coordinator: string | null;
  departments: string[];
  taskCount: number;
  resolvedTaskCount: number;
  hasOverdue: boolean;
  nextAction: string;
  submittedAt: string | null;
}

export interface TaskListItem {
  id: string;
  taskNumber: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  dueAt: string | null;
  department: string;
  case: {
    id: string;
    caseNumber: string;
    status: CaseStatus;
  };
}

export interface TaskDetailDto {
  id: string;
  taskNumber: string;
  title: string;
  instructions: string | null;
  status: TaskStatus;
  priority: Priority;
  dueAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  completionSummary?: string | null;
  department: LookupOption;
  assignee: { id: string; name: string } | null;
  case: {
    id: string;
    caseNumber: string;
    status: CaseStatus;
    summary?: string;
  };
  notes: Array<{
    id: string;
    content: string;
    visibility: NoteVisibility;
    authorName: string;
    departmentName: string;
    createdAt: string;
  }>;
}

export interface DepartmentTaskStats {
  assignedToMe: number;
  unassigned: number;
  inProgress: number;
  overdue: number;
}

export interface CoordinatorKpis {
  unassigned: number;
  inReview: number;
  active: number;
  waiting: number;
  overdue: number;
  readyToClose: number;
}

export interface NotificationItem {
  id: string;
  caseId: string | null;
  taskId: string | null;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsResponse extends PaginatedResponse<NotificationItem> {
  unreadCount: number;
}

export interface AdminDepartment {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  isSensitive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: string;
  memberships?: Array<{
    departmentId: string;
    department: { name: string };
  }>;
  coordinatorScopes?: Array<{
    id: string;
    scopeType: 'UNIVERSITY' | 'DEPARTMENT';
    departmentId: string | null;
  }>;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  eventType: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  caseId: string | null;
  taskId: string | null;
}

export interface AdminOverview {
  activeCases: number;
  casesByStatus: Record<string, number>;
  openTasks: number;
  overdueTasks: number;
  resolvedThisMonth: number;
  workloadByDepartment: Array<{
    id: string;
    name: string;
    open: number;
    overdue: number;
  }>;
  averageResolutionHours: number;
  casesSubmittedPerDay: Array<{
    day: string;
    count: number;
  }>;
}
