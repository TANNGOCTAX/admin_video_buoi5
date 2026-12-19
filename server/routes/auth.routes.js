'use strict';

const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { query, queryOne, withTransaction } = require('../db/database');
const { ensureCsrfToken, requireAuth } = require('../middleware/auth');
const { ok, fail, sanitizeUser, isValidEmail, isValidUsername, isDuplicateConstraintError } = require('../utils/helpers');

const router = express.Router();
const BCRYPT_ROUNDS = 12;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' }
});

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many password reset requests. Please try again later.' }
});

router.get('/csrf', (req, res) => {
  const csrfToken = ensureCsrfToken(req);
  return ok(res, { csrfToken });
});

router.get('/me', (req, res) => {
  const csrfToken = ensureCsrfToken(req);
  if (!req.user) {
    return fail(res, 'Not authenticated.', 401);
  }
  return ok(res, { user: req.user, csrfToken });
});

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirmPassword || '');
    const fullName = String(req.body.full_name || '').trim().slice(0, 100);

    const errors = {};
    if (!isValidUsername(username)) {
      errors.username = 'Username must be 3–30 characters using letters, numbers, or underscores.';
    }
    if (!isValidEmail(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    }
    if (password.length > 128) {
      errors.password = 'Password must not exceed 128 characters.';
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      return fail(res, 'Validation failed.', 400, errors);
    }

    const existing = await queryOne(
      'SELECT id, username, email FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($2)',
      [username, email]
    );
    if (existing) {
      const conflictErrors = {};
      if (existing.username.toLowerCase() === username.toLowerCase()) {
        conflictErrors.username = 'Username is already taken.';
      }
      if (existing.email.toLowerCase() === email.toLowerCase()) {
        conflictErrors.email = 'Email is already registered.';
      }
      return fail(res, 'Username or email already exists.', 409, conflictErrors);
    }

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const now = new Date().toISOString();

    const created = await queryOne(
      `INSERT INTO users (username, email, password_hash, role, full_name, status, created_at, updated_at)
       VALUES ($1, $2, $3, 'USER', $4, 'ACTIVE', $5, $6)
       RETURNING id, username, email, role, full_name, status, created_at, updated_at`,
      [username, email, password_hash, fullName || username, now, now]
    );

    return ok(res, { user: sanitizeUser(created) }, 'Account created successfully.', 201);
  } catch (err) {
    if (isDuplicateConstraintError(err)) {
      return fail(res, 'Username or email already exists.', 409);
    }
    next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || '').trim();
    const password = String(req.body.password || '');
    const rememberMe = Boolean(req.body.rememberMe);

    if (!identifier || !password) {
      return fail(res, 'Please enter both username/email and password.', 400);
    }

    const user = await queryOne(
      'SELECT * FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($2)',
      [identifier, identifier]
    );

    const genericError = 'Invalid username/email or password.';
    if (!user) {
      await bcrypt.compare(password, '$2b$12$invalidhashplaceholderinvalidhashplaceholder000000000000');
      return fail(res, genericError, 401);
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return fail(res, genericError, 401);
    }

    if (user.status !== 'ACTIVE') {
      return fail(res, 'This account is inactive or locked. Please contact an administrator.', 403);
    }

    req.session.regenerate((regenErr) => {
      if (regenErr) return next(regenErr);

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.csrfToken = crypto.randomBytes(32).toString('hex');
      req.session.cookie.maxAge = rememberMe ? 14 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;

      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return ok(
          res,
          { user: sanitizeUser(user), csrfToken: req.session.csrfToken },
          'Logged in successfully.'
        );
      });
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res, next) => {
  if (!req.session) {
    return ok(res, {}, 'Logged out.');
  }
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('va.sid');
    return ok(res, {}, 'Logged out successfully.');
  });
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const fullName = String(req.body.full_name || '').trim().slice(0, 100);
    const currentPassword = req.body.currentPassword ? String(req.body.currentPassword) : '';
    const newPassword = req.body.newPassword ? String(req.body.newPassword) : '';
    const confirmPassword = req.body.confirmPassword ? String(req.body.confirmPassword) : '';

    const errors = {};
    if (fullName.length === 0) {
      errors.full_name = 'Full name cannot be empty.';
    }

    let updatedHash = null;
    if (newPassword || currentPassword || confirmPassword) {
      const dbUser = await queryOne('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
      if (!currentPassword) {
        errors.currentPassword = 'Current password is required to set a new password.';
      } else {
        const valid = await bcrypt.compare(currentPassword, dbUser.password_hash);
        if (!valid) {
          errors.currentPassword = 'Current password is incorrect.';
        }
      }
      if (newPassword.length < 8) {
        errors.newPassword = 'New password must be at least 8 characters long.';
      }
      if (newPassword !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }
      if (!errors.currentPassword && !errors.newPassword && !errors.confirmPassword) {
        updatedHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      }
    }

    if (Object.keys(errors).length > 0) {
      return fail(res, 'Validation failed.', 400, errors);
    }

    const now = new Date().toISOString();
    const updated = updatedHash
      ? await queryOne(
          `UPDATE users SET full_name = $1, password_hash = $2, updated_at = $3
           WHERE id = $4
           RETURNING id, username, email, role, full_name, status, created_at, updated_at`,
          [fullName, updatedHash, now, req.user.id]
        )
      : await queryOne(
          `UPDATE users SET full_name = $1, updated_at = $2
           WHERE id = $3
           RETURNING id, username, email, role, full_name, status, created_at, updated_at`,
          [fullName, now, req.user.id]
        );

    return ok(res, { user: sanitizeUser(updated) }, 'Profile updated successfully.');
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', resetLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return fail(res, 'Please enter a valid email address.', 400, { email: 'Invalid email format.' });
    }

    const user = await queryOne('SELECT id, email, status FROM users WHERE lower(email) = lower($1)', [email]);
    const genericMsg = 'If an account with that email exists, a password reset link has been generated.';

    if (user && user.status === 'ACTIVE') {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

      await query('UPDATE password_reset_tokens SET used_at = $1 WHERE user_id = $2 AND used_at IS NULL', [
        now,
        user.id
      ]);

      await query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, created_at)
         VALUES ($1, $2, $3, $4)`,
        [user.id, tokenHash, expiresAt, now]
      );

      const baseUrl = process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
      const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

      if (process.env.NODE_ENV !== 'production') {
        console.log(`\n[DEV PASSWORD RESET] Reset URL for ${user.email}:\n  ${resetUrl}\n`);
      }
    }

    return ok(res, {}, genericMsg);
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', resetLimiter, async (req, res, next) => {
  try {
    const token = String(req.body.token || '').trim();
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirmPassword || '');

    const errors = {};
    if (!token || token.length < 32) {
      return fail(res, 'Invalid or missing reset token.', 400);
    }
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(errors).length > 0) {
      return fail(res, 'Validation failed.', 400, errors);
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const record = await queryOne(
      'SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = $1',
      [tokenHash]
    );

    if (!record || record.used_at) {
      return fail(res, 'This reset link is invalid or has already been used.', 400);
    }
    if (new Date(record.expires_at).getTime() < Date.now()) {
      return fail(res, 'This reset link has expired. Please request a new one.', 400);
    }

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const now = new Date().toISOString();

    await withTransaction(async (client) => {
      await client.query('UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3', [
        password_hash,
        now,
        record.user_id
      ]);
      await client.query('UPDATE password_reset_tokens SET used_at = $1 WHERE user_id = $2 AND used_at IS NULL', [
        now,
        record.user_id
      ]);
    });

    if (req.session) {
      delete req.session.userId;
      delete req.session.role;
    }

    return ok(res, {}, 'Password has been reset successfully. You can now log in.');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
