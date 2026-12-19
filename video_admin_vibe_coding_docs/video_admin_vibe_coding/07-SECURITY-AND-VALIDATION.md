# 07 — Security and Validation

## Authentication
- Hash password bằng bcrypt (cost factor phù hợp, ví dụ 12).
- Không log password hoặc password hash.
- Session ID phải được rotate sau login.
- Cookie `HttpOnly`, `SameSite=Lax`; `Secure` trên HTTPS.
- Cấu hình session expiration và logout server-side.

## Authorization
- Middleware `requireAuth`.
- Middleware `requireRole('ADMIN')`.
- Mọi API quản trị phải xác minh role phía backend.
- Không tin role do client gửi lên.
- Register công khai chỉ tạo USER.

## Input validation
- Username: 3–30 ký tự, chữ/số/underscore.
- Email: validate định dạng và unique.
- Password: tối thiểu 8 ký tự khi đăng ký mới; tài khoản demo 123456 chỉ để local.
- Title: bắt buộc, giới hạn độ dài hợp lý.
- Views/file_size/duration không nhận giá trị âm.
- Status chỉ nhận enum đã định nghĩa.
- ID phải là số nguyên hợp lệ.

## Upload
- Giới hạn kích thước file qua server.
- Chỉ cho phép MIME/extension được hỗ trợ; không tin MIME từ browser một cách tuyệt đối.
- Tạo tên file ngẫu nhiên, không dùng nguyên tên file do user cung cấp.
- Chặn path traversal.
- Lưu thumbnail và video trong thư mục riêng.
- Không cho thực thi file upload.
- Khi xóa video, có chính sách dọn file an toàn, tránh xóa nhầm file đang được tham chiếu.

## Web security
- Dùng Helmet.
- Rate limit login, register và forgot-password.
- Chống CSRF nếu dùng cookie-based session (ví dụ CSRF token hoặc chiến lược same-site phù hợp).
- Escape nội dung user-generated khi render; tránh gán HTML không an toàn.
- Dùng prepared statements.
- Không trả stack trace hoặc thông tin database ra client.
- Cấu hình CORS tối thiểu; nếu frontend/backend cùng origin thì không cần mở CORS rộng.

## Password reset
- Token đủ ngẫu nhiên, chỉ lưu hash.
- Token có thời hạn, dùng một lần.
- Không tiết lộ email có đăng ký hay không.
- Sau reset, vô hiệu token và cân nhắc hủy các session hiện tại.

## Production checklist
- Đổi secret mặc định.
- HTTPS.
- Backup SQLite và uploads.
- Giám sát dung lượng storage.
- Có chính sách retention và xóa dữ liệu.
- Không dùng tài khoản demo trong production.
