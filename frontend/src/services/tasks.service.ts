import type {
  DepartmentTaskStats,
  NoteVisibility,
  PaginatedResponse,
  Priority,
  TaskDetailDto,
  TaskListItem,
  TaskStatus,
} from '@/types';
import { apiFetch, buildQueryString } from './api';

export interface CreateTaskItem {
  departmentId: string;
  title: string;
  instructions?: string;
  priority: Priority;
  dueAt: string;
}

export interface TaskListParams {
  status?: TaskStatus;
  overdue?: boolean;
  assigned?: 'me' | 'unassigned';
  q?: string;
  page?: number;
  limit?: number;
}

export const tasksService = {
  getStats(): Promise<DepartmentTaskStats> {
    return apiFetch<DepartmentTaskStats>('/tasks/stats');
  },

  listMine(params: TaskListParams = {}): Promise<PaginatedResponse<TaskListItem>> {
    return apiFetch<PaginatedResponse<TaskListItem>>(
      `/tasks/mine${buildQueryString(params as Record<string, string | number | boolean | undefined>)}`,
    );
  },

  getById(id: string): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}`);
  },

  createBatch(caseId: string, tasks: CreateTaskItem[]): Promise<TaskDetailDto[]> {
    return apiFetch<TaskDetailDto[]>(`/cases/${caseId}/tasks`, {
      method: 'POST',
      body: JSON.stringify({ tasks }),
    });
  },

  claim(id: string): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}/claim`, { method: 'POST' });
  },

  updateStatus(
    id: string,
    status: 'IN_PROGRESS' | 'WAITING_FOR_INFORMATION',
    note?: string,
  ): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(note && note.trim() ? { note: note.trim() } : {}) }),
    });
  },

  complete(id: string, completionSummary: string): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify({ completionSummary }),
    });
  },

  addNote(id: string, content: string, visibility: NoteVisibility): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ content, visibility }),
    });
  },

  edit(
    id: string,
    payload: { title?: string; instructions?: string; priority?: Priority; dueAt?: string },
  ): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  cancel(id: string, reason: string): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  waive(id: string, reason: string): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}/waive`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  reopen(id: string, reason: string): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  respond(id: string, message: string): Promise<TaskDetailDto> {
    return apiFetch<TaskDetailDto>(`/tasks/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },
};
