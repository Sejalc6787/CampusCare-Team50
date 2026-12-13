import type { LookupOption } from '@/types';
import { apiFetch } from './api';

export const lookupsService = {
  getSupportCategories(): Promise<LookupOption[]> {
    return apiFetch<LookupOption[]>('/lookups/support-categories');
  },
  getDepartments(): Promise<LookupOption[]> {
    return apiFetch<LookupOption[]>('/lookups/departments');
  },
};
