import api from './api';
import { invalidateListings } from './listingService';
import type { ApiResponse } from '../types';

export interface PublicComment {
  id: number;
  user_id: number | null;
  author: string | null;
  content: string | null;
  created_at: string;
  reply_count: number;
}

export interface CommentPage {
  comments: PublicComment[];
  total: number;
  count?: number;
  page: number;
  limit: number;
}

interface Interest {
  count: number;
  interested: boolean;
}

export const commentService = {
  async page(path: string, page: number, signal: AbortSignal) {
    const result = await api.get<ApiResponse<CommentPage>>(path, { params: { page, limit: 10 }, signal });
    return result.data.data;
  },

  async post(path: string, content: string) {
    const result = await api.post<ApiResponse<{ comment: PublicComment }>>(path, { content });
    invalidateListings();
    return result.data.data.comment;
  },

  async remove(id: number) {
    await api.delete('/comments/' + id);
    invalidateListings();
  },

  async interest(id: string, signal: AbortSignal) {
    const result = await api.get<ApiResponse<Interest>>('/listings/' + id + '/interested', { signal });
    return result.data.data;
  },

  async setInterest(id: string, selected: boolean) {
    const path = '/listings/' + id + '/interested';
    const result = selected ? await api.post<ApiResponse<Interest>>(path) : await api.delete<ApiResponse<Interest>>(path);
    return result.data.data;
  },
};
