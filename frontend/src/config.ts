// Frontend environment variables
// Copy from .env.example and fill in your values

// The hosting dashboard still sets the old API name, and Google sign-in only works
// when it starts on the same host it returns to.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace('//fyp-api.', '//kitta-api.')
export const APP_TITLE = 'Kitta'
export const REFRESH_INTERVAL_MS = 30000 // 30 seconds
