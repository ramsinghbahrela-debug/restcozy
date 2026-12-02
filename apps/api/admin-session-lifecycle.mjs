import { newSessionToken, hashSessionToken } from './admin-session.mjs';

// Internal service boundary: caller must supply a subject from a trusted,
// server-verified identity provider. Never pass request body identity here.
export async function issueAdminSession(db, verifiedSubject, ttlSeconds = 3600) {
  if (typeof verifiedSubject !== 'string' || !verifiedSubject.trim() ||
      !Number.isInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > 28800)
    throw new TypeError('Invalid session issuance parameters');
  const token = newSessionToken();
  const result = await db.query(
    `INSERT INTO admin_sessions (admin_user_id, token_hash, expires_at)
     SELECT id, $2, now() + ($3::integer * interval '1 second')
     FROM admin_users WHERE auth_subject = $1 AND disabled = false
       AND role IN ('owner','admin','catalog_editor')
     RETURNING expires_at`, [verifiedSubject, hashSessionToken(token), ttlSeconds]);
  if (result.rows.length !== 1) return null;
  return { token, expiresAt: result.rows[0].expires_at };
}

// Idempotent logout; never accept a user ID from the client.
export async function revokeAdminSession(db, token) {
  const hash = hashSessionToken(token);
  if (!hash) return false;
  const result = await db.query(
    'UPDATE admin_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL',
    [hash]);
  return result.rowCount === 1;
}
