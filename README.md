# Video Admin

Website quản trị và theo dõi video xây dựng bằng **HTML5, CSS3, Vanilla JavaScript** (frontend) và **Node.js + Express + SQLite** (backend).

## Tính năng chính

- **Xác thực & Phân quyền (`ADMIN` / `USER`)**:
  - Đăng nhập (username hoặc email), đăng ký tài khoản `USER`, quên mật khẩu & đặt lại mật khẩu qua token có thời hạn.
  - Mật khẩu hash bằng `bcrypt` (cost 12); session lưu trong SQLite với cookie `HttpOnly`, `SameSite=Lax` và bảo vệ CSRF.
- **Dashboard (`ADMIN`)**:
  - KPI tổng số video, tổng lượt xem, dung lượng lưu trữ (`storageBytes`), số người dùng.
  - Biểu đồ **Top 10 Videos by Views** (Bar Chart) và **Views Over Time** (Line Chart hỗ trợ `7d`, `30d`, `12m`) dùng `Chart.js`.
- **Quản lý Video**:
  - Danh sách video có tìm kiếm, lọc theo danh mục/trạng thái, sắp xếp, phân trang, xem chi tiết & ghi nhận lượt xem.
  - Thêm/sửa/xóa mềm (soft delete) video, upload ảnh thumbnail và file video bằng `multer` kèm kiểm tra MIME & magic-bytes signature.
- **Quản lý Danh mục & Người dùng (`ADMIN`)**:
  - CRUD danh mục video, xử lý an toàn khi danh mục đang được video sử dụng.
  - Quản lý danh sách người dùng, thay đổi role/status (chặn admin tự khóa hoặc hạ quyền chính mình).
- **Hồ sơ cá nhân (`/profile`)**:
  - Cập nhật họ tên và đổi mật khẩu.

## Cài đặt & Chạy local

1. Cài đặt dependencies:
   ```bash
   npm install
   ```
2. Tạo file `.env` từ `.env.example` (nếu chưa có):
   ```bash
   cp .env.example .env
   ```
3. Khởi chạy server:
   ```bash
   npm run dev
   ```
   Hoặc chạy production:
   ```bash
   npm start
   ```
4. Mở trình duyệt tại: `http://localhost:3000`

Database SQLite (`./data/app.sqlite`) và dữ liệu seed sẽ được tự động khởi tạo khi chạy lần đầu.

## Tài khoản demo (Local)

| Username | Email | Password | Role |
|---|---|---|---|
| `admin1` | `admin1@gmail.com` | `123456` | `ADMIN` |
| `user1` | `user1@gmail.com` | `123456` | `USER` |

> Lưu ý: Không sử dụng mật khẩu demo trên môi trường production. Hãy đổi `SESSION_SECRET` và đặt `NODE_ENV=production` khi deploy.
