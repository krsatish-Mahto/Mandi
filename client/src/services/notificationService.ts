import api from './api';
import type { ApiResponse, NotificationItem } from '../types';

export interface NotificationPage {
  notifications: NotificationItem[];
  total: number;
  limit: number;
}

export const notificationService = {
  async list(page: number, limit: number, signal: AbortSignal, type?: string) {
    const response = await api.get<ApiResponse<NotificationPage>>('/notifications', {
      params: { page, limit, type }, signal,
    });
    return response.data.data;
  },
  async count(signal: AbortSignal) {
    const response = await api.get<ApiResponse<{ count: number }>>('/notifications/count', { signal });
    return response.data.data.count;
  },
  async setRead(id: number, read: boolean) {
    await api.post('/notifications/' + id + '/read', { read });
  },
  async remove(id: number) {
    await api.delete('/notifications/' + id);
  },
};
