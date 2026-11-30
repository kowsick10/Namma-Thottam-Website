// Where the Spring Boot API lives.
//  - Local development: "/api" (Vite proxies it to http://localhost:8080)
//  - Vercel / production: set VITE_API_BASE_URL to the backend, e.g. https://namma-thottam-api.onrender.com/api
const raw = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '');

/** Base URL for REST calls. "/api" is appended if the value is just the backend origin. */
export const API_BASE_URL = /^https?:\/\//i.test(raw) && !/\/api$/i.test(raw) ? `${raw}/api` : raw;

/**
 * Origin that serves uploaded images (/uploads/...). Defaults to the backend origin taken from
 * API_BASE_URL, so a single VITE_API_BASE_URL variable is enough on Vercel.
 */
export const ASSET_BASE_URL = (
  import.meta.env.VITE_ASSET_BASE_URL ||
  (/^https?:\/\//i.test(API_BASE_URL) ? new URL(API_BASE_URL).origin : '')
).replace(/\/+$/, '');
