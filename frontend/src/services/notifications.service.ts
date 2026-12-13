import type { NotificationsResponse } from '@/types';
import { apiFetch, buildQueryString } from './api';

export const notificationsService = {
  list(params: { unread?: boolean; page?: number; limit?: number } = {}): Promise<NotificationsResponse> {
    return apiFetch<NotificationsResponse>(
      `/notifications${buildQueryString(params)}`,
    );
  },

  markRead(id: string): Promise<{ id: string; readAt: string }> {
    return apiFetch<{ id: string; readAt: string }>(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
  },

  markAllRead(): Promise<{ updatedCount: number }> {
    return apiFetch<{ updatedCount: number }>('/notifications/read-all', {
      method: 'PATCH',
    });
  },
};
