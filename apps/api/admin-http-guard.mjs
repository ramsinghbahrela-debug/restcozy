import { resolveAdminSession } from './admin-session.mjs';
export const cookieName = '__Host-restcozy_admin';
export function sessionCookie(token, maxAge = 3600) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || typeof token !== 'string' ||
      !Number.isInteger(maxAge) || maxAge < 60 || maxAge > 28800) throw new TypeError('Invalid cookie');
  return cookieName + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + maxAge;
}
export function clearSessionCookie() {
  return cookieName + '=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
}
export function readSessionCookie(header) {
  if (typeof header !== 'string') return null;
  const matches = header.split(';').map(s => s.trim()).filter(s => s.startsWith(cookieName + '='));
  if (matches.length !== 1) return null;
  const token = matches[0].slice(cookieName.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}
// Framework-neutral guard. expectedOrigin must be trusted server configuration,
// never derived from Host or forwarded headers. No CORS is granted here.
export async function authorizeAdminRequest(db, request, { expectedOrigin, roles } = {}) {
  const method = request.method;
  if (!['GET','HEAD','POST','PUT','PATCH','DELETE'].includes(method)) return {status:405};
  if (!Array.isArray(roles) || !roles.length || !roles.every(r => ['owner','admin','catalog_editor'].includes(r))) return {status:403};
  if (!['GET','HEAD'].includes(method)) {
    let origin;
    try { origin = new URL(expectedOrigin); } catch { return {status:403}; }
    if (origin.protocol !== 'https:' || origin.origin !== expectedOrigin ||
        request.headers.get('origin') !== expectedOrigin ||
        request.headers.get('sec-fetch-site') === 'cross-site') return {status:403};
  }
  const principal = await resolveAdminSession(db, readSessionCookie(request.headers.get('cookie')));
  if (!principal) return {status:401};
  if (!roles.includes(principal.role)) return {status:403};
  return {status:200, principal};
}
