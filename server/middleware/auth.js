'use strict';

const crypto = require('crypto');
const { db } = require('../db/database');
const { fail, sanitizeUser } = require('../utils/helpers');

function ensureCsrfToken(req) {
  if (!req.session) return null;
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

function attachCurrentUser(req, res, next) {
  req.user = null;
  if (req.session && req.session.userId) {
    const user = db
      .prepare('SELECT id, username, email, role, full_name, status, created_at, updated_at FROM users WHERE id = ?')
      .get(req.session.userId);
    if (user && user.status === 'ACTIVE') {
      req.user = sanitizeUser(user);
    } else {
      // Account deleted, locked, or deactivated — clear session.
      delete req.session.userId;
      delete req.session.role;
    }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return fail(res, 'Authentication required.', 401);
  }
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return fail(res, 'Authentication required.', 401);
    }
    if (!allowedRoles.includes(req.user.role)) {
      return fail(res, 'Forbidden: insufficient permissions.', 403);
    }
    next();
  };
}

function verifySameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    return originHost === req.headers.host;
  } catch {
    return false;
  }
}

function csrfProtection(req, res, next) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }

  if (!verifySameOrigin(req)) {
    return fail(res, 'Cross-origin request blocked.', 403);
  }

  // Enforce CSRF token whenever a session already holds a token or authenticated user.
  const expected = req.session && req.session.csrfToken;
  if (expected) {
    const provided = req.headers['x-csrf-token'];
    if (!provided || typeof provided !== 'string') {
      return fail(res, 'Missing CSRF token.', 403);
    }
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(provided, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return fail(res, 'Invalid CSRF token.', 403);
    }
  }

  next();
}

function requirePageAuth(req, res, next) {
  if (!req.user) {
    return res.redirect('/login');
  }
  next();
}

function requirePageAdmin(req, res, next) {
  if (!req.user) {
    return res.redirect('/login');
  }
  if (req.user.role !== 'ADMIN') {
    return res.redirect('/profile');
  }
  next();
}

module.exports = {
  ensureCsrfToken,
  attachCurrentUser,
  requireAuth,
  requireRole,
  csrfProtection,
  requirePageAuth,
  requirePageAdmin
};
