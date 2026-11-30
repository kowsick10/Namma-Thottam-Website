import axios from 'axios';
import { API_BASE_URL } from '../config';

export const TOKEN_KEY = 'nt_token';

const api = axios.create({
  baseURL: API_BASE_URL,
  // Free cloud backends (e.g. Render free plan) sleep when idle and need up to ~60 s to wake up.
  timeout: 70000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const RETRYABLE = [502, 503, 504];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const status = error.response?.status;

    // Retry safe (GET) requests once if the backend was waking up or briefly unreachable.
    if (config && config.method === 'get' && !config.__retried && (!error.response || RETRYABLE.includes(status))) {
      config.__retried = true;
      await new Promise((r) => setTimeout(r, 3000));
      return api(config);
    }

    // A 401 means the token expired or was revoked: clear it and let the app react.
    if (status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('nt:session-expired'));
    }
    return Promise.reject(error);
  },
);

/** Turns any axios error into a friendly, human readable message. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (error.code === 'ECONNABORTED') return 'The server is taking longer than usual (it may be waking up). Please try again.';
  if (!error.response) return 'Cannot reach the Namma Thottam server right now. Please check your connection and try again in a minute.';
  return error.response.data?.message || fallback;
}

/** Field level validation errors returned by the backend ({ field: message }). */
export function fieldErrors(error) {
  return error?.response?.data?.fieldErrors || {};
}

export default api;
