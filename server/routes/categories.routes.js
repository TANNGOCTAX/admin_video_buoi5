'use strict';

const express = require('express');
const { db } = require('../db/database');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ok, fail, slugify, parsePositiveInt, isDuplicateConstraintError } = require('../utils/helpers');

const router = express.Router();

// Authenticated users can read category list (for video filter dropdowns).
router.get('/', requireAuth, (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const where = [];
    const params = [];

    if (search) {
      where.push('(c.name LIKE ? OR c.description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const items = db
      .prepare(`
        SELECT
          c.id, c.name, c.slug, c.description, c.created_at, c.updated_at,
          COUNT(v.id) AS video_count
        FROM video_categories c
        LEFT JOIN videos v ON v.category_id = c.id AND v.deleted_at IS NULL
        ${whereSql}
        GROUP BY c.id
        ORDER BY c.name ASC
      `)
      .all(...params);

    return ok(res, { items });
  } catch (err) {
    next(err);
  }
});

router.use(requireRole('ADMIN'));

router.post('/', (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();

    const errors = {};
    if (!name || name.length > 80) {
      errors.name = 'Category name is required and must be at most 80 characters.';
    }
    if (description.length > 500) {
      errors.description = 'Description must be at most 500 characters.';
    }
    if (Object.keys(errors).length > 0) {
      return fail(res, 'Validation failed.', 400, errors);
    }

    const slug = slugify(name);
    const existing = db
      .prepare('SELECT id FROM video_categories WHERE lower(name) = lower(?) OR slug = ?')
      .get(name, slug);
    if (existing) {
      return fail(res, 'A category with this name already exists.', 409, { name: 'Category already exists.' });
    }

    const now = new Date().toISOString();
    const info = db
      .prepare('INSERT INTO video_categories (name, slug, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(name, slug, description || null, now, now);

    const created = db
      .prepare('SELECT id, name, slug, description, created_at, updated_at, 0 AS video_count FROM video_categories WHERE id = ?')
      .get(info.lastInsertRowid);

    return ok(res, { category: created }, 'Category created successfully.', 201);
  } catch (err) {
    if (isDuplicateConstraintError(err)) {
      return fail(res, 'A category with this name already exists.', 409);
    }
    next(err);
  }
});

router.put('/:id', (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid category ID.', 400);

    const existing = db.prepare('SELECT * FROM video_categories WHERE id = ?').get(id);
    if (!existing) return fail(res, 'Category not found.', 404);

    const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
    const description = req.body.description !== undefined ? String(req.body.description).trim() : (existing.description || '');

    const errors = {};
    if (!name || name.length > 80) {
      errors.name = 'Category name is required and must be at most 80 characters.';
    }
    if (description.length > 500) {
      errors.description = 'Description must be at most 500 characters.';
    }
    if (Object.keys(errors).length > 0) {
      return fail(res, 'Validation failed.', 400, errors);
    }

    const slug = slugify(name);
    const conflict = db
      .prepare('SELECT id FROM video_categories WHERE (lower(name) = lower(?) OR slug = ?) AND id != ?')
      .get(name, slug, id);
    if (conflict) {
      return fail(res, 'Another category with this name already exists.', 409, { name: 'Category already exists.' });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE video_categories SET name = ?, slug = ?, description = ?, updated_at = ? WHERE id = ?').run(
      name,
      slug,
      description || null,
      now,
      id
    );

    const updated = db
      .prepare(`
        SELECT c.id, c.name, c.slug, c.description, c.created_at, c.updated_at,
               (SELECT COUNT(*) FROM videos v WHERE v.category_id = c.id AND v.deleted_at IS NULL) AS video_count
        FROM video_categories c
        WHERE c.id = ?
      `)
      .get(id);

    return ok(res, { category: updated }, 'Category updated successfully.');
  } catch (err) {
    if (isDuplicateConstraintError(err)) {
      return fail(res, 'Another category with this name already exists.', 409);
    }
    next(err);
  }
});

router.delete('/:id', (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid category ID.', 400);

    const existing = db.prepare('SELECT id, name FROM video_categories WHERE id = ?').get(id);
    if (!existing) return fail(res, 'Category not found.', 404);

    const usedCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM videos WHERE category_id = ? AND deleted_at IS NULL')
      .get(id).cnt;

    const detach = req.query.detach === 'true';
    if (usedCount > 0 && !detach) {
      return fail(
        res,
        `Cannot delete "${existing.name}" because ${usedCount} video(s) use it. Reassign those videos or detach them first.`,
        409,
        { videoCount: usedCount }
      );
    }

    const tx = db.transaction(() => {
      if (usedCount > 0 && detach) {
        db.prepare('UPDATE videos SET category_id = NULL, updated_at = ? WHERE category_id = ?').run(
          new Date().toISOString(),
          id
        );
      }
      db.prepare('DELETE FROM video_categories WHERE id = ?').run(id);
    });
    tx();

    return ok(res, { id }, 'Category deleted successfully.');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
