# 06 — Pages and User Flows

## 1. Login
Fields:
- Username hoặc Email
- Password
- Remember me (chỉ bật nếu đã thiết kế session lifetime phù hợp)
- Button Login
- Link Forgot Password
- Link Create Account

Flow:
1. Validate required fields.
2. POST `/api/auth/login`.
3. Nếu thành công, lấy user role.
4. ADMIN chuyển `/dashboard`; USER chuyển `/profile` hoặc trang videos public.
5. Nếu lỗi, hiển thị thông báo chung, không tiết lộ username/email có tồn tại hay không.

## 2. Register
Fields:
- Username
- Email
- Password
- Confirm Password

Flow:
1. Validate định dạng email, độ dài password, confirm password.
2. POST `/api/auth/register`.
3. Backend luôn gán role USER.
4. Thành công chuyển Login hoặc tự đăng nhập theo chính sách session.

## 3. Forgot Password
Fields:
- Email
- Button Send Reset Link

Flow:
1. Người dùng nhập email.
2. Backend trả thông báo chung dù email có tồn tại hay không.
3. Tạo token ngẫu nhiên, lưu hash token và thời hạn.
4. Production: gửi link qua email.
5. Local demo: log reset URL ở terminal server, không hiển thị token trong response public.
6. Trang reset password nhận token và cho nhập password mới.

## 4. Dashboard
1. Kiểm tra session.
2. Kiểm tra role ADMIN.
3. Gọi song song summary, top videos và views series.
4. Render KPI và Chart.js.
5. Khi đổi period, gọi lại endpoint views và cập nhật line chart.

## 5. Video list
1. Kiểm tra ADMIN.
2. Gọi GET `/api/videos` với page, limit, search, filters.
3. Render table.
4. Edit mở form và nạp dữ liệu theo ID.
5. Delete mở modal xác nhận.
6. Xóa thành công thì tải lại danh sách và cập nhật số liệu.

## 6. Video form
- Dùng chung form cho Create và Edit.
- Validate title, category, status.
- Preview thumbnail trước khi submit.
- Kiểm tra loại file và dung lượng ở client; backend phải kiểm tra lại.
- Khi edit mà không chọn file mới, giữ file cũ.
- Hiển thị lỗi cạnh trường tương ứng.

## 7. Users và Categories
- Users: search, pagination, thay đổi role/status; thao tác nhạy cảm cần confirm.
- Categories: CRUD, không xóa category đang được video sử dụng nếu chưa xử lý liên kết.

## 8. Navigation
- ADMIN: Dashboard, Videos, Categories, Users, Profile, Logout.
- USER: Profile, Videos (nếu bật quyền xem), Logout.
- Backend là nguồn quyết định quyền cuối cùng.
