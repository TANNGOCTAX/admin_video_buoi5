# 02 — Architecture

## 1. Sơ đồ tổng thể

```text
Browser
  |
  | HTML / CSS / Vanilla JavaScript
  | Fetch API
  v
Node.js + Express API
  |-- Authentication & Authorization
  |-- Dashboard service
  |-- Video service
  |-- User service
  |-- Category service
  |-- Upload service
  |
  v
SQLite database

Uploaded media -> /uploads (filesystem)
```

## 2. Cấu trúc thư mục đề xuất

```text
video-admin/
├── public/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── forgot-password.html
│   ├── dashboard.html
│   ├── videos.html
│   ├── video-form.html
│   ├── users.html
│   ├── categories.html
│   ├── profile.html
│   ├── css/
│   │   ├── style.css
│   │   ├── auth.css
│   │   └── components.css
│   └── js/
│       ├── api.js
│       ├── auth.js
│       ├── dashboard.js
│       ├── videos.js
│       ├── video-form.js
│       ├── users.js
│       ├── categories.js
│       └── components.js
├── server/
│   ├── app.js
│   ├── db/
│   │   ├── database.js
│   │   ├── schema.sql
│   │   └── seed.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── upload.js
│   └── routes/
│       ├── auth.routes.js
│       ├── dashboard.routes.js
│       ├── videos.routes.js
│       ├── users.routes.js
│       └── categories.routes.js
├── data/
│   └── app.sqlite
├── uploads/
│   ├── thumbnails/
│   └── videos/
├── .env.example
├── .gitignore
└── package.json
```

## 3. Nguyên tắc triển khai
- Frontend chỉ giao tiếp với backend qua REST API.
- Không đưa thông tin kết nối database hoặc secret vào JavaScript chạy trên browser.
- Backend chịu trách nhiệm xác thực, phân quyền, validate và truy vấn SQLite.
- Tách route, middleware, database và frontend page scripts.
- Dùng prepared statements/parameterized queries.
- Dùng session cookie `HttpOnly`, `SameSite=Lax`; bật `Secure` khi chạy HTTPS.
- Dùng đường dẫn tương đối cho media; không lưu file video lớn trong database.

## 4. Package dự kiến
`express`, `better-sqlite3`, `bcrypt`, `express-session`, `connect-sqlite3`, `multer`, `helmet`, `express-rate-limit`, `dotenv`, `chart.js` (Chart.js có thể tải phía client).

## 5. Biến môi trường
Tạo `.env` từ `.env.example`:
- `PORT=3000`
- `SESSION_SECRET=replace-with-long-random-secret`
- `DATABASE_PATH=./data/app.sqlite`
- `UPLOAD_DIR=./uploads`
- `MAX_VIDEO_SIZE_MB=500`
- `NODE_ENV=development`

Không commit file `.env`.
