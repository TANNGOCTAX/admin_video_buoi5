# 10 — Master Prompt for Vibe Coding

Bạn là Senior Full-stack JavaScript Developer. Hãy xây dựng ứng dụng **Video Admin** dựa trên toàn bộ tài liệu đặc tả trong thư mục này.

## Ràng buộc bắt buộc
1. Frontend chỉ sử dụng HTML5, CSS3 và Vanilla JavaScript.
2. Không dùng React, Vue, Angular, TypeScript, Bootstrap hoặc Tailwind.
3. Backend sử dụng Node.js + Express (JavaScript) vì browser không thể truy cập SQLite trực tiếp một cách an toàn.
4. Database SQLite.
5. Giao diện light mode, nền trắng, hiện đại, tối giản, responsive.
6. Dùng Chart.js cho biểu đồ.
7. Mật khẩu phải hash bằng bcrypt; không lưu plain text.
8. Backend phải kiểm tra authentication và authorization cho mọi API cần bảo vệ.
9. Tài khoản register công khai luôn có role USER.
10. Không hard-code số liệu dashboard; dữ liệu phải lấy từ SQLite.

## Tính năng phải có
- Login, Register, Forgot Password.
- Dashboard: tổng video, tổng views, storage; top 10 videos bar chart; views over time line chart.
- Video list: ID, title, thumbnail, views, Edit, Delete.
- CRUD video, upload thumbnail/video.
- CRUD categories.
- Quản lý users.
- Roles ADMIN và USER.

## Tài khoản seed
- admin1 / admin1@gmail.com / 123456 / ADMIN
- user1 / user1@gmail.com / 123456 / USER

Chỉ dùng password 123456 cho local demo. Hash bằng bcrypt trước khi lưu.

## Quy trình làm việc
- Trước tiên đọc toàn bộ file Markdown đặc tả.
- Bắt đầu bằng Phase 1 trong `09-IMPLEMENTATION-PLAN.md`.
- Không triển khai phase tiếp theo cho đến khi phase hiện tại chạy được.
- Tạo code hoàn chỉnh, không chỉ pseudo-code.
- Sau mỗi phase, cung cấp lệnh cài đặt/chạy và checklist test.
- Nếu có mâu thuẫn, ưu tiên yêu cầu bảo mật và kiến trúc trong tài liệu.
- Không tự ý thêm framework frontend.
- Giữ code dễ đọc, chia module hợp lý, đặt tên nhất quán.

## Lệnh khởi chạy mong muốn
```bash
npm install
npm run dev
```
Ứng dụng local dự kiến chạy tại `http://localhost:3000`.
