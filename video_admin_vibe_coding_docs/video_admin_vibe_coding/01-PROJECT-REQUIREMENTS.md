# 01 — Project Requirements

## 1. Tên dự án
**Video Admin** — Website quản trị và theo dõi video.

## 2. Công nghệ và giới hạn
- HTML, CSS, JavaScript thuần cho toàn bộ giao diện.
- Node.js + Express làm backend JavaScript tối thiểu để xử lý API và SQLite.
- SQLite làm cơ sở dữ liệu.
- Chart.js cho biểu đồ.
- Không sử dụng framework frontend hoặc CSS framework.

## 3. Vai trò người dùng

### ADMIN
- Xem dashboard tổng quan.
- Xem, tạo, sửa, xóa video.
- Quản lý danh mục.
- Xem và quản lý tài khoản người dùng.
- Xem số liệu lượt xem và dung lượng lưu trữ.

### USER
- Đăng nhập, đăng xuất, cập nhật thông tin cá nhân.
- Xem danh sách video và chi tiết video theo quyền được cấp.
- Không được truy cập trang quản trị người dùng, danh mục hoặc các thao tác quản trị.
- Không được tạo/sửa/xóa video, trừ khi yêu cầu nghiệp vụ sau này mở quyền.

## 4. Danh sách trang
| Route | Trang | Quyền |
|---|---|---|
| `/login` | Đăng nhập | Public |
| `/register` | Đăng ký | Public |
| `/forgot-password` | Quên mật khẩu | Public |
| `/dashboard` | Dashboard | ADMIN |
| `/videos` | Danh sách video | ADMIN |
| `/videos/create` | Thêm video | ADMIN |
| `/videos/:id/edit` | Chỉnh sửa video | ADMIN |
| `/users` | Quản lý người dùng | ADMIN |
| `/categories` | Quản lý danh mục | ADMIN |
| `/profile` | Hồ sơ cá nhân | Đã đăng nhập |

## 5. Dashboard
Hiển thị các KPI:
- Tổng số video: số bản ghi video chưa bị xóa.
- Tổng lượt xem: tổng `views` của các video.
- Dung lượng storage: tổng `file_size` của các video đang tồn tại, hiển thị MB/GB.
- Có thể bổ sung số người dùng và video mới trong tháng.

Biểu đồ:
1. **Top 10 video nhiều lượt xem nhất** — biểu đồ cột; trục X là tiêu đề video rút gọn, trục Y là lượt xem.
2. **Lượt xem theo thời gian** — biểu đồ đường; cho phép chọn 7 ngày, 30 ngày, 12 tháng. Dữ liệu theo ngày hoặc theo tháng tương ứng.

## 6. List Video
Bảng danh sách gồm:
- ID
- Title
- Thumbnail
- Views
- Action: Edit, Delete

Nên bổ sung: Category, Status, Created At để quản trị thuận tiện.
Tính năng:
- Tìm kiếm theo title.
- Lọc theo category và status.
- Sắp xếp theo ngày tạo, tiêu đề, lượt xem.
- Phân trang.
- Xác nhận trước khi xóa.
- Hiển thị trạng thái loading, empty state và lỗi API.

## 7. Quản lý video
Form thêm/sửa:
- Title (bắt buộc)
- Description
- Thumbnail (upload ảnh hoặc URL)
- Video file (upload video)
- Category
- Status: DRAFT / PUBLISHED / ARCHIVED
- Duration (giây; có thể lấy từ metadata khi triển khai nâng cao)

Khi upload file, lưu file trong thư mục uploads và lưu đường dẫn tương đối cùng kích thước file vào SQLite. Không lưu nội dung file nhị phân lớn trực tiếp trong SQLite.

## 8. Xác thực
- Login bằng username hoặc email và password.
- Register bằng username, email, password, confirm password.
- Forgot Password: nhập email và tạo token đặt lại mật khẩu có thời hạn. Ở môi trường demo có thể hiển thị token trong log server; production phải gửi email qua dịch vụ email.
- Logout hủy session.
- Route admin phải được kiểm tra quyền ở backend, không chỉ ẩn nút ở frontend.

## 9. Tiêu chí nghiệm thu
- Chạy được local theo hướng dẫn trong README.
- Database được tạo tự động khi khởi động lần đầu.
- Tài khoản demo được seed idempotent (chạy nhiều lần không tạo trùng).
- Dashboard lấy số liệu từ SQLite, không hard-code.
- CRUD video hoạt động.
- Phân quyền ADMIN/USER hoạt động ở API.
- Responsive trên desktop, tablet và mobile.
- Có validate dữ liệu ở frontend và backend.
- Không lưu mật khẩu dạng plain text.
