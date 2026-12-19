'use strict';

const fs = require('fs');
const path = require('path');

function ok(res, data = {}, message = 'OK', status = 200) {
  return res.status(status).json({ success: true, data, message });
}

function fail(res, message = 'Internal server error', status = 500, errors = undefined) {
  const payload = { success: false, message };
  if (errors && Object.keys(errors).length > 0) {
    payload.errors = errors;
  }
  return res.status(status).json(payload);
}

function slugify(value) {
  if (!value) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function parsePositiveInt(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const n = Number(value.trim());
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  return null;
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    full_name: user.full_name || '',
    status: user.status,
    created_at: user.created_at,
    updated_at: user.updated_at
  };
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.length <= 254;
}

function isValidUsername(username) {
  return typeof username === 'string' && /^[a-zA-Z0-9_]{3,30}$/.test(username.trim());
}

function isSafeMediaUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length > 500) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function safeUnlinkUpload(relativePath, uploadDir) {
  if (!relativePath || typeof relativePath !== 'string') return;
  if (!relativePath.startsWith('/uploads/')) return;
  const baseDir = path.resolve(uploadDir);
  const subPath = relativePath.replace(/^\/uploads\//, '');
  const resolved = path.resolve(baseDir, subPath);
  if (!resolved.startsWith(baseDir + path.sep)) return;
  try {
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      fs.unlinkSync(resolved);
    }
  } catch {
    // Non-fatal cleanup error
  }
}

function isDuplicateConstraintError(err) {
  return (
    err &&
    (err.code === '23505' ||
      err.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      String(err.message || '').includes('UNIQUE constraint failed'))
  );
}

module.exports = {
  ok,
  fail,
  slugify,
  parsePositiveInt,
  sanitizeUser,
  isValidEmail,
  isValidUsername,
  isSafeMediaUrl,
  safeUnlinkUpload,
  isDuplicateConstraintError
};
