# E2E test (Supertest + PostgreSQL thật)

Thư mục này chứa các bộ test tích hợp dùng PostgreSQL thật (không mock):

| File                             | Nội dung                                                                                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `rbac-p0.e2e-spec.ts`            | TV1-09 – ma trận RBAC: endpoint P0 đang có API trả **401** khi thiếu/sai token, **403** với vai trò không được phép, và **403** khi bệnh nhân A đọc dữ liệu của bệnh nhân B (BR-16 / NFR-05). |
| `inventory-dispense.e2e-spec.ts` | TV5-03 / TV5-05 – cấp phát thuốc FEFO trên PostgreSQL: chặn hóa đơn chưa thanh toán (409 `INVOICE_NOT_PAID`) và chỉ 1 request thắng khi 2 request đồng thời cùng cấp phát một đơn. |

Cấu hình Jest nằm ở `test/jest-e2e.json` (`testRegex: .e2e-spec.ts$`, `testTimeout: 60000`).

## 1. Chuẩn bị DB test

Luôn dùng **database riêng** cho test, không trỏ vào DB dùng chung:

```powershell
# ví dụ với docker
docker run --name hospital-test-db -e POSTGRES_DB=hospital_test -e POSTGRES_USER=hospital `
  -e POSTGRES_PASSWORD=hospital_secret -e TZ=Asia/Ho_Chi_Minh -p 5433:5432 -d postgres:16
```

Biến môi trường cần cho lần chạy test (`backend/.env` hoặc export trực tiếp):

```
DB_HOST=localhost
DB_PORT=5433            # đúng cổng của DB test
DB_USERNAME=hospital
DB_PASSWORD=hospital_secret
DB_NAME=hospital_test
JWT_ACCESS_SECRET=ci_access_secret_change_me
JWT_REFRESH_SECRET=ci_refresh_secret_change_me
```

## 2. Chạy test

```powershell
# Repo dùng npm workspaces -> cài dependency 1 lần tại root (lockfile duy nhất ở root)
npm install

cd backend
npm run migration:run       # tạo schema (spec cũng gọi runMigrations() nên có thể bỏ qua)
npm run seed                # (tùy chọn) dữ liệu demo; các spec tự tạo dữ liệu riêng
npm run test:e2e            # chạy toàn bộ *.e2e-spec.ts
```

Chỉ chạy một bộ:

```powershell
npx jest --config test/jest-e2e.json rbac-p0
npx jest --config test/jest-e2e.json inventory-dispense
```

## 3. Nguyên tắc dữ liệu

- Mỗi spec **tự tạo** dữ liệu cần thiết (chuyên khoa, user, bác sĩ, bệnh nhân, thuốc, lô, hóa đơn…) với UUID ngẫu nhiên và hậu tố duy nhất theo lần chạy, nên **không phụ thuộc `npm run seed`** và chạy lại nhiều lần không bị trùng UNIQUE.
- `afterAll` xóa dữ liệu theo đúng thứ tự khóa ngoại, chỉ tác động lên các bản ghi do test tạo.
- Token được ký trực tiếp bằng `JwtService` của app (không đi qua luồng login) để test RBAC không phụ thuộc mật khẩu seed.

## 4. Phạm vi RBAC hiện tại

Ma trận trong `rbac-p0.e2e-spec.ts` chỉ liệt kê endpoint **đã có controller/service** (theo docs/tv1.md: “Làm khi các module đã có API”). Các endpoint đã đặc tả trong `docs/thiet-ke.md` nhưng chưa triển khai sẽ trả 404 nên chưa đưa vào ma trận:

- Catalog: `POST/PATCH /api/specialties`, `POST/PATCH /api/services`
- TV4: `POST/GET/PATCH /api/medical-records...`, `PUT /api/medical-records/:id/prescription`, `GET /api/prescriptions`, `GET /api/prescriptions/:id`

Khi các module trên merge, bổ sung lại vào `PROTECTED_ENDPOINTS` (và thêm test ownership tương ứng) là bộ test tự phủ thêm.

## 5. CI

`.github/workflows/ci.yml` (job `backend`) dựng service `postgres:16` với DB `hospital_test`, sau đó chạy: `npm ci` (tại **root** workspace) → `npm run lint` → `npm run test` → `npm run migration:run` → `npm run seed` → `npm run test:e2e`.

> Lưu ý: repo là monorepo **npm workspaces** (`root package.json` khai báo `workspaces: [backend, frontend]`). npm luôn đọc `package-lock.json` ở **root workspace** kể cả khi `cd backend` rồi chạy npm, nên khi thêm/bớt dependency phải cập nhật lockfile tại root (`npm install` ở root rồi commit `package-lock.json`). `backend/package-lock.json` và `frontend/package-lock.json` chỉ còn dùng cho Docker build (build context riêng của từng service).
