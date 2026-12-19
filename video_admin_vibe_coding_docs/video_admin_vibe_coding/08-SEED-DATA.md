# 08 — Seed Data

## 1. Demo accounts

| Username | Email | Initial password | Role |
|---|---|---|---|
| admin1 | admin1@gmail.com | 123456 | ADMIN |
| user1 | user1@gmail.com | 123456 | USER |

Seed script phải hash password bằng bcrypt trước khi insert.

Pseudo-code:
```js
const bcrypt = require('bcrypt');

const accounts = [
  {
    username: 'admin1',
    email: 'admin1@gmail.com',
    password: '123456',
    role: 'ADMIN'
  },
  {
    username: 'user1',
    email: 'user1@gmail.com',
    password: '123456',
    role: 'USER'
  }
];

for (const account of accounts) {
  const passwordHash = await bcrypt.hash(account.password, 12);
  // INSERT ... ON CONFLICT(username) DO NOTHING
  // Không ghi đè password hoặc role của account đã tồn tại.
}
```
Nếu dùng CommonJS, bọc seed logic trong async function hoặc dùng phiên bản bcrypt tương thích.

## 2. Demo categories
- Education
- Entertainment
- Technology
- Marketing
- Others

## 3. Demo videos
Có thể seed 10 video mẫu với title, category, views, status, file_size và thumbnail placeholder để kiểm thử dashboard. Không được giả vờ rằng file video thật đã upload. Dùng thumbnail placeholder cục bộ hoặc ảnh mẫu được cấp phép.

## 4. Lượt xem theo thời gian
Tạo dữ liệu `video_views` mẫu trong môi trường development để biểu đồ line có dữ liệu. Gắn cờ/ghi chú rõ đây là dữ liệu demo. Không chạy seed demo analytics trên production.

## 5. Idempotency
- Seed có thể chạy nhiều lần mà không tạo tài khoản/category trùng.
- Không reset mật khẩu người dùng hiện hữu.
- Chỉ seed video và analytics mẫu khi database mới hoặc khi có cờ `SEED_DEMO_DATA=true`.
