'use strict';

const express = require('express');
const { db } = require('../db/database');
const { requireRole } = require('../middleware/auth');
const { ok, fail, sanitizeUser, parsePositiveInt, isValidEmail, isDuplicateConstraintError } = require('../utils/helpers');

const router = express.Router();

const ALLOWED_ROLES = new Set(['ADMIN', 'USER']);
const ALLOWED_STATUSES = new Set(['ACTIVE', 'INACTIVE', 'LOCKED']);

router.use(requireRole('ADMIN'));

router.get('/', (req, res, next) => {
  try {
    const page = Math.max(1, parsePositiveInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parsePositiveInt(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    const search = String(req.query.search || '').trim();
    const roleFilter = String(req.query.role || '').trim().toUpperCase();
    const statusFilter = String(req.query.status || '').trim().toUpperCase();

    const where = [];
    const params = [];

    if (search) {
      where.push('(username LIKE ? OR email LIKE ? OR full_name LIKE ?)');
      const p = `%${search}%`;
      params.push(p, p, p);
    }
    if (roleFilter && ALLOWED_ROLES.has(roleFilter)) {
      where.push('role = ?');
      params.push(roleFilter);
    }
    if (statusFilter && ALLOWED_STATUSES.has(statusFilter)) {
      where.push('status = ?');
      params.push(statusFilter);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM users ${whereSql}`).get(...params).cnt;
    const rows = db
      .prepare(`
        SELECT id, username, email, role, full_name, status, created_at, updated_at
        FROM users
        ${whereSql}
        ORDER BY created_at DESC, id DESC
        LIMIT ? OFFSET ?
      `)
      .all(...params, limit, offset);

    return ok(res, {
      items: rows.map(sanitizeUser),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid user ID.', 400);

    const user = db
      .prepare('SELECT id, username, email, role, full_name, status, created_at, updated_at FROM users WHERE id = ?')
      .get(id);
    if (!user) return fail(res, 'User not found.', 404);

    return ok(res, { user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid user ID.', 400);

    const existing = db
      .prepare('SELECT id, username, email, role, full_name, status, created_at, updated_at FROM users WHERE id = ?')
      .get(id);
    if (!existing) return fail(res, 'User not found.', 404);

    const fullName = req.body.full_name !== undefined ? String(req.body.full_name).trim().slice(0, 100) : (existing.full_name || '');
    const email = req.body.email !== undefined ? String(req.body.email).trim().toLowerCase() : existing.email;
    const role = req.body.role !== undefined ? String(req.body.role).trim().toUpperCase() : existing.role;
    const status = req.body.status !== undefined ? String(req.body.status).trim().toUpperCase() : existing.status;

    const errors = {};
    if (!isValidEmail(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!ALLOWED_ROLES.has(role)) {
      errors.role = 'Role must be ADMIN or USER.';
    }
    if (!ALLOWED_STATUSES.has(status)) {
      errors.status = 'Status must be ACTIVE, INACTIVE, or LOCKED.';
    }

    if (id === req.user.id) {
      if (status !== 'ACTIVE') {
        return fail(res, 'You cannot deactivate or lock your own admin account.', 400);
      }
      if (role !== 'ADMIN') {
        return fail(res, 'You cannot remove your own ADMIN role.', 400);
      }
    }

    if (Object.keys(errors).length > 0) {
      return fail(res, 'Validation failed.', 400, errors);
    }

    const emailConflict = db
      .prepare('SELECT id FROM users WHERE lower(email) = lower(?) AND id != ?')
      .get(email, id);
    if (emailConflict) {
      return fail(res, 'Email address is already in use by another account.', 409, { email: 'Email already in use.' });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET full_name = ?, email = ?, role = ?, status = ?, updated_at = ? WHERE id = ?').run(
      fullName || existing.username,
      email,
      role,
      status,
      now,
      id
    );

    const updated = db
      .prepare('SELECT id, username, email, role, full_name, status, created_at, updated_at FROM users WHERE id = ?')
      .get(id);

    return ok(res, { user: sanitizeUser(updated) }, 'User updated successfully.');
  } catch (err) {
    if (isDuplicateConstraintError(err)) {
      return fail(res, 'Email address is already in use.', 409);
    }
    next(err);
  }
});

router.delete('/:id', (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid user ID.', 400);

    if (id === req.user.id) {
      return fail(res, 'You cannot deactivate your own admin account.', 400);
    }

    const existing = db.prepare('SELECT id, status FROM users WHERE id = ?').get(id);
    if (!existing) return fail(res, 'User not found.', 404);

    const now = new Date().toISOString();
    db.prepare("UPDATE users SET status = 'INACTIVE', updated_at = ? WHERE id = ?").run(now, id);

    return ok(res, { id, status: 'INACTIVE' }, 'User account deactivated.');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
