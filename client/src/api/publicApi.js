import { API_BASE_URL, api } from './client';

export const publicApi = {
  getEventBySlug: async (slug) => {
    const res = await api.get(`/public/events/${slug}`);
    return res.data.data;
  },
  register: async (slug, payload, { isMultipart = false, idempotencyKey = '' } = {}) => {
    const headers = {};
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    if (isMultipart) headers['Content-Type'] = 'multipart/form-data';

    const res = await api.post(`/public/events/${slug}/register`, payload, { headers });
    return res.data.data;
  },
  getRegistration: async (registrationId) => {
    const res = await api.get(`/public/registrations/${registrationId}`);
    return res.data.data.registration;
  },
  getTicketPdfUrl: (registrationId) => {
    return `${API_BASE_URL}/public/registrations/${registrationId}/ticket`;
  },
};
