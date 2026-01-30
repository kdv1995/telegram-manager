const fallback = 'http://localhost:3001';

export const env = {
  apiUrl:
    (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
    fallback,
};
