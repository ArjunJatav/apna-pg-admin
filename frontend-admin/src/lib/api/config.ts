export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100/v1';

/** Turns a photo path from the API, like `/uploads/a.jpg`, into a full address. */
export function fileUrl(path: string): string {
  return new URL(path, API_BASE).toString();
}
