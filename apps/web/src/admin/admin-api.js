export async function adminRequest(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }, ...options });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error ?? 'Request failed');
    error.details = payload.details ?? [];
    error.status = response.status;
    throw error;
  }
  return payload;
}
