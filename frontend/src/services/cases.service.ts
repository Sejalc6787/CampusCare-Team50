import type {
  AdminCaseDto,
  CaseListItem,
  CaseStatus,
  CoordinatorCaseDto,
  DepartmentCaseDto,
  PaginatedResponse,
  Priority,
  StudentCaseDto,
} from '@/types';
import { apiFetch, buildQueryString } from './api';

export interface CreateCasePayload {
  summary: string;
  description?: string;
  categoryIds: string[];
  preferredContactMethod?: string;
  consent: true;
  previousCaseId?: string;
}

export interface CaseListParams {
  view?: 'unassigned' | 'mine' | 'all' | 'closed';
  q?: string;
  status?: CaseStatus;
  priority?: Priority;
  departmentId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
  sort?: 'createdAt' | 'submittedAt' | 'priority' | 'status';
  order?: 'asc' | 'desc';
}

export const casesService = {
  create(payload: CreateCasePayload): Promise<StudentCaseDto> {
    return apiFetch<StudentCaseDto>('/cases', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listMine(params: { status?: CaseStatus; page?: number; limit?: number } = {}): Promise<
    PaginatedResponse<StudentCaseDto>
  > {
    return apiFetch<PaginatedResponse<StudentCaseDto>>(
      `/cases/mine${buildQueryString(params)}`,
    );
  },

  list(params: CaseListParams = {}): Promise<PaginatedResponse<CaseListItem>> {
    return apiFetch<PaginatedResponse<CaseListItem>>(
      `/cases${buildQueryString(params as Record<string, string | number | undefined>)}`,
    );
  },

  getStudentCase(id: string): Promise<StudentCaseDto> {
    return apiFetch<StudentCaseDto>(`/cases/${id}`);
  },

  getDepartmentCase(id: string): Promise<DepartmentCaseDto> {
    return apiFetch<DepartmentCaseDto>(`/cases/${id}`);
  },

  getCoordinatorCase(id: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}`);
  },

  getAdminCase(id: string): Promise<AdminCaseDto> {
    return apiFetch<AdminCaseDto>(`/cases/${id}`);
  },

  assignCoordinator(id: string, coordinatorId?: string): Promise<CoordinatorCaseDto | AdminCaseDto> {
    return apiFetch<CoordinatorCaseDto | AdminCaseDto>(`/cases/${id}/assign-coordinator`, {
      method: 'PATCH',
      body: JSON.stringify(coordinatorId ? { coordinatorId } : {}),
    });
  },

  reject(id: string, reason: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  requestInfo(id: string, message: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}/request-info`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  sendUpdate(id: string, body: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}/updates`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },

  studentRespond(id: string, body: string): Promise<StudentCaseDto> {
    return apiFetch<StudentCaseDto>(`/cases/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },

  addDepartment(id: string, departmentId: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}/departments`, {
      method: 'POST',
      body: JSON.stringify({ departmentId }),
    });
  },

  removeDepartment(id: string, departmentId: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}/departments/${departmentId}`, {
      method: 'DELETE',
    });
  },

  createFollowUp(
    id: string,
    message: string,
  ): Promise<{ id: string; caseId: string; status: string; createdAt: string }> {
    return apiFetch(`/cases/${id}/follow-ups`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  escalate(id: string, reason: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}/escalate`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  close(id: string, closingSummary: string, internalNote?: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}/close`, {
      method: 'POST',
      body: JSON.stringify({
        closingSummary,
        ...(internalNote && internalNote.trim() ? { internalNote: internalNote.trim() } : {}),
      }),
    });
  },

  reopen(id: string, reason: string, followUpId?: string): Promise<CoordinatorCaseDto> {
    return apiFetch<CoordinatorCaseDto>(`/cases/${id}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ reason, ...(followUpId ? { followUpId } : {}) }),
    });
  },
};
