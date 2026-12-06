# TV1 · Nền tảng, Đăng nhập, Quản trị

Bạn dựng nền móng cho cả nhóm. **TV1-01 đến TV1-04 là việc 4 người còn lại đang chờ**, nên làm trước và merge sớm nhất có thể. Sau đó làm các module quản trị, dashboard và các bộ test xuyên suốt.

- **Sở hữu:** docker-compose.yml, CI, backend/src/{main.ts, config, common, database/migrations (bản đầu)}, module auth, users, catalog, audit; frontend/src/{api/client.ts, auth, layouts, components, shared, routes.tsx}, features/{auth, admin, dashboard}.
- **Bảng:** users, refresh_tokens, specialties, services, icd10, audit_logs, daily_counters.
- **Cung cấp cho cả nhóm:** khung dự án, migration, guard, OwnershipService, CounterService, AuthContext, layout.
- **Cần từ người khác:** API reports/revenue (TV3), reports/top-diseases (TV4), inventory/alerts (TV5) cho dashboard.

## P0 · Bắt buộc

- ☐ **TV1-01 · Khởi tạo repo và khung dự án** (làm đầu tiên, cả nhóm đang chờ)

Tạo repo theo cấu trúc ở mục 4. Backend: NestJS 10, TypeORM, PostgreSQL 16 (bật extension unaccent), ValidationPipe toàn cục (whitelist, transform), prefix /api, Swagger ở /api/docs, endpoint GET /api/health. Frontend: Vite + React 18 + TypeScript, Ant Design 5, React Query, React Router. Docker Compose 3 service (db, backend, frontend) có TZ=Asia/Ho_Chi_Minh. ESLint + Prettier cho cả hai. README ghi cách chạy.

**Xong khi:** máy mới clone về, chạy docker compose up thì mở được FE và FE gọi được /api/health.

- ☐ **TV1-02 · Entity, enum và migration đủ 20 bảng** (cung cấp cho cả nhóm)

Viết entity cho đủ 20 bảng ở mục 3.2, đặt file entity vào thư mục module của chủ sở hữu (ví dụ modules/appointments/entities/). Enum đặt ở common/enums và chép sang frontend/src/shared/types/enums.ts. Migration đầu tiên tạo đủ FK, UNIQUE, CHECK, index, gồm: partial unique index của appointments (WHERE status NOT IN ('cancelled','no_show')); appointments.start_time/end_time cho phép NULL (lượt vãng lai); CHECK (quantity_remaining >= 0); index patients(phone), patients(id_card), appointments(appointment_date, status). Transformer chuyển cột tiền NUMERIC sang number.

**Xong khi:** npm run migration:run trên DB trống chạy sạch, và cấu trúc bảng khớp mục 3.2.

- ☐ **TV1-03 · Hạ tầng dùng chung common/** (cung cấp cho cả nhóm)

JwtAuthGuard (toàn cục, bỏ qua route có @Public()), RolesGuard + @Roles(...), @CurrentUser() trả {id, role, patientId?}. AppError + error-codes.ts + HttpExceptionFilter trả {code, message}. OwnershipService.assertPatientAccess(user, patientId): role patient mà patientId khác hồ sơ của mình thì ném 403. CounterService.next(key, date, manager?) dùng INSERT … ON CONFLICT DO UPDATE SET value = value + 1 RETURNING value trên daily_counters. PaginationDto, DateRangeDto. Viết một đoạn README ngắn hướng dẫn dùng các thành phần này.

**Xong khi:** có unit test cho CounterService (gọi 50 lần song song ra 50 số khác nhau) và OwnershipService.

- ☐ **TV1-04 · Đăng nhập và khung FE** (cung cấp cho cả nhóm)

BE: POST auth/login, POST auth/refresh (xoay vòng token: refresh token cũ bị thu hồi, cấp token mới; lưu hash trong refresh_tokens), POST auth/logout, GET auth/me. bcrypt cost 10, access token 15 phút, refresh token 7 ngày (NFR-04). Tài khoản is_active = false không đăng nhập được. FE: api/client.ts (axios, gắn token, gặp 401 thì tự refresh rồi gọi lại), AuthContext, ProtectedRoute theo vai trò, LoginPage, StaffLayout (menu trái theo role), PatientLayout (menu trên), các component chung StatusTag, MoneyText, PageHeader, PrintLayout. Khai báo sẵn route rỗng cho mọi trang ở mục 4.3 để mọi người chỉ việc điền trang.

**Xong khi:** đăng nhập được bằng 5 vai trò, mỗi vai trò thấy đúng menu của mình; access token hết hạn thì tự refresh; logout xong thì refresh token cũ không dùng được nữa.

- ☐ **TV1-05 · Seed nền và trình chạy seed**

database/seeds/run-seeds.ts chạy lần lượt các file seed theo tên, có lệnh npm run seed và npm run db:reset (xóa DB, migrate, seed). Seed của bạn: tài khoản ở mục 6.2 (admin, lễ tân, dược sĩ, 20 tài khoản bác sĩ bs01–bs20, 10 tài khoản bệnh nhân bn01–bn10), 8 chuyên khoa, dịch vụ (mỗi chuyên khoa 1 dịch vụ loại consultation + 5 dịch vụ xét nghiệm/chẩn đoán hình ảnh), 300–500 mã ICD-10 thông dụng (từ file CSV). TV2–TV5 sẽ thêm file seed cho bảng của họ vào cùng thư mục.

**Xong khi:** npm run db:reset chạy sạch và đăng nhập được bằng mọi tài khoản demo.

- ☐ **TV1-06 · Quản lý tài khoản nhân viên**

GET/POST/PATCH users (admin): tạo tài khoản lễ tân, bác sĩ, dược sĩ, admin; sửa thông tin; khóa hoặc mở khóa (is_active); đặt lại mật khẩu. Không tạo tài khoản patient ở đây (do TV3 làm ở trang đăng ký). FE: AdminPage dạng tab, tab Tài khoản (bảng có lọc theo role, form tạo/sửa trong Drawer). Chừa sẵn một tab "Lịch làm việc" để gắn component DoctorScheduleTab của TV2.

**Xong khi:** admin tạo được tài khoản mới và tài khoản đó đăng nhập được; tài khoản bị khóa thì không đăng nhập được.

- ☐ **TV1-07 · Danh mục chuyên khoa, dịch vụ, ICD-10**

GET specialties, GET services công khai (có lọc ?specialtyId=&type=); POST/PATCH chỉ admin, không xóa cứng (BR-17). GET icd10?q= tìm theo mã hoặc tên (bỏ dấu), trả tối đa 20 kết quả. FE: tab Chuyên khoa, tab Dịch vụ (giá, loại, có được BHYT chi trả hay không) trong AdminPage.

**Xong khi:** đổi giá dịch vụ trên giao diện thì API trả giá mới; gõ "viem hong" tìm ra mã ICD có chữ "Viêm họng".

- ☐ **TV1-08 · CI trên GitHub Actions**

Workflow chạy khi có PR: cài đặt, lint, unit test BE (Jest), build FE. Bật bảo vệ nhánh main: bắt buộc PR, 1 người review, CI xanh.

**Xong khi:** một PR cố ý làm hỏng test thì không merge được.

- ☐ **TV1-09 · Bộ test phân quyền (e2e)**

Dùng Supertest và DB test. Với mỗi nhóm endpoint ở mục 3.3, gọi bằng từng vai trò không được phép và kiểm tra nhận 403; không có token thì nhận 401. Làm khi các module đã có API.

**Xong khi:** test chạy trong CI và phủ đủ các endpoint P0 (NFR-05).

## P1 · Nên có

- ☐ **TV1-10 · Ghi audit log**

Decorator @Audit('FINALIZE_RECORD') + AuditInterceptor ghi user_id, action, entity, entity_id, dữ liệu trước/sau (JSONB), ip. Gắn cho các thao tác: chốt bệnh án, thanh toán, hủy hóa đơn, phát thuốc, nhập kho, khóa tài khoản (báo người sở hữu controller gắn decorator, hoặc tự gắn qua PR).

**Xong khi:** sau khi chạy kịch bản demo, bảng audit_logs có đủ các bản ghi tương ứng.

- ☐ **TV1-11 · Dashboard admin**

DashboardPage: ô chọn khoảng ngày; biểu đồ cột doanh thu theo ngày (reports/revenue của TV3); bảng top 10 bệnh (reports/top-diseases của TV4); thẻ cảnh báo kho (inventory/alerts của TV5). Dùng @ant-design/charts hoặc recharts. API nào chưa có thì hiển thị dữ liệu giả.

**Xong khi:** số liệu trên dashboard khớp với dữ liệu seed (tự tính tay đối chiếu một ngày).

- ☐ **TV1-12 · Seed dữ liệu lớn và đo hiệu năng**

File seed 99-bulk.ts (chạy riêng bằng npm run seed:bulk) sinh 10.000 bệnh nhân và 3 tháng lịch sử khám đã thanh toán, gọi các service của TV2–TV5 để đúng quy tắc. Script k6 trong docs/k6/ cho NFR-01 (tìm bệnh nhân), NFR-02 (30 người dùng đồng thời), NFR-03 (20 request đặt cùng một slot). Thêm index nếu chậm.

**Xong khi:** có kết quả k6 đạt ngưỡng ở mục 3.6.

## P2 · Nếu còn thời gian

- ☐ **TV1-13 · Màn xem audit log**

GET audit-logs?entity=&from=&to= (admin) và tab Audit log trong AdminPage, lọc theo thời gian, người dùng, loại thao tác; xem chi tiết trước/sau.

## Tài liệu báo cáo đi kèm phần của bạn

Use case diagram tổng quát; ERD; component diagram và deployment diagram; sequence "Đăng nhập + refresh token"; đặc tả UC Đăng nhập, Quản lý tài khoản, Quản lý danh mục; kế hoạch kiểm thử; ghép báo cáo cuối.