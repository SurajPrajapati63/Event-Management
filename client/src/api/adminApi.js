import { api } from './client';

export const adminApi = {
  getStats: async () => {
    const res = await api.get('/admin/stats');
    return res.data.data;
  },
  listOrganizations: async (params = {}) => {
    const res = await api.get('/admin/organizations', { params });
    return res.data.data;
  },
  setOrgActive: async (id, payload) => {
    const res = await api.patch(`/admin/organizations/${id}/active`, payload);
    return res.data.data.organization;
  },
  listEvents: async (params = {}) => {
    const res = await api.get('/admin/events', { params });
    return res.data.data;
  },
  setEventTakedown: async (id, payload) => {
    const res = await api.patch(`/admin/events/${id}/takedown`, payload);
    return res.data.data.event;
  },
};
