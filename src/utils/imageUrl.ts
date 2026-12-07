// The API returns image paths relative to its own host; a full URL is kept as it is
export function imageUrl(path: string): string {
  if (/^(https?:|data:)/i.test(path)) return path
  return `${import.meta.env.VITE_API_URL ?? 'http://localhost:5000'}${path}`
}
