'use strict';

require('dotenv').config();
const bcrypt = require('bcrypt');
const { db } = require('./database');
const { slugify } = require('../utils/helpers');

const BCRYPT_ROUNDS = 12;

const DEMO_ACCOUNTS = [
  {
    username: 'admin1',
    email: 'admin1@gmail.com',
    password: '123456',
    role: 'ADMIN',
    full_name: 'Administrator'
  },
  ...Array.from({ length: 10 }, (_, idx) => {
    const num = idx + 1;
    return {
      username: `user${num}`,
      email: `user${num}@gmail.com`,
      password: '123456',
      role: 'USER',
      full_name: num === 1 ? 'Demo User' : `Demo User ${num}`
    };
  })
];

const DEMO_CATEGORIES = [
  { name: 'Education', description: 'Tutorials, lectures, and learning materials.' },
  { name: 'Entertainment', description: 'Shows, vlogs, and creative entertainment.' },
  { name: 'Technology', description: 'Software engineering, hardware, and tech news.' },
  { name: 'Marketing', description: 'Campaign videos, demos, and product launches.' },
  { name: 'Others', description: 'Uncategorized and miscellaneous video content.' }
];

// Demo metadata only — file_path is intentionally null so we never pretend a real video file was uploaded.
const DEMO_VIDEOS = [
  {
    title: 'Getting Started with Node.js and Express',
    description: '[Demo metadata] Step-by-step introduction to building REST APIs using Express and SQLite.',
    category: 'Technology',
    status: 'PUBLISHED',
    file_size: 148 * 1024 * 1024,
    duration_seconds: 945,
    views: 1842,
    thumbnail_path: '/assets/placeholders/thumb-1.svg'
  },
  {
    title: 'SQLite Performance Tuning Essentials',
    description: '[Demo metadata] Practical indexing strategies, WAL mode, and query optimization tips.',
    category: 'Technology',
    status: 'PUBLISHED',
    file_size: 96 * 1024 * 1024,
    duration_seconds: 710,
    views: 1520,
    thumbnail_path: '/assets/placeholders/thumb-2.svg'
  },
  {
    title: 'HTML5 & CSS3 Responsive Grid Masterclass',
    description: '[Demo metadata] Build clean, mobile-friendly dashboard layouts without CSS frameworks.',
    category: 'Education',
    status: 'PUBLISHED',
    file_size: 215 * 1024 * 1024,
    duration_seconds: 1280,
    views: 2190,
    thumbnail_path: '/assets/placeholders/thumb-3.svg'
  },
  {
    title: 'Product Launch Keynote Highlights',
    description: '[Demo metadata] Condensed recap of the quarterly product roadmap presentation.',
    category: 'Marketing',
    status: 'PUBLISHED',
    file_size: 182 * 1024 * 1024,
    duration_seconds: 540,
    views: 1315,
    thumbnail_path: '/assets/placeholders/thumb-4.svg'
  },
  {
    title: 'Modern JavaScript Fetch API Patterns',
    description: '[Demo metadata] Error handling, loading states, and clean API wrapper patterns in Vanilla JS.',
    category: 'Education',
    status: 'PUBLISHED',
    file_size: 74 * 1024 * 1024,
    duration_seconds: 625,
    views: 1094,
    thumbnail_path: '/assets/placeholders/thumb-5.svg'
  },
  {
    title: 'Behind the Scenes: Studio Lighting Setup',
    description: '[Demo metadata] Compact desk lighting guide for clear tutorial recordings.',
    category: 'Entertainment',
    status: 'PUBLISHED',
    file_size: 128 * 1024 * 1024,
    duration_seconds: 480,
    views: 876,
    thumbnail_path: '/assets/placeholders/thumb-6.svg'
  },
  {
    title: 'Designing High-Converting Landing Pages',
    description: '[Demo metadata] Typography, spacing, and visual hierarchy for B2B product sites.',
    category: 'Marketing',
    status: 'PUBLISHED',
    file_size: 112 * 1024 * 1024,
    duration_seconds: 830,
    views: 964,
    thumbnail_path: '/assets/placeholders/thumb-7.svg'
  },
  {
    title: 'Web Security Basics for Express Apps',
    description: '[Demo metadata] Sessions, bcrypt password hashing, CSRF protection, and Helmet headers.',
    category: 'Technology',
    status: 'PUBLISHED',
    file_size: 164 * 1024 * 1024,
    duration_seconds: 1020,
    views: 1648,
    thumbnail_path: '/assets/placeholders/thumb-8.svg'
  },
  {
    title: 'Weekly Team Demo Reel',
    description: '[Demo metadata] Community showcase featuring highlights from internal hackathons.',
    category: 'Entertainment',
    status: 'PUBLISHED',
    file_size: 89 * 1024 * 1024,
    duration_seconds: 410,
    views: 612,
    thumbnail_path: '/assets/placeholders/thumb-9.svg'
  },
  {
    title: 'Analytics Reporting Best Practices',
    description: '[Demo metadata] Turning raw event logs into clear charts with Chart.js.',
    category: 'Education',
    status: 'PUBLISHED',
    file_size: 105 * 1024 * 1024,
    duration_seconds: 695,
    views: 745,
    thumbnail_path: '/assets/placeholders/thumb-10.svg'
  },
  {
    title: 'Q1 Campaign Teaser (Draft)',
    description: '[Demo metadata] Internal preview awaiting final thumbnail approval.',
    category: 'Marketing',
    status: 'DRAFT',
    file_size: 42 * 1024 * 1024,
    duration_seconds: 185,
    views: 24,
    thumbnail_path: '/assets/placeholders/thumb-11.svg'
  },
  {
    title: 'Legacy Archive Orientation',
    description: '[Demo metadata] Historical onboarding walkthrough moved to archive.',
    category: 'Others',
    status: 'ARCHIVED',
    file_size: 67 * 1024 * 1024,
    duration_seconds: 515,
    views: 310,
    thumbnail_path: '/assets/placeholders/thumb-12.svg'
  }
];

function deterministicRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

async function seedAccounts() {
  const insertUser = db.prepare(`
    INSERT INTO users (username, email, password_hash, role, full_name, status, created_at, updated_at)
    VALUES (@username, @email, @password_hash, @role, @full_name, 'ACTIVE', @now, @now)
    ON CONFLICT(username) DO NOTHING
  `);

  const now = new Date().toISOString();

  for (const account of DEMO_ACCOUNTS) {
    const existing = db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .get(account.username, account.email);
    if (existing) continue;

    const password_hash = await bcrypt.hash(account.password, BCRYPT_ROUNDS);
    insertUser.run({
      username: account.username,
      email: account.email,
      password_hash,
      role: account.role,
      full_name: account.full_name,
      now
    });
  }
}

function seedCategories() {
  const insertCategory = db.prepare(`
    INSERT INTO video_categories (name, slug, description, created_at, updated_at)
    VALUES (@name, @slug, @description, @now, @now)
    ON CONFLICT(name) DO NOTHING
  `);
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    for (const cat of DEMO_CATEGORIES) {
      insertCategory.run({
        name: cat.name,
        slug: slugify(cat.name),
        description: cat.description,
        now
      });
    }
  });
  tx();
}

function seedDemoVideosAndAnalytics() {
  const isProd = process.env.NODE_ENV === 'production';
  const forceDemo = process.env.SEED_DEMO_DATA === 'true';

  if (isProd && !forceDemo) return;

  const videoCount = db.prepare('SELECT COUNT(*) AS cnt FROM videos').get().cnt;
  if (videoCount > 0) return;

  const admin = db.prepare('SELECT id FROM users WHERE username = ?').get('admin1');
  const demoUser = db.prepare('SELECT id FROM users WHERE username = ?').get('user1');
  const categories = db.prepare('SELECT id, name FROM video_categories').all();
  const catMap = new Map(categories.map((c) => [c.name, c.id]));

  const insertVideo = db.prepare(`
    INSERT INTO videos (
      title, slug, description, thumbnail_path, file_path, file_size,
      duration_seconds, views, category_id, status, created_by, created_at, updated_at
    )
    VALUES (
      @title, @slug, @description, @thumbnail_path, NULL, @file_size,
      @duration_seconds, @views, @category_id, @status, @created_by, @created_at, @updated_at
    )
  `);

  const insertView = db.prepare(`
    INSERT INTO video_views (video_id, user_id, viewed_at, session_key)
    VALUES (?, ?, ?, ?)
  `);

  const rand = deterministicRand(20261219);
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const tx = db.transaction(() => {
    const insertedVideos = [];
    DEMO_VIDEOS.forEach((v, idx) => {
      const createdAt = new Date(now - (idx * 9 + 2) * dayMs).toISOString();
      const baseSlug = slugify(v.title);
      const info = insertVideo.run({
        title: v.title,
        slug: `${baseSlug}-${idx + 1}`,
        description: v.description,
        thumbnail_path: v.thumbnail_path,
        file_size: v.file_size,
        duration_seconds: v.duration_seconds,
        views: v.views,
        category_id: catMap.get(v.category) || null,
        status: v.status,
        created_by: admin ? admin.id : null,
        created_at: createdAt,
        updated_at: createdAt
      });
      insertedVideos.push({ id: info.lastInsertRowid, views: v.views });
    });

    // Generate synthetic demo analytics across the past 365 days (development only).
    const activeIds = insertedVideos.map((v) => v.id);
    // Past 30 days: richer daily points
    for (let d = 29; d >= 0; d--) {
      const eventsForDay = d < 7
        ? Math.floor(18 + rand() * 28)
        : Math.floor(10 + rand() * 22);
      for (let i = 0; i < eventsForDay; i++) {
        const videoId = activeIds[Math.floor(rand() * Math.min(10, activeIds.length))];
        const offsetMs = d * dayMs + Math.floor(rand() * 20 * 60 * 60 * 1000);
        const viewedAt = new Date(now - offsetMs).toISOString();
        insertView.run(videoId, demoUser && rand() > 0.5 ? demoUser.id : null, viewedAt, 'demo-seed');
      }
    }

    // Earlier 11 months (days 30..364) for the 12-month trend line
    for (let m = 1; m <= 11; m++) {
      const eventsForMonth = Math.floor(90 + rand() * 140);
      for (let i = 0; i < eventsForMonth; i++) {
        const videoId = activeIds[Math.floor(rand() * activeIds.length)];
        const daysAgo = m * 30 + Math.floor(rand() * 28);
        const viewedAt = new Date(now - daysAgo * dayMs - Math.floor(rand() * 12 * 3600 * 1000)).toISOString();
        insertView.run(videoId, null, viewedAt, 'demo-seed');
      }
    }
  });

  tx();
}

async function runSeed() {
  await seedAccounts();
  seedCategories();
  seedDemoVideosAndAnalytics();
}

if (require.main === module) {
  runSeed()
    .then(() => {
      console.log('Database seeded successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { runSeed };
