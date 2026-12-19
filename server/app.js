'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const helmet = require('helmet');

const { db } = require('./db/database');
const { runSeed } = require('./db/seed');
const {
  attachCurrentUser,
  csrfProtection,
  requirePageAuth,
  requirePageAdmin
} = require('./middleware/auth');
const { UPLOAD_DIR } = require('./middleware/upload');
const { ok, fail } = require('./utils/helpers');

const authRoutes = require('./routes/auth.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const videosRoutes = require('./routes/videos.routes');
const categoriesRoutes = require('./routes/categories.routes');
const usersRoutes = require('./routes/users.routes');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Ensure required runtime directories exist
const sessionDbPath = path.resolve(process.env.SESSION_DB_PATH || './data/sessions.sqlite');
fs.mkdirSync(path.dirname(sessionDbPath), { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

if (isProd && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.includes('replace-with'))) {
  throw new Error('SESSION_SECRET must be configured with a strong random value in production.');
}
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn('[WARN] SESSION_SECRET not set in .env; using an ephemeral secret for this session.');
}

app.set('trust proxy', isProd ? 1 : 0);

// Security headers (strict CSP compatible with local Chart.js and media uploads)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:', 'http:'],
        mediaSrc: ["'self'", 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"]
      }
    },
    crossOriginResourcePolicy: { policy: 'same-origin' }
  })
);

// Body parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Session store in SQLite
app.use(
  session({
    name: 'va.sid',
    store: new SQLiteStore({
      db: path.basename(sessionDbPath),
      dir: path.dirname(sessionDbPath),
      concurrentDB: true
    }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd && process.env.COOKIE_SECURE === 'true',
      maxAge: 24 * 60 * 60 * 1000
    }
  })
);

app.use(attachCurrentUser);

// Health check
app.get('/api/health', (req, res) => {
  const row = db.prepare('SELECT 1 AS ok').get();
  return ok(res, { status: 'healthy', database: row && row.ok === 1 ? 'connected' : 'error' });
});

// Protect mutating API requests against CSRF
app.use('/api', csrfProtection);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/videos', videosRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/users', usersRoutes);

// 404 for unknown API endpoints
app.use('/api', (req, res) => fail(res, 'API endpoint not found.', 404));

// Serve uploaded media safely with nosniff and no directory listing
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    next();
  },
  express.static(UPLOAD_DIR, { dotfiles: 'deny', index: false })
);

const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const sendPage = (filename) => (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, filename));
};

// Clean page routes (with server-side auth guards)
app.get('/', (req, res) => {
  if (!req.user) return res.redirect('/login');
  return res.redirect(req.user.role === 'ADMIN' ? '/dashboard' : '/videos');
});

app.get('/login', (req, res) => {
  if (req.user) return res.redirect(req.user.role === 'ADMIN' ? '/dashboard' : '/videos');
  return sendPage('login.html')(req, res);
});
app.get('/register', (req, res) => {
  if (req.user) return res.redirect(req.user.role === 'ADMIN' ? '/dashboard' : '/videos');
  return sendPage('register.html')(req, res);
});
app.get('/forgot-password', sendPage('forgot-password.html'));
app.get('/reset-password', sendPage('reset-password.html'));

app.get('/dashboard', requirePageAdmin, sendPage('dashboard.html'));
app.get('/videos', requirePageAuth, sendPage('videos.html'));
app.get('/videos/create', requirePageAdmin, sendPage('video-form.html'));
app.get('/videos/:id/edit', requirePageAdmin, sendPage('video-form.html'));
app.get('/users', requirePageAdmin, sendPage('users.html'));
app.get('/permissions', requirePageAdmin, sendPage('permissions.html'));
app.get('/categories', requirePageAdmin, sendPage('categories.html'));
app.get('/profile', requirePageAuth, sendPage('profile.html'));

// Serve Chart.js bundle locally from node_modules (offline friendly & strict CSP)
app.get('/vendor/chart.umd.min.js', (req, res) => {
  const chartPath = path.resolve(__dirname, '..', 'node_modules', 'chart.js', 'dist', 'chart.umd.min.js');
  if (fs.existsSync(chartPath)) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.sendFile(chartPath);
  }
  return res.status(404).send('// Chart.js bundle not found');
});

// Serve static assets (CSS, JS, placeholder SVGs)
// Prevent direct bypass of server-side page guards via *.html URLs
app.use((req, res, next) => {
  const blocked = new Set([
    '/dashboard.html',
    '/videos.html',
    '/video-form.html',
    '/users.html',
    '/permissions.html',
    '/categories.html',
    '/profile.html'
  ]);
  if (blocked.has(req.path.toLowerCase())) {
    const clean = req.path.replace(/\.html$/i, '');
    return res.redirect(clean === '/video-form' ? '/videos' : clean);
  }
  next();
});

app.use(express.static(PUBLIC_DIR, { dotfiles: 'deny' }));

// Global 404 for unknown HTML routes
app.use((req, res) => {
  if (!req.user) return res.redirect('/login');
  return res.redirect(req.user.role === 'ADMIN' ? '/dashboard' : '/videos');
});

// Centralized error handler (never leaks stack traces to clients)
app.use((err, req, res, _next) => {
  if (!isProd) {
    console.error('[ERROR]', err.message);
  }
  if (req.path.startsWith('/api')) {
    const status = err.statusCode || err.status || 500;
    const message = status >= 500 ? 'Internal server error.' : (err.message || 'Request failed.');
    return fail(res, message, status);
  }
  return res.status(500).send('Internal server error.');
});

async function start() {
  await runSeed();
  app.listen(PORT, () => {
    console.log(`Video Admin running at http://localhost:${PORT}`);
    console.log('Demo accounts (local only): admin1 / 123456 (ADMIN), user1 / 123456 (USER)');
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
