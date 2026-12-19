# Video Admin (Supabase PostgreSQL)

Website quản trị và theo dõi video xây dựng bằng **HTML5, CSS3, Vanilla JavaScript** (frontend) và **Node.js + Express + Supabase PostgreSQL** (backend).

## Cài đặt & Chạy

1. Cài đặt dependencies:
   ```bash
   npm install
   ```
2. Cấu hình `.env` (dựa trên `.env.example` với `DATABASE_URL` của Supabase).
3. Khởi chạy server:
   ```bash
   npm start
   ```
4. Truy cập: `http://localhost:3000`

Khi chạy lần đầu, hệ thống tự động tạo các bảng trên Supabase PostgreSQL và seed dữ liệu mẫu (`admin1` và `user1`..`user10`, mật khẩu `123456`).
