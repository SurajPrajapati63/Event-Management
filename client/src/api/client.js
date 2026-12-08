import axios from 'axios';
import toast from 'react-hot-toast';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
});

let unauthorizedHandler = null;
let lastNetworkToastAt = 0;

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';

    if (!error.response) {
      const now = Date.now();
      if (now - lastNetworkToastAt > 4000) {
        lastNetworkToastAt = now;
        toast.error('Network error — check your connection and try again.');
      }
      return Promise.reject(error);
    }

    const isAuthProbe =
      url.includes('/auth/me') || url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isAuthProbe && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    return Promise.reject(error);
  }
);

export function getErrorMessage(error, fallback = 'Something went wrong') {
  return error?.response?.data?.message || error?.message || fallback;
}

/**
 * Maps server field-level validation errors (`errors: [{ field, message }]`) onto React Hook Form.
 */
export function applyServerErrorsToForm(error, setError) {
  const fieldErrors = error?.response?.data?.errors;
  if (!Array.isArray(fieldErrors) || typeof setError !== 'function') {
    return false;
  }

  let mapped = false;
  for (const item of fieldErrors) {
    if (item?.field && item?.message) {
      setError(item.field, { type: 'server', message: item.message });
      mapped = true;
    }
  }
  return mapped;
}
