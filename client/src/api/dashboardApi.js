import { api } from './client';

export const dashboardApi = {
  getSummary: async () => {
    const res = await api.get('/dashboard/summary');
    return res.data.data;
  },
};
