import type { CoordinatorKpis } from '@/types';
import { apiFetch } from './api';

export const analyticsService = {
  getCoordinatorKpis(): Promise<CoordinatorKpis> {
    return apiFetch<CoordinatorKpis>('/analytics/coordinator-kpis');
  },
};
