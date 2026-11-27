'use strict';

require('dotenv').config();

const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { createHash, randomBytes } = require('node:crypto');
const path = require('node:path');
const catalogueData = require('./public/catalog-data');

const app = express();
const publicDir = path.join(__dirname, 'public');
const port = Number(process.env.PORT || 3000);
const sessionHours = 12;
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'indflixs_ott',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
});

const themes = new Set(['amber', 'rose', 'violet', 'teal', 'crimson', 'blue', 'jade', 'indigo']);
const kinds = new Set(['movie', 'series', 'live']);
const loginAttempts = new Map();
const loginWindowMs = 15 * 60 * 1000;
const maxLoginFailures = 10;

app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob: https:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

app.use(express.json({ limit: '64kb', strict: true }));
app.use(express.static(publicDir, { dotfiles: 'deny', index: false, maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));

function parseCookies(header) {
  const result = {};
  for (const item of String(header || '').split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0) continue;
    const key = item.slice(0, separator).trim();
    const value = item.slice(separator + 1).trim();
    if (key) result[key] = value;
  }
  return result;
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function sessionCookie(token, expiresAt) {
  const parts = [
    'indflixs_session=' + token,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Expires=' + expiresAt.toUTCString(),
    'Max-Age=' + Math.floor((expiresAt.getTime() - Date.now()) / 1000)
  ];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}

function clearSessionCookie() {
  const parts = ['indflixs_session=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Expires=Thu, 01 Jan 1970 00:00:00 GMT', 'Max-Age=0'];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}

function utcSqlDate(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

async function createSession(userId, res) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + sessionHours * 60 * 60 * 1000);
  await pool.execute('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [userId, hashToken(token), utcSqlDate(expiresAt)]);
  res.setHeader('Set-Cookie', sessionCookie(token, expiresAt));
}

async function currentUser(req) {
  const token = parseCookies(req.headers.cookie).indflixs_session;
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const [rows] = await pool.execute(
    'SELECT u.id, u.full_name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() LIMIT 1',
    [hashToken(token)]
  );
  return rows[0] || null;
}

async function optionalUser(req, res, next) {
  try {
    req.user = await currentUser(req);
    next();
  } catch (error) {
    next(error);
  }
}

async function requireUser(req, res, next) {
  try {
    req.user = await currentUser(req);
    if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
    next();
  } catch (error) {
    next(error);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator access is required.' });
  next();
}

function sameOrigin(req, res, next) {
  const fetchSite = req.get('sec-fetch-site');
  const origin = req.get('origin');
  if (fetchSite === 'cross-site') return res.status(403).json({ error: 'Cross-site requests are not accepted.' });
  if (origin) {
    try {
      if (new URL(origin).host !== req.get('host')) return res.status(403).json({ error: 'Request origin could not be verified.' });
    } catch {
      return res.status(403).json({ error: 'Request origin could not be verified.' });
    }
  }
  next();
}

function loginThrottle(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let state = loginAttempts.get(key);
  if (!state || now - state.firstFailure > loginWindowMs) {
    state = { failures: 0, firstFailure: now };
    loginAttempts.set(key, state);
  }
  if (state.failures >= maxLoginFailures) return res.status(429).json({ error: 'Too many sign-in attempts. Please wait a little and try again.' });
  req.recordLoginFailure = () => {
    state.failures += 1;
    if (loginAttempts.size > 5000) {
      for (const [attemptKey, attempt] of loginAttempts) if (now - attempt.firstFailure > loginWindowMs) loginAttempts.delete(attemptKey);
    }
  };
  req.clearLoginFailures = () => loginAttempts.delete(key);
  next();
}

function mapTitle(row) {
  return catalogueData.normaliseTitle({
    id: row.id,
    slug: row.slug,
    title: row.title,
    kind: row.kind,
    category: row.category,
    description: row.description,
    year: Number(row.release_year),
    rating: row.age_rating,
    runtime: Number(row.runtime_minutes),
    theme: themes.has(row.poster_theme) ? row.poster_theme : 'amber',
    badge: row.badge,
    tags: String(row.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean),
    playbackUrl: row.playback_url || null,
    published: Boolean(row.is_published)
  });
}

function slugify(text) {
  return String(text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 170);
}

function boundedText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function validateTitle(body) {
  const title = boundedText(body.title, 180);
  const description = boundedText(body.description, 4000);
  const kind = boundedText(body.kind, 20);
  const category = boundedText(body.category || 'Featured', 60);
  const year = Number(body.year);
  const runtime = Number(body.runtime || 0);
  const rating = boundedText(body.rating || 'U/A 13+', 24);
  const theme = boundedText(body.theme || 'amber', 24);
  const badge = body.releaseStatus === 'upcoming' ? 'COMING SOON' : (boundedText(body.badge || '', 40) || null);
  const audioLanguages = Array.isArray(body.languages) ? body.languages : [];
  if (audioLanguages.some((language) => !catalogueData.languageIds.includes(language))) return { error: 'Choose one of the supported content languages.' };
  const tagValues = (Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(',')).map((tag) => boundedText(tag, 32)).filter(Boolean);
  const tags = Array.from(new Set([...tagValues, ...audioLanguages])).join(', ');
  if (tags.length > 255) return { error: 'Please shorten the genre tags.' };
  const playbackUrl = boundedText(body.playbackUrl || '', 2048) || null;
  if (title.length < 2 || description.length < 12) return { error: 'Add a title and a short description.' };
  if (!kinds.has(kind)) return { error: 'Choose Movie, Web Series, or Live Show.' };
  if (!Number.isInteger(year) || year < 1888 || year > 2100) return { error: 'Enter a valid release year.' };
  if (!Number.isInteger(runtime) || runtime < 0 || runtime > 600) return { error: 'Runtime must be between 0 and 600 minutes.' };
  if (!themes.has(theme)) return { error: 'Choose a valid poster theme.' };
  if (playbackUrl) {
    try {
      if (new URL(playbackUrl).protocol !== 'https:') return { error: 'Playback URLs must use HTTPS.' };
    } catch {
      return { error: 'Enter a valid HTTPS playback URL.' };
    }
  }
  return {
    value: {
      title,
      slug: slugify(boundedText(body.slug, 180) || (title === 'INDFLIXS Upcoming' ? title + '-' + randomBytes(3).toString('hex') : title)) || 'untitled-' + Date.now(),
      kind,
      category: category || 'Featured',
      description,
      year,
      rating: rating || 'U/A 13+',
      runtime,
      theme,
      badge,
      tags,
      playbackUrl,
      published: body.published !== false
    }
  };
}

function safeError(error) {
  if (error && ['ECONNREFUSED', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'ER_NO_SUCH_TABLE', 'ETIMEDOUT'].includes(error.code)) {
    return { status: 503, message: 'MySQL is not ready. Configure the database and run database/schema.sql.' };
  }
  if (error && error.code === 'ER_DUP_ENTRY') return { status: 409, message: 'That email address or title slug is already in use.' };
  return { status: 500, message: 'Something went wrong. Please try again.' };
}

// Liveness must remain independent of an optional database connection.
app.get('/api/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, service: 'INDFLIXS', databaseConfigured: Boolean(process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER) });
});

app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'connected' });
  } catch (error) {
    next(error);
  }
});

app.get('/api/languages', (req, res) => {
  res.json({ items: catalogueData.languages });
});

app.get('/api/catalog', async (req, res, next) => {
  try {
    const language = boundedText(req.query.language, 32);
    if (language && language !== 'all' && !catalogueData.languageIds.includes(language)) return res.status(400).json({ error: 'Choose a supported content language.' });
    const where = ['is_published = TRUE'];
    const values = [];
    const kind = boundedText(req.query.kind, 20);
    const search = boundedText(req.query.q, 120);
    if (kinds.has(kind)) { where.push('kind = ?'); values.push(kind); }
    if (search) {
      where.push('(title LIKE ? OR description LIKE ? OR tags LIKE ?)');
      const needle = '%' + search + '%';
      values.push(needle, needle, needle);
    }
    const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit, 10) || 60));
    const [rows] = await pool.execute('SELECT * FROM titles WHERE ' + where.join(' AND ') + ' ORDER BY created_at DESC, id DESC LIMIT ?', [...values, limit]);
    const items = rows.map(mapTitle);
    res.json({ items: language && language !== 'all' ? items.filter((item) => item.languages.includes(language)) : items });
  } catch (error) { next(error); }
});

app.get('/api/catalog/:id', async (req, res, next) => {
  try {
    const id = /^\d+$/.test(req.params.id) ? Number(req.params.id) : null;
    const [rows] = await pool.execute('SELECT * FROM titles WHERE is_published = TRUE AND ((? IS NOT NULL AND id = ?) OR slug = ?) LIMIT 1', [id, id, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Title not found.' });
    res.json({ item: mapTitle(rows[0]) });
  } catch (error) { next(error); }
});

app.get('/api/plans', async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT id, name, price_inr, billing_period, description, features FROM plans WHERE is_active = TRUE ORDER BY sort_order');
    res.json({ items: rows.map((plan) => ({ id: plan.id, name: plan.name, price: Number(plan.price_inr), period: plan.billing_period, description: plan.description, features: String(plan.features).split('|') })) });
  } catch (error) { next(error); }
});

app.post('/api/auth/register', sameOrigin, async (req, res, next) => {
  try {
    const name = boundedText(req.body.name, 100);
    const email = boundedText(req.body.email, 254).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) {
      return res.status(400).json({ error: 'Enter your name, a valid email, and a password with at least 12 characters.' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const connection = await pool.getConnection();
    let userId;
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute('INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)', [name, email, passwordHash]);
      userId = result.insertId;
      await connection.execute('INSERT INTO profiles (user_id, name, avatar_theme, is_kids) VALUES (?, ?, ?, FALSE)', [userId, name.split(/\s+/)[0], 'gold']);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    await createSession(userId, res);
    res.status(201).json({ user: { id: userId, name, email, role: 'member' } });
  } catch (error) { next(error); }
});

app.post('/api/auth/login', sameOrigin, loginThrottle, async (req, res, next) => {
  try {
    const email = boundedText(req.body.email, 254).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const [rows] = await pool.execute('SELECT id, full_name, email, password_hash, role FROM users WHERE email = ? LIMIT 1', [email]);
    const user = rows[0];
    const candidateHash = user ? user.password_hash : await bcrypt.hash(randomBytes(24).toString('hex'), 12);
    const passwordMatches = await bcrypt.compare(password, candidateHash);
    if (!user || !passwordMatches) {
      req.recordLoginFailure();
      return res.status(401).json({ error: 'That email and password combination was not recognized.' });
    }
    req.clearLoginFailures();
    await createSession(user.id, res);
    res.json({ user: { id: user.id, name: user.full_name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
});

app.post('/api/auth/logout', sameOrigin, optionalUser, async (req, res, next) => {
  try {
    const token = parseCookies(req.headers.cookie).indflixs_session;
    if (token && /^[A-Za-z0-9_-]{40,60}$/.test(token)) await pool.execute('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
    res.setHeader('Set-Cookie', clearSessionCookie());
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get('/api/auth/me', optionalUser, (req, res) => {
  res.json({ user: req.user ? { id: req.user.id, name: req.user.full_name, email: req.user.email, role: req.user.role } : null });
});

app.get('/api/profiles', requireUser, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT id, name, avatar_theme AS theme, is_kids AS isKids FROM profiles WHERE user_id = ? ORDER BY id', [req.user.id]);
    res.json({ items: rows });
  } catch (error) { next(error); }
});

app.post('/api/profiles', sameOrigin, requireUser, async (req, res, next) => {
  try {
    const name = boundedText(req.body.name, 40);
    if (name.length < 1) return res.status(400).json({ error: 'Enter a profile name.' });
    const [countRows] = await pool.execute('SELECT COUNT(*) AS total FROM profiles WHERE user_id = ?', [req.user.id]);
    if (Number(countRows[0].total) >= 5) return res.status(400).json({ error: 'Each account can have up to five profiles.' });
    const theme = themes.has(req.body.theme) ? req.body.theme : 'gold';
    const isKids = Boolean(req.body.isKids);
    const [result] = await pool.execute('INSERT INTO profiles (user_id, name, avatar_theme, is_kids) VALUES (?, ?, ?, ?)', [req.user.id, name, theme, isKids]);
    res.status(201).json({ item: { id: result.insertId, name, theme, isKids } });
  } catch (error) { next(error); }
});

async function ownsProfile(userId, profileId) {
  const [rows] = await pool.execute('SELECT id FROM profiles WHERE id = ? AND user_id = ? LIMIT 1', [profileId, userId]);
  return Boolean(rows[0]);
}

app.get('/api/watchlist', requireUser, async (req, res, next) => {
  try {
    const profileId = Number(req.query.profileId);
    if (!Number.isSafeInteger(profileId) || !(await ownsProfile(req.user.id, profileId))) return res.status(404).json({ error: 'Profile not found.' });
    const [rows] = await pool.execute('SELECT t.* FROM watchlist w JOIN titles t ON t.id = w.title_id WHERE w.profile_id = ? AND t.is_published = TRUE ORDER BY w.added_at DESC', [profileId]);
    res.json({ items: rows.map(mapTitle) });
  } catch (error) { next(error); }
});

app.post('/api/watchlist', sameOrigin, requireUser, async (req, res, next) => {
  try {
    const profileId = Number(req.body.profileId);
    const titleId = Number(req.body.titleId);
    if (!Number.isSafeInteger(profileId) || !Number.isSafeInteger(titleId) || !(await ownsProfile(req.user.id, profileId))) return res.status(400).json({ error: 'Choose a valid profile and title.' });
    await pool.execute('INSERT IGNORE INTO watchlist (profile_id, title_id) SELECT ?, id FROM titles WHERE id = ? AND is_published = TRUE', [profileId, titleId]);
    res.status(204).end();
  } catch (error) { next(error); }
});

app.delete('/api/watchlist/:titleId', sameOrigin, requireUser, async (req, res, next) => {
  try {
    const profileId = Number(req.query.profileId);
    const titleId = Number(req.params.titleId);
    if (!Number.isSafeInteger(profileId) || !Number.isSafeInteger(titleId) || !(await ownsProfile(req.user.id, profileId))) return res.status(400).json({ error: 'Choose a valid profile and title.' });
    await pool.execute('DELETE FROM watchlist WHERE profile_id = ? AND title_id = ?', [profileId, titleId]);
    res.status(204).end();
  } catch (error) { next(error); }
});

app.post('/api/subscriptions/checkout', sameOrigin, requireUser, (req, res) => {
  res.status(501).json({ error: 'Checkout is not connected. No payment has been taken.', integrationRequired: ['payment provider', 'verified webhooks', 'subscription activation'] });
});

app.get('/api/admin/titles', requireUser, requireAdmin, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM titles ORDER BY updated_at DESC, id DESC LIMIT 200');
    res.json({ items: rows.map(mapTitle) });
  } catch (error) { next(error); }
});

app.post('/api/admin/titles', sameOrigin, requireUser, requireAdmin, async (req, res, next) => {
  try {
    const validation = validateTitle(req.body);
    if (validation.error) return res.status(400).json({ error: validation.error });
    const item = validation.value;
    const [result] = await pool.execute(
      'INSERT INTO titles (slug, title, kind, category, description, release_year, age_rating, runtime_minutes, poster_theme, badge, tags, playback_url, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [item.slug, item.title, item.kind, item.category, item.description, item.year, item.rating, item.runtime, item.theme, item.badge, item.tags, item.playbackUrl, item.published]
    );
    res.status(201).json({ id: result.insertId, message: 'Title created.' });
  } catch (error) { next(error); }
});

app.put('/api/admin/titles/:id', sameOrigin, requireUser, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const validation = validateTitle(req.body);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid title ID.' });
    if (validation.error) return res.status(400).json({ error: validation.error });
    const item = validation.value;
    const [result] = await pool.execute(
      'UPDATE titles SET slug = ?, title = ?, kind = ?, category = ?, description = ?, release_year = ?, age_rating = ?, runtime_minutes = ?, poster_theme = ?, badge = ?, tags = ?, playback_url = ?, is_published = ? WHERE id = ?',
      [item.slug, item.title, item.kind, item.category, item.description, item.year, item.rating, item.runtime, item.theme, item.badge, item.tags, item.playbackUrl, item.published, id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Title not found.' });
    res.json({ message: 'Title updated.' });
  } catch (error) { next(error); }
});

app.delete('/api/admin/titles/:id', sameOrigin, requireUser, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid title ID.' });
    const [result] = await pool.execute('DELETE FROM titles WHERE id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Title not found.' });
    res.status(204).end();
  } catch (error) { next(error); }
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API route not found.' });
  if (req.method === 'GET') return res.sendFile(path.join(publicDir, 'index.html'));
  res.status(404).send('Not found');
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const safe = safeError(error);
  console.error('Request failed:', req.method, req.path, error && error.code ? error.code : 'unexpected error');
  res.status(safe.status).json({ error: safe.message });
});

if (require.main === module && !process.env.VERCEL) {
  const server = app.listen(port, '127.0.0.1', () => console.log('INDFLIXS is available at http://localhost:' + port));
  const shutdown = () => server.close(async () => { await pool.end(); process.exit(0); });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = app;
