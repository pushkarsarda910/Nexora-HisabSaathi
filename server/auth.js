'use strict';

const crypto = require('node:crypto');
const {
  findUserByUsername,
  createUser,
  createSession,
  getSession,
  deleteSession,
  getUserById,
} = require('./db');

const COOKIE_NAME = 'hs_session';
const SESSION_DAYS = 30;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

const dummySalt = crypto.randomBytes(16).toString('hex');
const dummyHash = crypto
  .scryptSync('not-a-real-password', dummySalt, SCRYPT.keylen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    maxmem: 64 * 1024 * 1024,
  })
  .toString('hex');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .scryptSync(password, salt, SCRYPT.keylen, {
      N: SCRYPT.N,
      r: SCRYPT.r,
      p: SCRYPT.p,
      maxmem: 64 * 1024 * 1024,
    })
    .toString('hex');
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const expected = Buffer.from(parts[5], 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length, {
      N,
      r,
      p,
      maxmem: 64 * 1024 * 1024,
    });
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function burnPasswordCheck(password) {
  try {
    crypto.scryptSync(String(password || ''), dummySalt, SCRYPT.keylen, {
      N: SCRYPT.N,
      r: SCRYPT.r,
      p: SCRYPT.p,
      maxmem: 64 * 1024 * 1024,
    });
  } catch {
  }
  return dummyHash;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function cookieHeader(token, maxAgeSeconds) {
  const bits = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (process.env.COOKIE_SECURE === '1') bits.push('Secure');
  return bits.join('; ');
}

function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  createSession({
    tokenHash: hashToken(token),
    userId,
    expiresAt: expires.toISOString(),
  });
  res.setHeader('Set-Cookie', cookieHeader(token, SESSION_DAYS * 24 * 60 * 60));
  return token;
}

function endSession(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[COOKIE_NAME]) {
    deleteSession(hashToken(cookies[COOKIE_NAME]));
  }
  res.setHeader('Set-Cookie', cookieHeader('', 0));
}

function readSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token || token.length > 200) return null;
  const session = getSession(hashToken(token));
  if (!session) return null;
  return {
    sessionHash: hashToken(token),
    user: {
      id: session.id,
      username: session.username,
      lang: session.lang,
    },
  };
}

function requireAuth(req, res, next) {
  const session = readSession(req);
  if (!session) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  req.user = session.user;
  req.sessionHash = session.sessionHash;
  next();
}

function currentUser(req) {
  const session = readSession(req);
  if (!session) return null;
  return getUserById(session.user.id) || null;
}

// Small in-memory throttle for credential endpoints. Good enough for a single
// container; it intentionally does not survive restarts.
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 12;

function rateLimitKey(req, username) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  return `${ip}|${String(username || '').toLowerCase()}`;
}

function tooManyAttempts(req, username) {
  const key = rateLimitKey(req, username);
  const now = Date.now();
  const row = attempts.get(key);
  if (!row || now - row.start > WINDOW_MS) {
    attempts.set(key, { start: now, count: 1 });
    return false;
  }
  row.count += 1;
  if (attempts.size > 5000) attempts.clear();
  return row.count > MAX_ATTEMPTS;
}

function clearAttempts(req, username) {
  attempts.delete(rateLimitKey(req, username));
}

module.exports = {
  COOKIE_NAME,
  hashPassword,
  verifyPassword,
  burnPasswordCheck,
  hashToken,
  parseCookies,
  startSession,
  endSession,
  readSession,
  requireAuth,
  currentUser,
  tooManyAttempts,
  clearAttempts,
};
