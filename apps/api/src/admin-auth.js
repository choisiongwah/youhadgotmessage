import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'yhm_admin';
const DAY = 60 * 60 * 24;

function signature(value, secret) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

function safeEqual(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createAdminAuth({ password, secret, secureCookie = false }) {
  if (!password || password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be configured with at least 12 characters.');
  }
  const signingSecret = secret || password;
  function issueToken() {
    const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + DAY })).toString('base64url');
    return payload + '.' + signature(payload, signingSecret);
  }
  function isValid(token) {
    if (!token || typeof token !== 'string') return false;
    const [payload, supplied, extra] = token.split('.');
    if (!payload || !supplied || extra) return false;
    if (!safeEqual(signature(payload, signingSecret), supplied)) return false;
    try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Math.floor(Date.now() / 1000); }
    catch { return false; }
  }
  function cookie(token, maxAge = DAY) {
    return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secureCookie ? '; Secure' : ''}`;
  }
  function readCookie(header = '') {
    const item = header.split(';').map((part) => part.trim()).find((part) => part.startsWith(COOKIE + '='));
    return item?.slice(COOKIE.length + 1) ?? '';
  }
  return {
    login(candidate) { return typeof candidate === 'string' && safeEqual(password, candidate) ? issueToken() : null; },
    setCookie(token) { return cookie(token); },
    clearCookie() { return cookie('', 0); },
    requireAdmin(request, response, next) {
      if (!isValid(readCookie(request.headers.cookie))) return response.status(401).json({ error: 'Admin authentication required.' });
      next();
    },
  };
}
