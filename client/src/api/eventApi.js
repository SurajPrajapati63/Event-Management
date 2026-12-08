import { API_BASE_URL, api } from './client';

export const eventApi = {
  list: async (params = {}) => {
    const res = await api.get('/events', { params });
    return res.data.data;
  },
  get: async (id) => {
    const res = await api.get(`/events/${id}`);
    return res.data.data;
  },
  preview: async (id) => {
    const res = await api.get(`/events/${id}/preview`);
    return res.data.data;
  },
  create: async (payload) => {
    const res = await api.post('/events', payload);
    return res.data.data.event;
  },
  update: async (id, payload) => {
    const res = await api.patch(`/events/${id}`, payload);
    return res.data.data.event;
  },
  delete: async (id, confirmName = '') => {
    const res = await api.delete(`/events/${id}`, { data: { confirmName } });
    return res.data;
  },
  updateStatus: async (id, action) => {
    const res = await api.patch(`/events/${id}/status`, { action });
    return res.data.data.event;
  },
  uploadMedia: async (id, formData) => {
    const res = await api.post(`/events/${id}/media`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },
  removeMedia: async (id, payload) => {
    const res = await api.delete(`/events/${id}/media`, { data: payload });
    return res.data.data.event;
  },
  updateLandingPage: async (id, payload) => {
    const res = await api.put(`/events/${id}/landing-page`, payload);
    return res.data.data.landingPage;
  },
  updateForm: async (id, formFields) => {
    const res = await api.put(`/events/${id}/form`, { formFields });
    return res.data.data.formFields;
  },
  listTickets: async (id) => {
    const res = await api.get(`/events/${id}/tickets`);
    return res.data.data.tickets;
  },
  createTicket: async (id, payload) => {
    const res = await api.post(`/events/${id}/tickets`, payload);
    return res.data.data.ticket;
  },
  updateTicket: async (id, ticketId, payload) => {
    const res = await api.patch(`/events/${id}/tickets/${ticketId}`, payload);
    return res.data.data.ticket;
  },
  deleteTicket: async (id, ticketId) => {
    const res = await api.delete(`/events/${id}/tickets/${ticketId}`);
    return res.data;
  },
  reorderTickets: async (id, orderedIds) => {
    const res = await api.patch(`/events/${id}/tickets/reorder`, { orderedIds });
    return res.data.data.tickets;
  },
  getStats: async (id) => {
    const res = await api.get(`/events/${id}/stats`);
    return res.data.data;
  },
  listRegistrations: async (id, params = {}) => {
    const res = await api.get(`/events/${id}/registrations`, { params });
    return res.data.data;
  },
  getRegistrationDetail: async (id, regId) => {
    const res = await api.get(`/events/${id}/registrations/${regId}`);
    return res.data.data.registration;
  },
  cancelRegistration: async (id, regId) => {
    const res = await api.patch(`/events/${id}/registrations/${regId}/cancel`);
    return res.data.data.registration;
  },
  resendEmail: async (id, regId) => {
    const res = await api.post(`/events/${id}/registrations/${regId}/resend-email`);
    return res.data.data;
  },
  getExportCsvUrl: (id, params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const query = qs.toString();
    return `${API_BASE_URL}/events/${id}/registrations/export${query ? `?${query}` : ''}`;
  },
};
