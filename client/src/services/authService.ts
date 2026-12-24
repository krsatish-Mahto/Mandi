import axios from 'axios';
import api from './api';
import { mapUser, userService } from './userService';
import type { ApiResponse, ApiUser, User } from '../types';

interface AuthResponse {
  token: string;
  user: ApiUser;
}

async function authenticate(path: '/auth/login' | '/auth/register', email: string, password: string) {
  const response = await api.post<ApiResponse<AuthResponse>>(path, { email, password });
  userService.invalidateUser(String(response.data.data.user.id));
  return { token: response.data.data.token, user: mapUser(response.data.data.user) };
}

export const authService = {
  login: (email: string, password: string) => authenticate('/auth/login', email, password),
  register: (email: string, password: string) => authenticate('/auth/register', email, password),
  async me(signal?: AbortSignal): Promise<User> {
    return userService.getCurrentProfile(signal);
  },
  async logout(): Promise<void> {
    await api.post('/auth/logout', undefined, { timeout: 10000 });
  },
};

export function authErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}
