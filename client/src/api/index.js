import { http } from './http';

export const authApi = {
  register: (data) => http('/auth/register', { method: 'POST', body: data }),
  login: (data) => http('/auth/login', { method: 'POST', body: data }),
  me: () => http('/auth/me'),
};

export const tasksApi = {
  list: (query, signal) => http('/tasks', { query, signal }),
  get: (id) => http(`/tasks/${id}`),
  create: (data) => http('/tasks', { method: 'POST', body: data }),
  update: (id, data) => http(`/tasks/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => http(`/tasks/${id}`, { method: 'DELETE' }),
  stats: () => http('/tasks/stats'),
};

export const aiApi = {
  status: () => http('/ai/status'),
  describe: (data) => http('/ai/describe', { method: 'POST', body: data }),
  breakdown: (data) => http('/ai/breakdown', { method: 'POST', body: data }),
  suggestions: () => http('/ai/suggestions', { method: 'POST' }),
};
