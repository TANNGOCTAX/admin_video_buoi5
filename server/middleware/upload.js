'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');
const THUMB_DIR = path.join(UPLOAD_DIR, 'thumbnails');
const VIDEO_DIR = path.join(UPLOAD_DIR, 'videos');

fs.mkdirSync(THUMB_DIR, { recursive: true });
fs.mkdirSync(VIDEO_DIR, { recursive: true });

const MAX_VIDEO_SIZE_BYTES = Math.max(1, Number(process.env.MAX_VIDEO_SIZE_MB || 500)) * 1024 * 1024;
const MAX_THUMBNAIL_SIZE_BYTES = Math.max(1, Number(process.env.MAX_THUMBNAIL_SIZE_MB || 5)) * 1024 * 1024;

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.mkv', '.ogg', '.m4v']);
const ALLOWED_VIDEO_MIME = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
  'video/ogg',
  'video/x-m4v'
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'thumbnail') {
      return cb(null, THUMB_DIR);
    }
    if (file.fieldname === 'video') {
      return cb(null, VIDEO_DIR);
    }
    return cb(new Error('Unsupported upload field.'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    const safeName = `${crypto.randomUUID()}${ext}`;
    cb(null, safeName);
  }
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (file.fieldname === 'thumbnail') {
    if (!ALLOWED_IMAGE_EXT.has(ext) || !ALLOWED_IMAGE_MIME.has(mime)) {
      const err = new Error('Thumbnail must be a valid image file (JPG, PNG, WebP, or GIF).');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  }

  if (file.fieldname === 'video') {
    if (!ALLOWED_VIDEO_EXT.has(ext) || !ALLOWED_VIDEO_MIME.has(mime)) {
      const err = new Error('Video must be a valid video file (MP4, WebM, MOV, MKV, or OGG).');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  }

  const err = new Error('Unsupported upload field.');
  err.statusCode = 400;
  return cb(err, false);
}

const uploadVideoAssets = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_VIDEO_SIZE_BYTES,
    files: 2,
    fields: 20
  }
}).fields([
  { name: 'thumbnail', maxCount: 1 },
  { name: 'video', maxCount: 1 }
]);

function readHeaderBytes(filePath, length = 16) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

function isValidImageSignature(buf) {
  if (buf.length < 4) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return true;
  // GIF: GIF87a / GIF89a
  if (buf.length >= 6 && buf.toString('ascii', 0, 4) === 'GIF8') return true;
  // WebP: RIFF....WEBP
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return true;
  return false;
}

function isValidVideoSignature(buf) {
  if (buf.length < 4) return false;
  // MP4 / MOV / M4V: 'ftyp' at offset 4, or 'moov'/'mdat'/'wide'/'free'
  if (buf.length >= 8) {
    const boxType = buf.toString('ascii', 4, 8);
    if (['ftyp', 'moov', 'mdat', 'wide', 'free', 'qt  '].includes(boxType)) return true;
  }
  // WebM / MKV: EBML header 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true;
  // OGG: OggS
  if (buf.toString('ascii', 0, 4) === 'OggS') return true;
  return false;
}

function removeUploadedFiles(files) {
  if (!files) return;
  for (const list of Object.values(files)) {
    for (const f of list) {
      try {
        if (f && f.path && fs.existsSync(f.path)) {
          fs.unlinkSync(f.path);
        }
      } catch {
        // Ignore cleanup failure
      }
    }
  }
}

function validateUploadedSignatures(files) {
  if (!files) return null;

  if (files.thumbnail && files.thumbnail[0]) {
    const thumb = files.thumbnail[0];
    if (thumb.size > MAX_THUMBNAIL_SIZE_BYTES) {
      return `Thumbnail exceeds maximum size of ${Math.round(MAX_THUMBNAIL_SIZE_BYTES / (1024 * 1024))} MB.`;
    }
    const header = readHeaderBytes(thumb.path, 16);
    if (!isValidImageSignature(header)) {
      return 'Uploaded thumbnail file content is not a valid image.';
    }
  }

  if (files.video && files.video[0]) {
    const vid = files.video[0];
    const header = readHeaderBytes(vid.path, 16);
    if (!isValidVideoSignature(header)) {
      return 'Uploaded video file content is not a valid video container.';
    }
  }

  return null;
}

module.exports = {
  UPLOAD_DIR,
  THUMB_DIR,
  VIDEO_DIR,
  MAX_VIDEO_SIZE_BYTES,
  MAX_THUMBNAIL_SIZE_BYTES,
  uploadVideoAssets,
  removeUploadedFiles,
  validateUploadedSignatures
};
