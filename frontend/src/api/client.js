import axios from 'axios';

export const TOKEN_KEY = 'nt_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 20000,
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

// A 401 means the token expired or was revoked: clear it and let the app react.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('nt:session-expired'));
    }
    return Promise.reject(error);
  },
);

/** Turns any axios error into a friendly, human readable message. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  if (!error.response) return 'Cannot reach Namma Thottam right now. Check your internet connection.';
  return error.response.data?.message || fallback;
}

/** Field level validation errors returned by the backend ({ field: message }). */
export function fieldErrors(error) {
  return error?.response?.data?.fieldErrors || {};
}

export default api;
