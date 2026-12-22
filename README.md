# IT3180 - Hệ thống Quản lý Khám Chữa Bệnh

Bài tập lớn học phần **IT3180 -- Nhập môn Công nghệ Phần mềm** (Đại học Bách khoa Hà Nội).  
Hệ thống số hóa trọn vẹn quy trình khám chữa bệnh ngoại trú: **Đặt lịch / Walk-in → Tiếp đón & Check-in hàng chờ → Khám lâm sàng, Sinh hiệu, ICD-10, Cận lâm sàng & Kê đơn → Chốt bệnh án & Tính viện phí BHYT → Thu ngân → Cấp phát thuốc FEFO & Báo cáo quản trị**.

---

## 1. Công nghệ sử dụng

| Thành phần | Công nghệ chính |
| --- | --- |
| **Backend** | NestJS 10, TypeScript 5.7, TypeORM 0.3, PostgreSQL 16 (`unaccent`), JWT (Access + Refresh Token Rotation), `bcryptjs`, Swagger (`/api/docs`) |
| **Frontend** | React 18, TypeScript 5.7, Vite 5, Ant Design 5 (`vi_VN`), TanStack React Query 5, React Router 6, Axios, Recharts, Day.js |
| **Hạ tầng & CI** | Docker Compose (`db` + `backend` + `frontend`/Nginx), GitHub Actions CI, múi giờ `Asia/Ho_Chi_Minh` |
| **Kiểm thử** | Jest + Supertest (Unit & E2E Tests), Grafana k6 (kiểm thử hiệu năng NFR-01..03), ESLint + Prettier |

---

## 2. Phân hệ chức năng & 5 vai trò người dùng

| Phân hệ | Vai trò chính | Chức năng tiêu biểu |
| --- | --- | --- |
| **Nền tảng, Xác thực, Quản trị & Dashboard** | `Admin` | Đăng nhập JWT + Refresh Rotation, RBAC 5 vai trò, quản trị tài khoản/chuyên khoa/dịch vụ/bác sĩ, Audit Log, Dashboard doanh thu -- top bệnh -- top thuốc -- cảnh báo kho |
| **Lịch làm việc, Đặt lịch, Check-in & Hàng chờ** | `Patient`, `Receptionist`, `Admin` | Cấu hình lịch bác sĩ, sinh slot trống, đặt lịch online chống trùng slot (partial unique index), tiếp nhận walk-in, xác nhận, check-in cấp số thứ tự tự động theo ngày, no-show |
| **Hồ sơ bệnh nhân, BHYT, Viện phí & Lịch sử khám** | `Receptionist`, `Patient`, `Admin` | Quản lý hồ sơ bệnh nhân & thẻ BHYT (0%/80%/95%/100%), tìm kiếm tiếng Việt không dấu (`unaccent`), tự đăng ký & liên kết hồ sơ, tính viện phí BHYT, thu tiền mặt/chuyển khoản, hủy & in hóa đơn, xem lịch sử khám |
| **Khám bệnh, Sinh hiệu, ICD-10, Kê đơn & Chốt bệnh án** | `Doctor` | Hàng chờ khám bác sĩ, ghi nhận sinh hiệu & tự tính BMI, chẩn đoán mã ICD-10, chỉ định & nhập kết quả cận lâm sàng, kê đơn nháp có cảnh báo tồn kho, chốt bệnh án nguyên tử (tự phát hành đơn thuốc & hóa đơn), báo cáo top bệnh |
| **Danh mục thuốc, Nhập lô, Cấp phát FEFO & Cảnh báo kho** | `Pharmacist` | Quản lý danh mục thuốc, nhập kho theo lô & hạn sử dụng, cấp phát thuốc tự động theo thuật toán **FEFO** (*First Expired, First Out*), in đơn thuốc, cảnh báo tồn kho thấp & cận hạn (< 90 ngày), báo cáo top thuốc |

---

## 3. Cấu trúc thư mục

```text
.
├── .github/workflows/ci.yml      # GitHub Actions: lint + unit test + migration + seed + E2E + FE build
├── docker-compose.yml            # postgres:16 (unaccent) + backend (3000) + frontend nginx (8080)
├── docker/db/init/01-extensions.sql
├── .env.example                  # Mẫu biến môi trường (copy thành .env)
├── package.json                  # npm workspaces: backend, frontend
├── docs/
│   ├── thiet-ke.md               # Tài liệu thiết kế tổng thể & quy ước nghiệp vụ
│   ├── tv1.md & TV2..TV5         # Đặc tả chi tiết từng phân hệ thành viên
│   └── k6/                       # Kịch bản kiểm thử tải k6 (NFR-01, NFR-02, NFR-03)
├── backend/
│   ├── src/
│   │   ├── main.ts               # Prefix /api, ValidationPipe, Swagger, AllExceptionsFilter
│   │   ├── app.module.ts         # ConfigModule + TypeORM + 12 module nghiệp vụ
│   │   ├── common/               # Decorators (@Public, @Roles, @Audit), Guards, AppError, Enums, Counter/Ownership
│   │   ├── config/               # Cấu hình biến môi trường & Swagger
│   │   ├── database/
│   │   │   ├── migrations/       # 1733000000000-InitSchema.ts (20 bảng vật lý)
│   │   │   └── seeds/            # 01-users..05-medicines, 99-bulk.ts, data/icd10.csv
│   │   ├── health/               # GET /api/health
│   │   └── modules/              # auth, users, catalog, doctors, patients, appointments,
│   │                             # medical-records, prescriptions, medicines, inventory, invoices, audit
│   └── test/                     # Kiểm thử E2E (rbac-p0.e2e-spec.ts, inventory-dispense.e2e-spec.ts)
└── frontend/
    └── src/
        ├── App.tsx & routes.tsx  # Định tuyến & bảo vệ theo vai trò (ProtectedRoute)
        ├── auth/                 # AuthProvider & AuthContext
        ├── layouts/              # StaffLayout & PatientLayout
        ├── components/           # PageHeader, StatusTag, MoneyText, PrintLayout
        ├── features/             # admin, appointments, auth, billing, dashboard,
        │                         # doctors, examination, patients, pharmacy, portal
        └── shared/               # Axios http client, 15 module API, types/enums, utils
```

---

## 4. Yêu cầu môi trường & Biến môi trường

- Node.js >= 20, npm >= 10
- Docker Desktop (Docker Compose v2)

```bash
cp .env.example .env
```

| Biến | Ý nghĩa | Mặc định |
| --- | --- | --- |
| `TZ` | Múi giờ dùng chung cho DB và Backend | `Asia/Ho_Chi_Minh` |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | Thông tin PostgreSQL | `hospital_db` / `hospital` / `hospital_secret` |
| `POSTGRES_PORT` / `PORT` / `FRONTEND_PORT` | Cổng publish DB / Backend / Frontend | `5432` / `3000` / `8080` |
| `DB_SYNCHRONIZE` | Tự đồng bộ entity (chỉ bật khi dev cục bộ) | `false` (compose) |
| `SWAGGER_ENABLED` | Bật/tắt Swagger UI (`/api/docs`) | `true` |
| `VITE_API_BASE_URL` | Base URL gọi API của Frontend | `/api` |

---

## 5. Hướng dẫn chạy nhanh

### Cách 1: Chạy toàn bộ bằng Docker Compose (khuyến nghị)

```bash
cp .env.example .env
docker compose up -d --build

# Chạy migration và nạp dữ liệu mẫu (5 vai trò, chuyên khoa, ICD-10, bác sĩ, thuốc)
docker compose exec backend npm run migration:run
docker compose exec backend node dist/database/seeds/run-seeds.js
```

Sau khi khởi chạy thành công:
- **Frontend:** http://localhost:8080
- **Backend API:** http://localhost:3000/api
- **Swagger UI:** http://localhost:3000/api/docs (OpenAPI JSON: `/api/docs-json`)
- **Health check:** http://localhost:3000/api/health

### Cách 2: Chạy phát triển cục bộ (hot reload)

```bash
# 1. Cài đặt dependency cho cả hai workspace
npm install

# 2. Khởi chạy PostgreSQL bằng Docker
docker compose up -d db

# 3. Chạy migration & seed dữ liệu demo
cd backend && npm run migration:run && npm run seed && cd ..

# 4. Chạy Backend (http://localhost:3000/api) và Frontend (http://localhost:5173)
npm run dev:backend
npm run dev:frontend
```

---

## 6. Tài khoản demo sau khi chạy seed

Mật khẩu mặc định của tất cả tài khoản demo: **`Demo@123`**

| Vai trò | Tên đăng nhập mẫu | Ghi chú |
| --- | --- | --- |
| `Admin` | `admin` | Quản trị hệ thống, Dashboard & Audit Log |
| `Receptionist` | `letan1`, `letan2` | Tiếp đón, Check-in, Hồ sơ bệnh nhân & Thu ngân |
| `Doctor` | `bs01` .. `bs20` | Hàng chờ khám, Phiếu khám, ICD-10, CLS & Kê đơn |
| `Pharmacist` | `duoc1`, `duoc2` | Cấp phát FEFO, Nhập lô & Cảnh báo kho thuốc |
| `Patient` | `bn01` .. `bn10` | Đặt lịch khám trực tuyến & xem lịch sử khám |

---

## 7. Scripts kiểm thử & chất lượng mã nguồn

Chạy ở thư mục gốc:

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev:backend` | Chạy Backend chế độ watch (`localhost:3000`) |
| `npm run dev:frontend` | Chạy Vite dev server (`localhost:5173`, proxy `/api`) |
| `npm run build` | Build lần lượt Backend và Frontend |
| `npm run lint` | Chạy ESLint (`--max-warnings=0`) cho cả hai package |
| `npm run format` | Format mã nguồn bằng Prettier |

Chạy trong thư mục `backend/`:

| Lệnh | Mô tả |
| --- | --- |
| `npm run test` | Chạy toàn bộ Unit Test bằng Jest |
| `npm run test:cov` | Chạy Unit Test kèm báo cáo độ phủ (coverage) |
| `npm run test:e2e` | Chạy bộ kiểm thử E2E (`rbac-p0`, `inventory-dispense`) trên PostgreSQL |
| `npm run migration:run` | Chạy TypeORM Migration (`1733000000000-InitSchema.ts`) |
| `npm run seed` / `npm run seed:bulk` | Nạp dữ liệu demo hoặc sinh dữ liệu hiệu năng (10.000 bệnh nhân) |

Chi tiết chạy kịch bản kiểm thử tải **k6** cho `NFR-01`, `NFR-02`, `NFR-03` xem tại [docs/k6/README.md](docs/k6/README.md).

---

## 8. Quy ước kỹ thuật chính

- **API prefix & lỗi chuẩn hóa:** Toàn bộ endpoint dưới `/api`, lỗi nghiệp vụ ném `AppError(code, message, httpStatus)` và trả định dạng `{ "code": "...", "message": "..." }`.
- **CSDL:** Tên bảng/cột `snake_case` (`SnakeNamingStrategy`), khóa chính `UUID`, cột tiền tệ `NUMERIC(12,0)` kèm `numericTransformer`, múi giờ `Asia/Ho_Chi_Minh`.
- **Tìm kiếm tiếng Việt không dấu:** PostgreSQL bật extension `unaccent` kèm hàm `public.f_unaccent(text)` trong `docker/db/init/01-extensions.sql`.
- **Frontend:** Dùng Ant Design 5 + TanStack React Query + React Router 6 + Axios instance `http` (`frontend/src/shared/api/http.ts`) tự động xoay vòng Refresh Token khi gặp `401`.
