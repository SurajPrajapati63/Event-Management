import { api } from './client';

export const authApi = {
  getMe: async () => {
    const res = await api.get('/auth/me');
    return res.data.data.organization;
  },
  login: async (payload) => {
    const res = await api.post('/auth/login', payload);
    return res.data.data.organization;
  },
  register: async (formData) => {
    const res = await api.post('/auth/register', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data.organization;
  },
  logout: async () => {
    await api.post('/auth/logout');
  },
  updateProfile: async (formData) => {
    const res = await api.patch('/auth/me', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data.organization;
  },
  changePassword: async (payload) => {
    const res = await api.patch('/auth/password', payload);
    return res.data;
  },
};
