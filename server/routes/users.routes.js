'use strict';

const express = require('express');
const { query, queryOne } = require('../db/database');
const { requireRole } = require('../middleware/auth');
const { ok, fail, sanitizeUser, parsePositiveInt, isValidEmail, isDuplicateConstraintError } = require('../utils/helpers');

const router = express.Router();

const ALLOWED_ROLES = new Set(['ADMIN', 'USER']);
const ALLOWED_STATUSES = new Set(['ACTIVE', 'INACTIVE', 'LOCKED']);

router.use(requireRole('ADMIN'));

router.get('/', async (req, res, next) => {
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
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      where.push(`(username ILIKE ${p} OR email ILIKE ${p} OR full_name ILIKE ${p})`);
    }
    if (roleFilter && ALLOWED_ROLES.has(roleFilter)) {
      params.push(roleFilter);
      where.push(`role = $${params.length}`);
    }
    if (statusFilter && ALLOWED_STATUSES.has(statusFilter)) {
      params.push(statusFilter);
      where.push(`status = $${params.length}`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const countRow = await queryOne(`SELECT COUNT(*)::int AS cnt FROM users ${whereSql}`, params);
    const total = countRow ? countRow.cnt : 0;

    const listParams = [...params, limit, offset];
    const result = await query(
      `SELECT id, username, email, role, full_name, status, created_at, updated_at
       FROM users
       ${whereSql}
       ORDER BY created_at DESC, id DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return ok(res, {
      items: result.rows.map(sanitizeUser),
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

router.get('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid user ID.', 400);

    const user = await queryOne(
      'SELECT id, username, email, role, full_name, status, created_at, updated_at FROM users WHERE id = $1',
      [id]
    );
    if (!user) return fail(res, 'User not found.', 404);

    return ok(res, { user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid user ID.', 400);

    const existing = await queryOne(
      'SELECT id, username, email, role, full_name, status, created_at, updated_at FROM users WHERE id = $1',
      [id]
    );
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

    const emailConflict = await queryOne(
      'SELECT id FROM users WHERE lower(email) = lower($1) AND id != $2',
      [email, id]
    );
    if (emailConflict) {
      return fail(res, 'Email address is already in use by another account.', 409, { email: 'Email already in use.' });
    }

    const now = new Date().toISOString();
    const updated = await queryOne(
      `UPDATE users SET full_name = $1, email = $2, role = $3, status = $4, updated_at = $5
       WHERE id = $6
       RETURNING id, username, email, role, full_name, status, created_at, updated_at`,
      [fullName || existing.username, email, role, status, now, id]
    );

    return ok(res, { user: sanitizeUser(updated) }, 'User updated successfully.');
  } catch (err) {
    if (isDuplicateConstraintError(err)) {
      return fail(res, 'Email address is already in use.', 409);
    }
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid user ID.', 400);

    if (id === req.user.id) {
      return fail(res, 'You cannot deactivate your own admin account.', 400);
    }

    const existing = await queryOne('SELECT id, status FROM users WHERE id = $1', [id]);
    if (!existing) return fail(res, 'User not found.', 404);

    const now = new Date().toISOString();
    await query("UPDATE users SET status = 'INACTIVE', updated_at = $1 WHERE id = $2", [now, id]);

    return ok(res, { id, status: 'INACTIVE' }, 'User account deactivated.');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
