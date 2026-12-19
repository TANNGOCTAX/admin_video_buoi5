'use strict';

const express = require('express');
const { query, queryOne } = require('../db/database');
const { requireRole } = require('../middleware/auth');
const { ok, fail } = require('../utils/helpers');

const router = express.Router();

router.use(requireRole('ADMIN'));

router.get('/summary', async (req, res, next) => {
  try {
    const totals = await queryOne(`
      SELECT
        COUNT(*)::int AS total_videos,
        COALESCE(SUM(views), 0)::bigint AS total_views,
        COALESCE(SUM(file_size), 0)::bigint AS storage_bytes,
        SUM(CASE WHEN status = 'PUBLISHED' THEN 1 ELSE 0 END)::int AS published_videos,
        SUM(CASE WHEN status = 'DRAFT' THEN 1 ELSE 0 END)::int AS draft_videos,
        SUM(CASE WHEN status = 'ARCHIVED' THEN 1 ELSE 0 END)::int AS archived_videos
      FROM videos
      WHERE deleted_at IS NULL
    `);

    const userStats = await queryOne(`
      SELECT
        COUNT(*)::int AS total_users,
        SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END)::int AS active_users
      FROM users
    `);

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const newMonthRow = await queryOne(
      'SELECT COUNT(*)::int AS cnt FROM videos WHERE deleted_at IS NULL AND created_at >= $1',
      [monthStart]
    );
    const catRow = await queryOne('SELECT COUNT(*)::int AS cnt FROM video_categories');

    return ok(res, {
      totalVideos: Number(totals.total_videos || 0),
      totalViews: Number(totals.total_views || 0),
      storageBytes: Number(totals.storage_bytes || 0),
      publishedVideos: Number(totals.published_videos || 0),
      draftVideos: Number(totals.draft_videos || 0),
      archivedVideos: Number(totals.archived_videos || 0),
      totalUsers: Number(userStats.total_users || 0),
      activeUsers: Number(userStats.active_users || 0),
      newVideosThisMonth: Number(newMonthRow ? newMonthRow.cnt : 0),
      totalCategories: Number(catRow ? catRow.cnt : 0)
    });
  } catch (err) {
    next(err);
  }
});

router.get('/top-videos', async (req, res, next) => {
  try {
    const rawLimit = Number(req.query.limit || 10);
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10;

    const result = await query(
      `SELECT v.id, v.title, v.views, v.status, v.file_size::bigint AS file_size, c.name AS category_name
       FROM videos v
       LEFT JOIN video_categories c ON c.id = v.category_id
       WHERE v.deleted_at IS NULL
       ORDER BY v.views DESC, v.id DESC
       LIMIT $1`,
      [limit]
    );

    const items = result.rows.map((r) => ({ ...r, file_size: Number(r.file_size || 0) }));
    return ok(res, { items });
  } catch (err) {
    next(err);
  }
});

router.get('/views', async (req, res, next) => {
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

      const result = await query(
        `SELECT to_char(vv.viewed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS bucket, COUNT(*)::int AS views
         FROM video_views vv
         INNER JOIN videos v ON v.id = vv.video_id AND v.deleted_at IS NULL
         WHERE vv.viewed_at >= $1
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [startIso]
      );

      const map = new Map(result.rows.map((r) => [r.bucket, Number(r.views)]));
      for (let i = 0; i < days; i++) {
        const d = new Date(startDate);
        d.setUTCDate(startDate.getUTCDate() + i);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
        series.push({ key, label, views: map.get(key) || 0 });
      }
    } else {
      const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
      const startIso = startDate.toISOString();

      const result = await query(
        `SELECT to_char(vv.viewed_at AT TIME ZONE 'UTC', 'YYYY-MM') AS bucket, COUNT(*)::int AS views
         FROM video_views vv
         INNER JOIN videos v ON v.id = vv.video_id AND v.deleted_at IS NULL
         WHERE vv.viewed_at >= $1
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [startIso]
      );

      const map = new Map(result.rows.map((r) => [r.bucket, Number(r.views)]));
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
