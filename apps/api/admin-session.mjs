import { createHash, randomBytes } from 'node:crypto';

// Opaque session tokens: only hashes are stored. Identity and role come from
// the database on every request, never from a browser-supplied principal.
export function newSessionToken() { return randomBytes(32).toString('base64url'); }
export function hashSessionToken(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return createHash('sha256').update(token).digest('hex');
}
export async function resolveAdminSession(db, token) {
  const hash = hashSessionToken(token);
  if (!hash) return null;
  const result = await db.query(
    `SELECT u.auth_subject, u.role FROM admin_sessions s
     JOIN admin_users u ON u.id = s.admin_user_id
     WHERE s.token_hash = $1 AND s.revoked_at IS NULL
       AND s.expires_at > now() AND u.disabled = false`, [hash]);
  if (result.rows.length !== 1) return null;
  const row = result.rows[0];
  if (!['owner','admin','catalog_editor'].includes(row.role) ||
      typeof row.auth_subject !== 'string' || !row.auth_subject) return null;
  return { verified: true, disabled: false, subject: row.auth_subject, role: row.role };
}
