// Protected admin API for viewing and exporting Healow inquiries.
// Requires ADMIN_PASSWORD in Vercel Environment Variables (or .env.local).
//
// POST /api/admin  { action: 'login', password } -> sets HttpOnly signed session cookie
// POST /api/admin  { action: 'logout' }          -> clears session cookie
// GET  /api/admin                                -> JSON list of inquiries + storage info
// GET  /api/admin?format=json                    -> download healow-inquiries.json
// GET  /api/admin?format=csv                     -> download healow-inquiries.csv

const crypto = require('crypto');
const { listInquiries, toCsv } = require('../lib/store.js');

const COOKIE_NAME = 'healow_admin';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function sha256(str) {
  return crypto.createHash('sha256').update(String(str), 'utf8').digest();
}

function safeEqual(a, b) {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
}

function signToken(exp, secret) {
  const payload = String(exp);
  const sig = crypto.createHmac('sha256', secret).update('healow-admin:' + payload).digest('base64url');
  return payload + '.' + sig;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = signToken(exp, secret);
  return safeEqual(token, expected);
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function isHttps(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto) return proto.split(',')[0].trim() === 'https';
  const host = String(req.headers.host || '');
  return !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
}

function setSessionCookie(req, res, value, maxAgeSec) {
  const attrs = [
    COOKIE_NAME + '=' + encodeURIComponent(value),
    'Path=/api/admin',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=' + maxAgeSec,
  ];
  if (isHttps(req)) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function isAuthorized(req, adminPassword) {
  const auth = String(req.headers.authorization || '');
  if (auth.startsWith('Bearer ')) {
    if (safeEqual(auth.slice(7).trim(), adminPassword)) return true;
  }
  const cookies = parseCookies(req.headers.cookie);
  return verifyToken(cookies[COOKIE_NAME], adminPassword);
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  const adminPassword = String(process.env.ADMIN_PASSWORD || '');
  if (!adminPassword) {
    return res.status(503).json({
      error: 'Admin access is not configured yet. Set ADMIN_PASSWORD in Vercel Environment Variables (or .env.local).',
    });
  }

  if (req.method === 'POST') {
    if (!sameOrigin(req)) return res.status(403).json({ error: 'Not allowed.' });

    let body;
    try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { body = null; }
    const action = body && body.action;

    if (action === 'logout') {
      setSessionCookie(req, res, '', 0);
      return res.status(200).json({ ok: true });
    }

    if (action === 'login') {
      const pw = typeof body.password === 'string' ? body.password : '';
      if (!pw || !safeEqual(pw, adminPassword)) {
        return res.status(401).json({ error: 'Incorrect password.' });
      }
      const token = signToken(Date.now() + SESSION_TTL_MS, adminPassword);
      setSessionCookie(req, res, token, Math.floor(SESSION_TTL_MS / 1000));
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Invalid action.' });
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  if (!isAuthorized(req, adminPassword)) {
    return res.status(401).json({ error: 'Sign in required.' });
  }

  let data;
  try {
    data = await listInquiries();
  } catch (err) {
    console.error('Could not load inquiries:', err.message);
    return res.status(500).json({ error: 'Could not load inquiries.' });
  }

  const format = String((req.query && req.query.format) || '').toLowerCase();
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="healow-inquiries.csv"');
    return res.status(200).send(toCsv(data.records));
  }
  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="healow-inquiries.json"');
    return res.status(200).send(JSON.stringify(data.records, null, 2) + '\n');
  }

  return res.status(200).json({
    storage: data.storage,
    persistent: data.persistent,
    count: data.records.length,
    records: data.records,
  });
};
