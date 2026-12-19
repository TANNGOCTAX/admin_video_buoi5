# 05 — UI/UX Specification

## 1. Phong cách
- Light mode, nền trắng.
- Giao diện quản trị hiện đại, gọn gàng, chuyên nghiệp.
- Màu nền chính: `#FFFFFF`; nền phụ: `#F7F8FA`.
- Text chính: `#1F2937`; text phụ: `#6B7280`.
- Primary: `#2563EB`; success: `#16A34A`; danger: `#DC2626`; border: `#E5E7EB`.
- Font đề xuất: Inter hoặc system font stack.
- Bo góc 10–14px, shadow nhẹ, khoảng trắng thoáng.
- Không lạm dụng gradient, animation hoặc màu sắc rực rỡ.

## 2. Admin layout
- Sidebar trái: logo/tên Video Admin, Dashboard, Videos, Categories, Users.
- Topbar: breadcrumb/page title, search nếu cần, avatar/menu tài khoản.
- Main content: max-width phù hợp, padding 24px desktop.
- Sidebar thu gọn hoặc chuyển thành drawer trên mobile.

## 3. Dashboard
Hàng KPI cards:
1. Total Videos
2. Total Views
3. Storage Used

Mỗi card có icon đơn giản, số liệu lớn, nhãn rõ ràng. Không tự tạo số liệu giả; khi database trống hiển thị 0.

Charts:
- Top 10 Videos: bar chart.
- Views Over Time: line chart với segmented selector 7 Days / 30 Days / 12 Months.
- Tooltip có tiêu đề và định dạng số dễ đọc.
- Có loading skeleton và empty state.

## 4. Video list
- Page title: Videos; mô tả ngắn.
- Nút `Add Video` nổi bật.
- Search input, category filter, status filter.
- Table columns: ID, Thumbnail, Title, Views, Actions.
- Thumbnail tỷ lệ 16:9, kích thước hiển thị nhất quán.
- Actions: Edit (secondary), Delete (danger).
- Delete mở confirmation modal.
- Pagination và số lượng bản ghi.
- Trên mobile, bảng có thể cuộn ngang hoặc chuyển thành card list.

## 5. Auth pages
Login, Register, Forgot Password dùng layout tập trung:
- Logo/tên ứng dụng.
- Form card nền trắng.
- Input label rõ, trạng thái focus.
- Validation inline.
- Link chuyển qua lại giữa Login/Register/Forgot Password.
- Không hiển thị password mặc định.

## 6. Accessibility
- Dùng label gắn đúng input.
- Tất cả thao tác thực hiện được bằng bàn phím.
- Focus ring dễ nhìn.
- Contrast đủ tốt.
- Ảnh có alt text; nút icon có accessible label.
- Không chỉ dùng màu để truyền đạt trạng thái.

## 7. Responsive breakpoints
- Desktop: >= 1200px.
- Tablet: 768–1199px.
- Mobile: < 768px.
