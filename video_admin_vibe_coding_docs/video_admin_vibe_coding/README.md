# Video Admin — Vibe Coding Project

Bộ tài liệu đặc tả để xây dựng website admin quản lý video bằng HTML, CSS, JavaScript và SQLite.

## 1. Mục tiêu
Xây dựng ứng dụng quản trị video có giao diện sáng, nền trắng, responsive, gồm:
- Dashboard: tổng video, tổng lượt xem, dung lượng lưu trữ, biểu đồ top 10 video và lượt xem theo thời gian.
- Quản lý video: danh sách, tìm kiếm/lọc/phân trang, thêm, chỉnh sửa, xóa.
- Xác thực: Login, Register, Forgot Password.
- Phân quyền ADMIN và USER.
- Quản lý danh mục video và người dùng.

## 2. Lưu ý kiến trúc quan trọng
Trình duyệt không thể kết nối trực tiếp an toàn đến SQLite. Vì vậy, dù frontend chỉ dùng HTML/CSS/JavaScript thuần, ứng dụng cần một backend JavaScript chạy bằng Node.js để cung cấp API và truy cập SQLite.

**Stack đề xuất**
- Frontend: HTML5, CSS3, Vanilla JavaScript (ES6+), Fetch API.
- Backend: Node.js + Express.
- Database: SQLite, truy cập qua `better-sqlite3`.
- Biểu đồ: Chart.js.
- Upload: Multer.
- Mật khẩu: bcrypt.
- Session: express-session (lưu session trong SQLite hoặc cấu hình store phù hợp).

Không dùng React, Vue, Angular, TypeScript, Bootstrap hoặc Tailwind.

## 3. Cách dùng bộ tài liệu
Đọc theo thứ tự:
1. `01-PROJECT-REQUIREMENTS.md`
2. `02-ARCHITECTURE.md`
3. `03-DATABASE-SCHEMA.md`
4. `04-API-SPECIFICATION.md`
5. `05-UI-UX-SPECIFICATION.md`
6. `06-PAGES-AND-FLOWS.md`
7. `07-SECURITY-AND-VALIDATION.md`
8. `08-SEED-DATA.md`
9. `09-IMPLEMENTATION-PLAN.md`
10. `10-MASTER-PROMPT.md`

Có thể đưa toàn bộ thư mục cho công cụ Vibe Coding, sau đó yêu cầu triển khai từng giai đoạn theo `09-IMPLEMENTATION-PLAN.md`.

## 4. Tài khoản demo
| Username | Email | Password ban đầu | Role |
|---|---|---|---|
| admin1 | admin1@gmail.com | 123456 | ADMIN |
| user1 | user1@gmail.com | 123456 | USER |

Mật khẩu trên chỉ dùng cho môi trường local/demo. Backend phải hash mật khẩu bằng bcrypt trước khi lưu database. Không lưu mật khẩu dạng plain text.
