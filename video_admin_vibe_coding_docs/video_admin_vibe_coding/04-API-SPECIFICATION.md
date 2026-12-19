# 04 — API Specification

Base URL: `/api`

Tất cả response JSON theo dạng:
```json
{ "success": true, "data": {}, "message": "OK" }
```
Lỗi:
```json
{ "success": false, "message": "Mô tả lỗi", "errors": {} }
```

## 1. Authentication
| Method | Endpoint | Access | Mô tả |
|---|---|---|---|
| POST | `/auth/register` | Public | Tạo tài khoản USER |
| POST | `/auth/login` | Public | Đăng nhập username/email |
| POST | `/auth/logout` | Auth | Hủy session |
| GET | `/auth/me` | Auth | Lấy user hiện tại |
| POST | `/auth/forgot-password` | Public | Yêu cầu reset password |
| POST | `/auth/reset-password` | Public + token | Đặt mật khẩu mới |

Login body:
```json
{ "identifier": "admin1", "password": "123456" }
```
Register body:
```json
{ "username": "newuser", "email": "newuser@example.com", "password": "StrongPass123", "confirmPassword": "StrongPass123" }
```
Không cho người dùng tự gửi role ADMIN trong API register.

## 2. Dashboard (ADMIN)
| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/dashboard/summary` | KPI tổng video, views, storage |
| GET | `/dashboard/top-videos?limit=10` | Top video |
| GET | `/dashboard/views?period=7d` | Views theo ngày |
| GET | `/dashboard/views?period=30d` | Views theo ngày |
| GET | `/dashboard/views?period=12m` | Views theo tháng |

## 3. Videos
| Method | Endpoint | Access | Mô tả |
|---|---|---|---|
| GET | `/videos` | Auth | Danh sách, phân trang, tìm kiếm |
| GET | `/videos/:id` | Auth | Chi tiết video |
| POST | `/videos` | ADMIN | Tạo video, multipart/form-data |
| PUT | `/videos/:id` | ADMIN | Cập nhật video |
| DELETE | `/videos/:id` | ADMIN | Soft delete |
| POST | `/videos/:id/view` | Auth/Public policy | Ghi nhận lượt xem |

Query list:
`?page=1&limit=10&search=keyword&categoryId=2&status=PUBLISHED&sort=views&order=desc`

## 4. Categories (ADMIN)
| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/categories` | Danh sách |
| POST | `/categories` | Tạo |
| PUT | `/categories/:id` | Cập nhật |
| DELETE | `/categories/:id` | Xóa; nếu đang được dùng thì từ chối hoặc chuyển category về NULL |

## 5. Users (ADMIN)
| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/users` | Danh sách/phân trang |
| GET | `/users/:id` | Chi tiết |
| PUT | `/users/:id` | Cập nhật tên, email, role, status |
| DELETE | `/users/:id` | Vô hiệu hóa tài khoản hoặc soft delete |

Không cho admin tự khóa/xóa chính mình nếu không có cơ chế quản trị thay thế. Không trả `password_hash` về frontend.

## 6. Validation và status code
- `200`: thành công.
- `201`: tạo thành công.
- `400`: dữ liệu không hợp lệ.
- `401`: chưa đăng nhập.
- `403`: không đủ quyền.
- `404`: không tìm thấy.
- `409`: trùng username/email hoặc xung đột dữ liệu.
- `413`: file vượt giới hạn.
- `500`: lỗi máy chủ; không trả stack trace cho client.
