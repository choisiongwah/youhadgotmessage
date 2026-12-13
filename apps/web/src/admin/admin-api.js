export async function adminRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error ?? 'Request failed');
    error.details = payload.details ?? payload.references ?? [];
    error.status = response.status;
    throw error;
  }
  return payload;
}
