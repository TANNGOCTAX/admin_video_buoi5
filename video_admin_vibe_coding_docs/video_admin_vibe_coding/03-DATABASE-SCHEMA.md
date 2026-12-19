# 03 — Database Schema (SQLite)

## 1. Quy ước
- Primary key dùng INTEGER AUTOINCREMENT.
- Thời gian lưu UTC theo ISO-8601 (`TEXT`).
- `password_hash` lưu bcrypt hash, tuyệt đối không lưu password gốc.
- `file_size` tính bằng byte.
- Dùng foreign key và bật `PRAGMA foreign_keys = ON`.

## 2. Tables

### users
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | PK |
| username | TEXT | NOT NULL, UNIQUE |
| email | TEXT | NOT NULL, UNIQUE |
| password_hash | TEXT | NOT NULL |
| role | TEXT | ADMIN hoặc USER |
| full_name | TEXT | nullable |
| status | TEXT | ACTIVE / INACTIVE / LOCKED |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |

### videos
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | PK |
| title | TEXT | NOT NULL |
| slug | TEXT | UNIQUE, nullable |
| description | TEXT | nullable |
| thumbnail_path | TEXT | nullable |
| file_path | TEXT | nullable |
| file_size | INTEGER | default 0 |
| duration_seconds | INTEGER | nullable |
| views | INTEGER | default 0 |
| category_id | INTEGER | FK -> video_categories.id |
| status | TEXT | DRAFT / PUBLISHED / ARCHIVED |
| created_by | INTEGER | FK -> users.id |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |
| deleted_at | TEXT | nullable; soft delete |

### video_categories
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | PK |
| name | TEXT | NOT NULL, UNIQUE |
| slug | TEXT | UNIQUE |
| description | TEXT | nullable |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |

### video_views
Lưu lịch sử xem để dựng biểu đồ theo thời gian.
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | PK |
| video_id | INTEGER | FK -> videos.id |
| user_id | INTEGER | FK -> users.id, nullable |
| viewed_at | TEXT | NOT NULL |
| session_key | TEXT | nullable |

### password_reset_tokens
| Column | Type | Rules |
|---|---|---|
| id | INTEGER | PK |
| user_id | INTEGER | FK -> users.id |
| token_hash | TEXT | NOT NULL, UNIQUE |
| expires_at | TEXT | NOT NULL |
| used_at | TEXT | nullable |
| created_at | TEXT | NOT NULL |

### sessions
Dùng cho SQLite session store; schema có thể do `connect-sqlite3` tự tạo.

## 3. SQL khởi tạo

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'USER' CHECK(role IN ('ADMIN','USER')),
  full_name TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK(status IN ('ACTIVE','INACTIVE','LOCKED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS video_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT UNIQUE,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT UNIQUE,
  description TEXT,
  thumbnail_path TEXT,
  file_path TEXT,
  file_size INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER,
  views INTEGER NOT NULL DEFAULT 0,
  category_id INTEGER,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  FOREIGN KEY(category_id) REFERENCES video_categories(id) ON DELETE SET NULL,
  FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS video_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  video_id INTEGER NOT NULL,
  user_id INTEGER,
  viewed_at TEXT NOT NULL DEFAULT (datetime('now')),
  session_key TEXT,
  FOREIGN KEY(video_id) REFERENCES videos(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_videos_status_created
  ON videos(status, created_at);
CREATE INDEX IF NOT EXISTS idx_videos_category
  ON videos(category_id);
CREATE INDEX IF NOT EXISTS idx_video_views_viewed_at
  ON video_views(viewed_at);
CREATE INDEX IF NOT EXISTS idx_video_views_video
  ON video_views(video_id);
```

## 4. Cách tính số liệu
- Tổng video: `COUNT(*)` từ `videos` với `deleted_at IS NULL`.
- Tổng lượt xem: `SUM(views)` từ video chưa xóa.
- Storage: `SUM(file_size)` từ video chưa xóa.
- Top 10: sắp xếp `views DESC`, giới hạn 10.
- Lượt xem theo ngày: nhóm `video_views` theo `date(viewed_at)`.
- Lượt xem theo tháng: nhóm `video_views` theo `strftime('%Y-%m', viewed_at)`.

Lưu ý: `videos.views` là số tổng hợp để hiển thị nhanh; `video_views` là dữ liệu lịch sử. Khi ghi nhận view hợp lệ, cập nhật cả hai trong một transaction. Cần chống tăng view ảo bằng session/rate limit hoặc cơ chế dedup phù hợp.
