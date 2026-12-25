import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { MOBILE_API } from './constants';

const TOKEN_KEY = 'shivkara_jwt';

export const api = axios.create({ baseURL: MOBILE_API });

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export async function saveToken(token: string) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function getToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export type LoginPayload = { email: string; password: string };
export type RegisterPayload = { name: string; email: string; password: string };

export const authApi = {
  login: (data: LoginPayload) => api.post<{ token: string; user: MobileUser }>('/auth/login', data),
  register: (data: RegisterPayload) => api.post<{ token: string; user: MobileUser }>('/auth/register', data),
  me: () => api.get<MobileUser>('/auth/me'),
};

export const dashboardApi = {
  get: () => api.get<DashboardData>('/dashboard'),
};

export const postsApi = {
  list: (params?: { status?: string; page?: number }) => api.get<{ posts: Post[] }>('/posts', { params }),
  create: (data: Partial<Post>) => api.post<Post>('/posts', data),
};

export const leadsApi = {
  list: (params?: { status?: string }) => api.get<{ leads: Lead[] }>('/leads', { params }),
};

export const inboxApi = {
  list: () => api.get<{ conversations: Conversation[] }>('/inbox'),
};

// Types
export interface MobileUser {
  id: string;
  email: string;
  name: string;
  practiceId: string;
  role: string;
  isAdmin: boolean;
  onboardingDone: boolean;
  practiceName?: string;
}

export interface DashboardData {
  stats: { label: string; value: string; change: number; color: string }[];
  recentLeads: Lead[];
  pendingPosts: Post[];
  pendingReviews: number;
}

export interface Post {
  id: string;
  caption: string;
  status: string;
  scheduledAt: string;
  platforms: string[];
  mediaUrl?: string;
}

export interface Lead {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  source: string;
  status: string;
  service?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  patientName: string;
  lastMessage: string;
  unread: number;
  channel: string;
  updatedAt: string;
}
