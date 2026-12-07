import jwt from 'jsonwebtoken';

export const COOKIE_NAME = 'aegis_token';

export function signToken(user, { secret, expiresIn }) {
  return jwt.sign({ sub: user.id, role: user.role, tv: user.tokenVersion || 0 }, secret, {
    expiresIn,
    issuer: 'aegisheal',
  });
}

export function verifyToken(token, secret) {
  try {
    return jwt.verify(token, secret, { issuer: 'aegisheal' });
  } catch {
    return null;
  }
}

/**
 * Cookie flags for the session token. When the token is given, the cookie expires together
 * with it (JWT_EXPIRES_IN), instead of a fixed 24 h that could end a 7-day session early or
 * keep a dead 8-hour token around for a further 16 hours.
 */
export function cookieOptions(secure, token) {
  const exp = token ? jwt.decode(token)?.exp : undefined;
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: Boolean(secure),
    path: '/',
    maxAge: exp ? Math.max(0, exp * 1000 - Date.now()) : 1000 * 60 * 60 * 24,
  };
}
