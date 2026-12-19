'use strict';

const express = require('express');
const { db } = require('../db/database');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  UPLOAD_DIR,
  uploadVideoAssets,
  removeUploadedFiles,
  validateUploadedSignatures
} = require('../middleware/upload');
const {
  ok,
  fail,
  slugify,
  parsePositiveInt,
  isSafeMediaUrl,
  safeUnlinkUpload
} = require('../utils/helpers');

const router = express.Router();

const ALLOWED_STATUSES = new Set(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
const SORT_COLUMNS = {
  id: 'v.id',
  title: 'v.title',
  views: 'v.views',
  created_at: 'v.created_at',
  file_size: 'v.file_size',
  status: 'v.status'
};

function generateUniqueSlug(title, excludeId = null) {
  const base = slugify(title) || 'video';
  let candidate = base;
  let counter = 1;
  while (true) {
    const existing = excludeId
      ? db.prepare('SELECT id FROM videos WHERE slug = ? AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM videos WHERE slug = ?').get(candidate);
    if (!existing) return candidate;
    candidate = `${base}-${Date.now().toString(36).slice(-4)}-${counter++}`;
  }
}

function handleUpload(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }
  uploadVideoAssets(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return fail(res, 'Uploaded file exceeds the allowed size limit.', 413);
      }
      return fail(res, err.message || 'File upload failed.', err.statusCode || 400);
    }
    const sigErr = validateUploadedSignatures(req.files);
    if (sigErr) {
      removeUploadedFiles(req.files);
      return fail(res, sigErr, 400);
    }
    next();
  });
}

function countReferences(column, pathValue, excludeVideoId) {
  if (!pathValue || !pathValue.startsWith('/uploads/')) return 0;
  return db
    .prepare(`SELECT COUNT(*) AS cnt FROM videos WHERE ${column} = ? AND id != ? AND deleted_at IS NULL`)
    .get(pathValue, excludeVideoId).cnt;
}

router.get('/', requireAuth, (req, res, next) => {
  try {
    const page = Math.max(1, parsePositiveInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parsePositiveInt(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    const search = String(req.query.search || '').trim();
    const categoryId = parsePositiveInt(req.query.categoryId);
    const statusParam = String(req.query.status || '').trim().toUpperCase();
    const sortKey = String(req.query.sort || 'created_at').toLowerCase();
    const sortCol = SORT_COLUMNS[sortKey] || 'v.created_at';
    const order = String(req.query.order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const where = ['v.deleted_at IS NULL'];
    const params = [];

    // Regular users may only browse PUBLISHED videos.
    if (req.user.role !== 'ADMIN') {
      where.push("v.status = 'PUBLISHED'");
    } else if (statusParam && ALLOWED_STATUSES.has(statusParam)) {
      where.push('v.status = ?');
      params.push(statusParam);
    }

    if (search) {
      where.push('(v.title LIKE ? OR v.description LIKE ?)');
      const pattern = `%${search}%`;
      params.push(pattern, pattern);
    }

    if (categoryId) {
      where.push('v.category_id = ?');
      params.push(categoryId);
    }

    const whereSql = where.join(' AND ');

    const totalRow = db
      .prepare(`SELECT COUNT(*) AS total FROM videos v WHERE ${whereSql}`)
      .get(...params);
    const total = totalRow ? totalRow.total : 0;

    const items = db
      .prepare(`
        SELECT
          v.id, v.title, v.slug, v.description, v.thumbnail_path, v.file_path,
          v.file_size, v.duration_seconds, v.views, v.category_id, v.status,
          v.created_by, v.created_at, v.updated_at,
          c.name AS category_name,
          u.username AS creator_username
        FROM videos v
        LEFT JOIN video_categories c ON c.id = v.category_id
        LEFT JOIN users u ON u.id = v.created_by
        WHERE ${whereSql}
        ORDER BY ${sortCol} ${order}, v.id DESC
        LIMIT ? OFFSET ?
      `)
      .all(...params, limit, offset);

    return ok(res, {
      items,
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

router.get('/:id', requireAuth, (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid video ID.', 400);

    const video = db
      .prepare(`
        SELECT
          v.id, v.title, v.slug, v.description, v.thumbnail_path, v.file_path,
          v.file_size, v.duration_seconds, v.views, v.category_id, v.status,
          v.created_by, v.created_at, v.updated_at,
          c.name AS category_name,
          u.username AS creator_username
        FROM videos v
        LEFT JOIN video_categories c ON c.id = v.category_id
        LEFT JOIN users u ON u.id = v.created_by
        WHERE v.id = ? AND v.deleted_at IS NULL
      `)
      .get(id);

    if (!video) return fail(res, 'Video not found.', 404);
    if (req.user.role !== 'ADMIN' && video.status !== 'PUBLISHED') {
      return fail(res, 'Forbidden: you do not have access to this video.', 403);
    }

    return ok(res, { video });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('ADMIN'), handleUpload, (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const status = String(req.body.status || 'DRAFT').trim().toUpperCase();
    const rawCategoryId = req.body.category_id || req.body.categoryId;
    const categoryId = rawCategoryId ? parsePositiveInt(rawCategoryId) : null;
    const rawDuration = req.body.duration_seconds !== undefined && req.body.duration_seconds !== ''
      ? Number(req.body.duration_seconds)
      : null;
    const rawThumbUrl = String(req.body.thumbnail_url || '').trim();

    const errors = {};
    if (!title || title.length > 200) {
      errors.title = 'Title is required and must be at most 200 characters.';
    }
    if (description.length > 5000) {
      errors.description = 'Description must be at most 5000 characters.';
    }
    if (!ALLOWED_STATUSES.has(status)) {
      errors.status = 'Status must be DRAFT, PUBLISHED, or ARCHIVED.';
    }
    if (rawCategoryId && !categoryId) {
      errors.category_id = 'Invalid category.';
    } else if (categoryId) {
      const cat = db.prepare('SELECT id FROM video_categories WHERE id = ?').get(categoryId);
      if (!cat) errors.category_id = 'Selected category does not exist.';
    }
    if (rawDuration !== null && (!Number.isFinite(rawDuration) || rawDuration < 0 || !Number.isInteger(rawDuration))) {
      errors.duration_seconds = 'Duration must be a non-negative integer (seconds).';
    }

    const uploadedThumb = req.files && req.files.thumbnail ? req.files.thumbnail[0] : null;
    const uploadedVideo = req.files && req.files.video ? req.files.video[0] : null;

    let thumbnailPath = null;
    if (uploadedThumb) {
      thumbnailPath = `/uploads/thumbnails/${uploadedThumb.filename}`;
    } else if (rawThumbUrl) {
      if (!isSafeMediaUrl(rawThumbUrl)) {
        errors.thumbnail_url = 'Thumbnail URL must be a valid http(s) URL or local asset path.';
      } else {
        thumbnailPath = rawThumbUrl;
      }
    }

    if (Object.keys(errors).length > 0) {
      removeUploadedFiles(req.files);
      return fail(res, 'Validation failed.', 400, errors);
    }

    const filePath = uploadedVideo ? `/uploads/videos/${uploadedVideo.filename}` : null;
    const fileSize = uploadedVideo ? uploadedVideo.size : 0;
    const now = new Date().toISOString();
    const slug = generateUniqueSlug(title);

    const info = db
      .prepare(`
        INSERT INTO videos (
          title, slug, description, thumbnail_path, file_path, file_size,
          duration_seconds, views, category_id, status, created_by, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
      `)
      .run(
        title,
        slug,
        description || null,
        thumbnailPath,
        filePath,
        fileSize,
        rawDuration,
        categoryId,
        status,
        req.user.id,
        now,
        now
      );

    const created = db
      .prepare(`
        SELECT v.*, c.name AS category_name
        FROM videos v
        LEFT JOIN video_categories c ON c.id = v.category_id
        WHERE v.id = ?
      `)
      .get(info.lastInsertRowid);

    return ok(res, { video: created }, 'Video created successfully.', 201);
  } catch (err) {
    removeUploadedFiles(req.files);
    next(err);
  }
});

router.put('/:id', requireRole('ADMIN'), handleUpload, (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      removeUploadedFiles(req.files);
      return fail(res, 'Invalid video ID.', 400);
    }

    const existing = db.prepare('SELECT * FROM videos WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!existing) {
      removeUploadedFiles(req.files);
      return fail(res, 'Video not found.', 404);
    }

    const title = req.body.title !== undefined ? String(req.body.title).trim() : existing.title;
    const description = req.body.description !== undefined ? String(req.body.description).trim() : (existing.description || '');
    const status = req.body.status !== undefined ? String(req.body.status).trim().toUpperCase() : existing.status;

    const hasCatField = req.body.category_id !== undefined || req.body.categoryId !== undefined;
    const rawCat = req.body.category_id !== undefined ? req.body.category_id : req.body.categoryId;
    let categoryId = existing.category_id;
    if (hasCatField) {
      categoryId = rawCat === '' || rawCat === null ? null : parsePositiveInt(rawCat);
    }

    let durationSeconds = existing.duration_seconds;
    if (req.body.duration_seconds !== undefined) {
      durationSeconds = req.body.duration_seconds === '' || req.body.duration_seconds === null
        ? null
        : Number(req.body.duration_seconds);
    }

    const errors = {};
    if (!title || title.length > 200) {
      errors.title = 'Title is required and must be at most 200 characters.';
    }
    if (description.length > 5000) {
      errors.description = 'Description must be at most 5000 characters.';
    }
    if (!ALLOWED_STATUSES.has(status)) {
      errors.status = 'Status must be DRAFT, PUBLISHED, or ARCHIVED.';
    }
    if (hasCatField && rawCat !== '' && rawCat !== null && !categoryId) {
      errors.category_id = 'Invalid category.';
    } else if (categoryId) {
      const cat = db.prepare('SELECT id FROM video_categories WHERE id = ?').get(categoryId);
      if (!cat) errors.category_id = 'Selected category does not exist.';
    }
    if (
      durationSeconds !== null &&
      (!Number.isFinite(durationSeconds) || durationSeconds < 0 || !Number.isInteger(durationSeconds))
    ) {
      errors.duration_seconds = 'Duration must be a non-negative integer (seconds).';
    }

    const uploadedThumb = req.files && req.files.thumbnail ? req.files.thumbnail[0] : null;
    const uploadedVideo = req.files && req.files.video ? req.files.video[0] : null;
    const rawThumbUrl = req.body.thumbnail_url !== undefined ? String(req.body.thumbnail_url).trim() : null;
    const removeThumbnail = req.body.remove_thumbnail === 'true';

    let newThumbPath = existing.thumbnail_path;
    if (uploadedThumb) {
      newThumbPath = `/uploads/thumbnails/${uploadedThumb.filename}`;
    } else if (rawThumbUrl) {
      if (!isSafeMediaUrl(rawThumbUrl)) {
        errors.thumbnail_url = 'Thumbnail URL must be a valid http(s) URL or local asset path.';
      } else {
        newThumbPath = rawThumbUrl;
      }
    } else if (removeThumbnail) {
      newThumbPath = null;
    }

    if (Object.keys(errors).length > 0) {
      removeUploadedFiles(req.files);
      return fail(res, 'Validation failed.', 400, errors);
    }

    let newFilePath = existing.file_path;
    let newFileSize = existing.file_size;
    if (uploadedVideo) {
      newFilePath = `/uploads/videos/${uploadedVideo.filename}`;
      newFileSize = uploadedVideo.size;
    }

    const now = new Date().toISOString();
    const slug = title !== existing.title ? generateUniqueSlug(title, id) : existing.slug;

    db.prepare(`
      UPDATE videos
      SET
        title = ?, slug = ?, description = ?, thumbnail_path = ?, file_path = ?,
        file_size = ?, duration_seconds = ?, category_id = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(
      title,
      slug,
      description || null,
      newThumbPath,
      newFilePath,
      newFileSize,
      durationSeconds,
      categoryId,
      status,
      now,
      id
    );

    // Clean up replaced uploaded files only if no other active video references them.
    if (existing.thumbnail_path && existing.thumbnail_path !== newThumbPath) {
      if (countReferences('thumbnail_path', existing.thumbnail_path, id) === 0) {
        safeUnlinkUpload(existing.thumbnail_path, UPLOAD_DIR);
      }
    }
    if (existing.file_path && existing.file_path !== newFilePath) {
      if (countReferences('file_path', existing.file_path, id) === 0) {
        safeUnlinkUpload(existing.file_path, UPLOAD_DIR);
      }
    }

    const updated = db
      .prepare(`
        SELECT v.*, c.name AS category_name
        FROM videos v
        LEFT JOIN video_categories c ON c.id = v.category_id
        WHERE v.id = ?
      `)
      .get(id);

    return ok(res, { video: updated }, 'Video updated successfully.');
  } catch (err) {
    removeUploadedFiles(req.files);
    next(err);
  }
});

router.delete('/:id', requireRole('ADMIN'), (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid video ID.', 400);

    const existing = db.prepare('SELECT id FROM videos WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!existing) return fail(res, 'Video not found.', 404);

    const now = new Date().toISOString();
    db.prepare('UPDATE videos SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);

    return ok(res, { id }, 'Video deleted successfully.');
  } catch (err) {
    next(err);
  }
});

router.post('/:id/view', requireAuth, (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return fail(res, 'Invalid video ID.', 400);

    const video = db.prepare('SELECT id, status, views FROM videos WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!video) return fail(res, 'Video not found.', 404);
    if (req.user.role !== 'ADMIN' && video.status !== 'PUBLISHED') {
      return fail(res, 'Forbidden.', 403);
    }

    const sessionKey = req.sessionID || `user-${req.user.id}`;
    const dedupSince = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const recent = db
      .prepare('SELECT id FROM video_views WHERE video_id = ? AND session_key = ? AND viewed_at >= ? LIMIT 1')
      .get(id, sessionKey, dedupSince);

    if (recent) {
      return ok(res, { views: video.views, recorded: false }, 'View already recorded recently.');
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare('UPDATE videos SET views = views + 1 WHERE id = ?').run(id);
      db.prepare('INSERT INTO video_views (video_id, user_id, viewed_at, session_key) VALUES (?, ?, ?, ?)').run(
        id,
        req.user.id,
        now,
        sessionKey
      );
    });
    tx();

    const updated = db.prepare('SELECT views FROM videos WHERE id = ?').get(id);
    return ok(res, { views: updated.views, recorded: true }, 'View recorded.');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
