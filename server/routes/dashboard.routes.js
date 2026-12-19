'use strict';

const express = require('express');
const { db } = require('../db/database');
const { requireRole } = require('../middleware/auth');
const { ok, fail } = require('../utils/helpers');

const router = express.Router();

router.use(requireRole('ADMIN'));

router.get('/summary', (req, res, next) => {
  try {
    const totals = db
      .prepare(`
        SELECT
          COUNT(*) AS total_videos,
          COALESCE(SUM(views), 0) AS total_views,
          COALESCE(SUM(file_size), 0) AS storage_bytes,
          SUM(CASE WHEN status = 'PUBLISHED' THEN 1 ELSE 0 END) AS published_videos,
          SUM(CASE WHEN status = 'DRAFT' THEN 1 ELSE 0 END) AS draft_videos,
          SUM(CASE WHEN status = 'ARCHIVED' THEN 1 ELSE 0 END) AS archived_videos
        FROM videos
        WHERE deleted_at IS NULL
      `)
      .get();

    const userStats = db
      .prepare(`
        SELECT
          COUNT(*) AS total_users,
          SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_users
        FROM users
      `)
      .get();

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const newThisMonth = db
      .prepare('SELECT COUNT(*) AS cnt FROM videos WHERE deleted_at IS NULL AND created_at >= ?')
      .get(monthStart).cnt;

    const totalCategories = db.prepare('SELECT COUNT(*) AS cnt FROM video_categories').get().cnt;

    return ok(res, {
      totalVideos: totals.total_videos || 0,
      totalViews: totals.total_views || 0,
      storageBytes: totals.storage_bytes || 0,
      publishedVideos: totals.published_videos || 0,
      draftVideos: totals.draft_videos || 0,
      archivedVideos: totals.archived_videos || 0,
      totalUsers: userStats.total_users || 0,
      activeUsers: userStats.active_users || 0,
      newVideosThisMonth: newThisMonth || 0,
      totalCategories: totalCategories || 0
    });
  } catch (err) {
    next(err);
  }
});

router.get('/top-videos', (req, res, next) => {
  try {
    const rawLimit = Number(req.query.limit || 10);
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10;

    const rows = db
      .prepare(`
        SELECT v.id, v.title, v.views, v.status, v.file_size, c.name AS category_name
        FROM videos v
        LEFT JOIN video_categories c ON c.id = v.category_id
        WHERE v.deleted_at IS NULL
        ORDER BY v.views DESC, v.id DESC
        LIMIT ?
      `)
      .all(limit);

    return ok(res, { items: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/views', (req, res, next) => {
  try {
    const period = String(req.query.period || '7d').toLowerCase();
    if (!['7d', '30d', '12m'].includes(period)) {
      return fail(res, 'Invalid period. Allowed values: 7d, 30d, 12m.', 400);
    }

    const now = new Date();
    const series = [];

    if (period === '7d' || period === '30d') {
      const days = period === '7d' ? 7 : 30;
      const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1)));
      const startIso = startDate.toISOString();

      const rows = db
        .prepare(`
          SELECT date(vv.viewed_at) AS bucket, COUNT(*) AS views
          FROM video_views vv
          INNER JOIN videos v ON v.id = vv.video_id AND v.deleted_at IS NULL
          WHERE vv.viewed_at >= ?
          GROUP BY date(vv.viewed_at)
          ORDER BY bucket ASC
        `)
        .all(startIso);

      const map = new Map(rows.map((r) => [r.bucket, r.views]));
      for (let i = 0; i < days; i++) {
        const d = new Date(startDate);
        d.setUTCDate(startDate.getUTCDate() + i);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
        series.push({ key, label, views: map.get(key) || 0 });
      }
    } else {
      // 12 months grouped by YYYY-MM
      const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
      const startIso = startDate.toISOString();

      const rows = db
        .prepare(`
          SELECT strftime('%Y-%m', vv.viewed_at) AS bucket, COUNT(*) AS views
          FROM video_views vv
          INNER JOIN videos v ON v.id = vv.video_id AND v.deleted_at IS NULL
          WHERE vv.viewed_at >= ?
          GROUP BY strftime('%Y-%m', vv.viewed_at)
          ORDER BY bucket ASC
        `)
        .all(startIso);

      const map = new Map(rows.map((r) => [r.bucket, r.views]));
      for (let i = 0; i < 12; i++) {
        const d = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + i, 1));
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
        series.push({ key, label, views: map.get(key) || 0 });
      }
    }

    const total = series.reduce((sum, item) => sum + item.views, 0);
    return ok(res, { period, total, series });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
