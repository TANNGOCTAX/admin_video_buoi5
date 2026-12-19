# 09 — Implementation Plan

Triển khai theo từng phase. Sau mỗi phase, chạy thử và sửa lỗi trước khi tiếp tục.

## Phase 1 — Project foundation
- Tạo cấu trúc thư mục.
- Cấu hình Node.js, Express và static frontend.
- Tạo SQLite connection.
- Tạo schema và seed demo accounts.
- Tạo health endpoint.
**Done khi:** server chạy, database tạo được, seed accounts không trùng.

## Phase 2 — Authentication
- Register, login, logout, me.
- bcrypt và session.
- Middleware auth và role.
- Login/Register/Forgot Password UI.
**Done khi:** login đúng role, user không truy cập được API admin.

## Phase 3 — Admin layout
- Sidebar, topbar, breadcrumb.
- Responsive layout.
- Component thông báo, modal, loading, empty state.
**Done khi:** các trang dùng chung layout thống nhất.

## Phase 4 — Video management
- Video list API.
- Search/filter/sort/pagination.
- Create/edit/delete.
- Thumbnail/video upload.
**Done khi:** CRUD hoạt động và file lưu đúng thư mục.

## Phase 5 — Categories and users
- CRUD category.
- Users list và cập nhật role/status.
- Kiểm soát quyền admin.
**Done khi:** thao tác quản trị có validate và phân quyền.

## Phase 6 — Dashboard
- KPI summary.
- Top 10 video bar chart.
- Views over time line chart.
- Period selector.
**Done khi:** chart lấy dữ liệu thật từ SQLite và hiển thị empty state hợp lý.

## Phase 7 — QA and hardening
- Responsive test.
- Validate và xử lý lỗi.
- Rate limit, Helmet, CSRF/session review.
- Kiểm tra upload và quyền truy cập.
- Kiểm tra backup database/uploads.
**Done khi:** hoàn thành checklist security và acceptance criteria.

## Gợi ý cách yêu cầu AI
Không yêu cầu AI tạo toàn bộ ứng dụng trong một lần. Mỗi lần:
1. Chỉ định phase.
2. Yêu cầu liệt kê file sẽ tạo/sửa.
3. Yêu cầu code đầy đủ cho phase đó.
4. Yêu cầu hướng dẫn chạy và test.
5. Không được xóa hoặc viết lại phần đang chạy nếu không cần thiết.
