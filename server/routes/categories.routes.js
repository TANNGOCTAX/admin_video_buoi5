'use strict';

const express = require('express');
const { query, queryOne, withTransaction } = require('../db/database');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ok, fail, slugify, parsePositiveInt, isDuplicateConstraintError } = require('../utils/helpers');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const params = [];
    let whereSql = '';

    if (search) {
      params.push(`%${search}%`);
      whereSql = 'WHERE (c.name ILIKE $1 OR c.description ILIKE $1)';
    }

    const result = await query(
      `SELECT
        c.id, c.name, c.slug, c.description, c.created_at, c.updated_at,
        COUNT(v.id)::int AS video_count
      FROM video_categories c
      LEFT JOIN videos v ON v.category_id = c.id AND v.deleted_at IS NULL
      ${whereSql}
      GROUP BY c.id
      ORDER BY c.name ASC`,
      params
    );

    return ok(res, { items: result.rows });
  } catch (err) {
    next(err);
  }
});

router.use(requireRole('ADMIN'));

router.post('/', async (req, res, next) => {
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
    const existing = await queryOne(
      'SELECT id FROM video_categories WHERE lower(name) = lower($1) OR slug = $2',
      [name, slug]
    );
    if (existing) {
      return fail(res, 'A category with this name already exists.', 409, { name: 'Category already exists.' });
    }

    const now = new Date().toISOString();
    const created = await queryOne(
      `INSERT INTO video_categories (name, slug, description, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, slug, description, created_at, updated_at, 0 AS video_count`,
      [name, slug, description || null, now, now]
    );

    return ok(res, { category: created }, 'Category created successfully.', 201);
  } catch (err) {
    if (isDuplicateConstraintError(err)) {
      return fail(res, 'A category with this name already exists.', 409);
    }
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid category ID.', 400);

    const existing = await queryOne('SELECT * FROM video_categories WHERE id = $1', [id]);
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
    const conflict = await queryOne(
      'SELECT id FROM video_categories WHERE (lower(name) = lower($1) OR slug = $2) AND id != $3',
      [name, slug, id]
    );
    if (conflict) {
      return fail(res, 'Another category with this name already exists.', 409, { name: 'Category already exists.' });
    }

    const now = new Date().toISOString();
    await query(
      'UPDATE video_categories SET name = $1, slug = $2, description = $3, updated_at = $4 WHERE id = $5',
      [name, slug, description || null, now, id]
    );

    const updated = await queryOne(
      `SELECT c.id, c.name, c.slug, c.description, c.created_at, c.updated_at,
              (SELECT COUNT(*)::int FROM videos v WHERE v.category_id = c.id AND v.deleted_at IS NULL) AS video_count
       FROM video_categories c
       WHERE c.id = $1`,
      [id]
    );

    return ok(res, { category: updated }, 'Category updated successfully.');
  } catch (err) {
    if (isDuplicateConstraintError(err)) {
      return fail(res, 'Another category with this name already exists.', 409);
    }
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid category ID.', 400);

    const existing = await queryOne('SELECT id, name FROM video_categories WHERE id = $1', [id]);
    if (!existing) return fail(res, 'Category not found.', 404);

    const usedRow = await queryOne(
      'SELECT COUNT(*)::int AS cnt FROM videos WHERE category_id = $1 AND deleted_at IS NULL',
      [id]
    );
    const usedCount = usedRow ? usedRow.cnt : 0;

    const detach = req.query.detach === 'true';
    if (usedCount > 0 && !detach) {
      return fail(
        res,
        `Cannot delete "${existing.name}" because ${usedCount} video(s) use it. Reassign those videos or detach them first.`,
        409,
        { videoCount: usedCount }
      );
    }

    await withTransaction(async (client) => {
      if (usedCount > 0 && detach) {
        await client.query('UPDATE videos SET category_id = NULL, updated_at = $1 WHERE category_id = $2', [
          new Date().toISOString(),
          id
        ]);
      }
      await client.query('DELETE FROM video_categories WHERE id = $1', [id]);
    });

    return ok(res, { id }, 'Category deleted successfully.');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
