# Kế hoạch tổng thể và phân công – Hệ thống Quản lý Khám Chữa Bệnh

Nov 30, 2026 · @hh

## 1. Kế hoạch tổng thể

Nhóm 5 người xây dựng từ đầu một hệ thống quản lý khám bệnh ngoại trú, chạy trọn luồng **đặt lịch → tiếp đón → khám, kê đơn → thu tiền → phát thuốc → báo cáo**. Code được chia thành 5 phần việc độc lập. Mỗi người nhận một tab riêng (TV1–TV5) chứa danh sách việc cụ thể và làm lần lượt từ trên xuống. Hạn nộp cuối cùng là 20/12/2026.

### 1.1. Ba giai đoạn (theo thứ tự phụ thuộc, không theo ngày)

1. **Nền tảng** do TV1 làm trước tiên: khung dự án, migration đủ 20 bảng, đăng nhập, các guard và service dùng chung (việc TV1-01 đến TV1-04). Trong lúc chờ, TV2–TV5 làm các việc đầu tiên trong tab của mình được đánh dấu "làm được ngay": viết DTO theo mục 3 và dựng màn hình với dữ liệu giả.
2. **Module song song:** cả 5 người cùng làm module của mình. Chỗ nào cần code của người khác (bảng ở mục 5.2) thì người cung cấp **làm hàm đó đầu tiên**, còn người dùng tạm gọi bản stub cùng chữ ký hàm.
3. **Nối luồng và hoàn thiện:** chạy trọn kịch bản demo 8 bước (mục 2.1) trên một máy, sửa lỗi, làm các việc P1, rồi P2 nếu còn thời gian.

Thiết kế ở mục 3 là "hợp đồng" chung. Code phải đúng tên bảng, cột, enum, API và quy tắc BR ghi ở đó. Muốn đổi thì làm theo mục 6.

### 1.2. Cách dùng tài liệu

1. Đọc mục 1–4 và mục 6 của tab này: hiểu hệ thống làm gì, thiết kế chung, cấu trúc code, quy ước.
2. Mở tab của mình (link ở mục 5.1). Làm từng việc từ trên xuống. Việc nào đạt Definition of Done (mục 6.3) thì tích vào ô vuông.
3. Thứ tự ưu tiên: làm hết việc **P0** trước, rồi **P1**, cuối cùng **P2**. Việc có nhãn "Cung cấp cho TVx" là việc người khác đang cần, nên làm sớm.
4. Vướng mắc hoặc thấy thiết kế sai: comment ngay trên tài liệu này.

## 2. Phạm vi 3 tuần

Phạm vi có ba mức. **P0** là bắt buộc, làm trước tiên. **P1** làm sau khi P0 của mình đã chạy được. **P2** chỉ làm khi P0 và P1 đã chạy ổn, và là thứ bị cắt đầu tiên.

### 2.1. Kịch bản demo

1. **Bệnh nhân** đăng ký tài khoản, liên kết với hồ sơ qua CCCD + ngày sinh, chọn chuyên khoa → bác sĩ → ngày → slot trống rồi đặt lịch.
2. Mở hai tab và cùng đặt một slot: tab thứ hai nhận thông báo "slot đã có người đặt".
3. **Lễ tân** xác nhận lịch, check-in, hệ thống cấp số thứ tự. Lễ tân tạo thêm một lượt khám vãng lai.
4. **Bác sĩ** mở danh sách chờ, bắt đầu khám, nhập sinh hiệu (BMI tự tính), chọn mã ICD-10, kê đơn 3 thuốc rồi chốt bệnh án. Thử sửa sau khi chốt: hệ thống chặn.
5. **Lễ tân** mở hóa đơn vừa được sinh tự động (tiền khám + thuốc, trừ BHYT 80%), thu tiền mặt, in hóa đơn.
6. **Dược sĩ** thử phát thuốc cho đơn chưa thanh toán: hệ thống chặn. Phát đơn đã thanh toán: kho trừ theo lô hết hạn trước, một dòng thuốc được tách qua hai lô.
7. **Bệnh nhân** xem lịch sử khám, đơn thuốc, hóa đơn. Thử sửa id trên URL để xem dữ liệu người khác: nhận lỗi 403.
8. **Admin** xem dashboard (doanh thu, top 10 bệnh) và cảnh báo thuốc cận date hoặc sắp hết.

Bước 2, 6 và 7 là ba "điểm nhấn" khi bảo vệ: xử lý đồng thời, thuật toán FEFO, phân quyền dữ liệu. Phải chạy được trong mọi tình huống.

### 2.2. Tính năng theo mức ưu tiên

| Mức | Tính năng                                                                                | Phụ trách                     |
| --- | ---------------------------------------------------------------------------------------- | ----------------------------- |
| P0  | Đăng nhập, đăng xuất, refresh token; phân quyền 5 vai trò; kiểm tra quyền sở hữu dữ liệu | TV1                           |
| P0  | Admin quản lý tài khoản nhân viên, chuyên khoa, dịch vụ (bảng giá)                       | TV1                           |
| P0  | Lịch làm việc bác sĩ theo tuần, sinh slot 30 phút                                        | TV2                           |
| P0  | Đặt, xác nhận, hủy lịch; chống trùng slot                                                | TV2                           |
| P0  | Check-in, lượt khám vãng lai, số thứ tự, màn hàng chờ                                    | TV2                           |
| P0  | Hồ sơ bệnh nhân: tạo, sửa, tìm; đăng ký và liên kết tài khoản                            | TV3                           |
| P0  | Bệnh án: sinh hiệu, triệu chứng, chẩn đoán ICD-10, chốt và khóa                          | TV4                           |
| P0  | Kê đơn với autocomplete, cảnh báo khi không đủ tồn kho                                   | TV4                           |
| P0  | Danh mục thuốc, nhập kho theo lô, phát thuốc FEFO                                        | TV5                           |
| P0  | Sinh hóa đơn tự động khi chốt bệnh án, BHYT rút gọn, thu tiền mặt/chuyển khoản           | TV3                           |
| P0  | Portal bệnh nhân: lịch hẹn của tôi, lịch sử khám, đơn thuốc, hóa đơn                     | TV2 (lịch hẹn), TV3 (lịch sử) |
| P1  | Cảnh báo thuốc cận date và dưới mức tồn tối thiểu                                        | TV5                           |
| P1  | In hóa đơn và đơn thuốc (trang in CSS, dùng window.print())                              | TV3, TV5                      |
| P1  | Dashboard admin: doanh thu, top 10 bệnh                                                  | TV1 ghép, TV3 + TV4 làm API   |
| P1  | Ghi audit log cho thao tác quan trọng                                                    | TV1                           |
| P1  | Nút đánh dấu no-show (thủ công)                                                          | TV2                           |
| P2  | Chỉ định cận lâm sàng rút gọn (bảng service_orders đã có trong thiết kế)                 | TV4                           |
| P2  | Màn xem audit log; báo cáo lượt khám theo ngày, top thuốc                                | TV1, TV2, TV5                 |
| P2  | Cron tự động đánh no-show cuối ngày                                                      | TV2                           |

**Không làm** (chỉ ghi vào mục "Hướng phát triển" của báo cáo): thanh toán online VNPay/MoMo, SMS/Email/Zalo, đăng nhập Google, 2FA, chatbot AI, hàng chờ realtime (Socket.IO), quét QR/CCCD, PWA, đa ngôn ngữ, dark mode, Redis, lưu file lên cloud, giám sát Prometheus/Grafana, deploy lên VPS, BHYT đầy đủ, cảnh báo tương tác thuốc, đánh giá sau khám.

### 2.3. Danh sách màn hình (12 màn)

| Vai trò   | Màn hình                                                                   | Phụ trách                      |
| --------- | -------------------------------------------------------------------------- | ------------------------------ |
| Chung     | Đăng nhập / Đăng ký + liên kết hồ sơ                                       | TV1 (đăng nhập), TV3 (đăng ký) |
| Bệnh nhân | Đặt lịch (wizard 4 bước)                                                   | TV2                            |
| Bệnh nhân | Lịch hẹn của tôi                                                           | TV2                            |
| Bệnh nhân | Lịch sử khám (chi tiết bệnh án, đơn thuốc, hóa đơn)                        | TV3                            |
| Lễ tân    | Hàng chờ trong ngày (xác nhận, check-in, vãng lai, no-show)                | TV2                            |
| Lễ tân    | Hồ sơ bệnh nhân (tìm, tạo, sửa)                                            | TV3                            |
| Lễ tân    | Thu phí (danh sách hóa đơn, thanh toán, in)                                | TV3                            |
| Bác sĩ    | Danh sách chờ khám                                                         | TV4                            |
| Bác sĩ    | Phiếu khám (tab: sinh hiệu, chẩn đoán, kê đơn, lịch sử)                    | TV4                            |
| Dược sĩ   | Đơn chờ phát (phát thuốc, in đơn)                                          | TV5                            |
| Dược sĩ   | Kho (danh mục thuốc, nhập lô, tồn theo lô, cảnh báo)                       | TV5                            |
| Admin     | Quản trị (tab: tài khoản, chuyên khoa, dịch vụ, lịch làm việc) + Dashboard | TV1 (tab lịch làm việc: TV2)   |

## 3. Thiết kế hệ thống (dùng chung cho cả nhóm)

Mục này là "hợp đồng" chung của cả nhóm. Ai muốn đổi bảng, enum hay API phải báo cả nhóm và trưởng nhóm duyệt.

### 3.1. Stack chốt

| Lớp      | Chọn                                                                            | Ghi chú                                                                                                           |
| -------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Frontend | React 18 + TypeScript + Vite, Ant Design 5, React Query, React Router, axios    | Không dùng Redux, Tailwind. Trạng thái đăng nhập giữ trong Context                                                |
| Backend  | NestJS 10 + TypeORM + class-validator, @nestjs/schedule (cron)                  | Nếu đa số thành viên quen Java hơn thì đổi sang Spring Boot + JPA, nhưng phải thống nhất trước khi TV1 dựng khung |
| Database | PostgreSQL 16 và extension unaccent                                             | Migration bằng TypeORM, không dùng synchronize: true sau khi TV1 bàn giao khung                                   |
| Hạ tầng  | Docker Compose (db + be + fe), GitHub Actions chạy lint + test                  | Demo chạy trên máy, có sẵn file seed                                                                              |
| Kiểm thử | Jest (unit cho service), Supertest (API), Postman collection, k6 (đo hiệu năng) |                                                                                                                   |

### 3.2. Cơ sở dữ liệu (20 bảng)

Tiền dùng NUMERIC(12,0) (VND), thời gian dùng TIMESTAMPTZ. Enum lưu dạng varchar + CHECK constraint (không dùng CREATE TYPE). Bảng dưới đây có 18 dòng, trong đó 2 dòng gộp đôi (prescriptions + prescription_details, invoices + invoice_details) nên tổng cộng là **20 bảng vật lý**.

| Bảng                                 | Cột chính                                                                                                                                                                                                                                                                                              | Ràng buộc quan trọng                                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| users                                | id, username, password_hash, full_name, email, phone, role, is_active                                                                                                                                                                                                                                  | UNIQUE(username), UNIQUE(email)                                                                                                                         |
| **refresh_tokens**                   | id, user_id, token_hash, expires_at, revoked_at                                                                                                                                                                                                                                                        | Logout thì set revoked_at                                                                                                                               |
| specialties                          | id, name, description, is_active                                                                                                                                                                                                                                                                       |                                                                                                                                                         |
| doctors                              | id, user_id, specialty_id, license_number, bio                                                                                                                                                                                                                                                         | UNIQUE(user_id)                                                                                                                                         |
| **doctor_schedules**                 | id, doctor_id, weekday (1–7), start_time, end_time, slot_minutes (mặc định 30), is_active                                                                                                                                                                                                              | CHECK(start_time < end_time)                                                                                                                            |
| patients                             | id, patient_code, **user_id**, full_name, dob, gender, id_card, phone, address, blood_type, allergy_note, insurance_code, **insurance_rate** (0/80/95/100), **insurance_expiry**                                                                                                                       | UNIQUE(patient_code), UNIQUE(id_card), UNIQUE(user_id) nullable                                                                                         |
| **services**                         | id, code, name, type (consultation/lab/imaging), specialty_id, price, insurance_covered, is_active                                                                                                                                                                                                     | Mỗi chuyên khoa có 1 dịch vụ loại consultation làm giá khám                                                                                             |
| appointments                         | id, patient_id, doctor_id, appointment_date, **start_time, end_time, source** (online/walk_in), status, reason, queue_number, **checked_in_at, cancel_reason**, created_by                                                                                                                             | Partial unique (doctor_id, appointment_date, start_time) WHERE status NOT IN ('cancelled','no_show'); UNIQUE(doctor_id, appointment_date, queue_number) |
| **icd10**                            | code (PK), name_vi                                                                                                                                                                                                                                                                                     | Seed khoảng 300–500 mã thông dụng                                                                                                                       |
| medical_records                      | id, appointment_id, patient_id, doctor_id, sinh hiệu (giữ như cũ), symptoms, medical_history, icd10_code, diagnosis_note, conclusion, **status** (in_progress/finalized), **finalized_at**                                                                                                             | UNIQUE(appointment_id), FK icd10                                                                                                                        |
| **service_orders**                   | id, medical_record_id, service_id, unit_price, status (ordered/completed/cancelled), result_text, performed_at                                                                                                                                                                                         |                                                                                                                                                         |
| medicines                            | id, code, name, active_ingredient, unit (đơn vị nhỏ nhất), price, min_stock, **insurance_covered**, manufacturer, category, is_active                                                                                                                                                                  | UNIQUE(code)                                                                                                                                            |
| **medicine_batches**                 | id, medicine_id, batch_no, expiry_date, import_price, quantity_initial, quantity_remaining, imported_at                                                                                                                                                                                                | UNIQUE(medicine_id, batch_no); CHECK(quantity_remaining >= 0)                                                                                           |
| inventory_transactions               | id, **batch_id**, type (import/dispense/adjust), quantity, reference_type, reference_id, created_by, created_at                                                                                                                                                                                        | Chỉ được thêm, không sửa, không xóa                                                                                                                     |
| prescriptions + prescription_details | Như cũ + **status** (draft/issued/dispensed/cancelled), detail thêm **unit_price**                                                                                                                                                                                                                     | UNIQUE(medical_record_id)                                                                                                                               |
| invoices + invoice_details           | invoice: id, invoice_code, appointment_id, **status** (issued/paid/cancelled), subtotal, insurance_amount, total_amount, payment_method (cash/transfer), paid_at, cashier_id. Detail: item_type (consultation/service/medicine), ref_id, item_name, quantity, unit_price, **insurance_amount**, amount | UNIQUE(invoice_code); mỗi lượt khám có tối đa 1 hóa đơn chưa hủy                                                                                        |
| audit_logs                           | id, user_id, action, entity, entity_id, before (JSONB), after (JSONB), ip, created_at                                                                                                                                                                                                                  | Index(entity, entity_id)                                                                                                                                |
| **daily_counters**                   | date, key (vd. queue:&lt;doctor_id&gt;, patient_code), value                                                                                                                                                                                                                                           | PK(date, key). Dùng UPDATE … RETURNING để sinh số không bị trùng                                                                                        |

### 3.3. Danh sách API (46 endpoint)

Prefix /api. Mọi endpoint, trừ auth/\* và các GET danh mục công khai, đều cần JWT. Báo lỗi chung theo dạng {code, message}: 400 dữ liệu sai, 403 sai quyền, 404 không tìm thấy, **409 vi phạm trạng thái hoặc trùng**.

| Module                | Endpoint                                                                                                                                                                                                                                                                                                       | Vai trò                       |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Auth                  | POST auth/register (luôn tạo role patient) · POST auth/login · POST auth/refresh · POST auth/logout · GET auth/me                                                                                                                                                                                              | Công khai / tất cả            |
| Người dùng & danh mục | GET/POST/PATCH users · GET/POST/PATCH specialties · GET/POST/PATCH services · GET doctors?specialtyId= · POST/PATCH doctors · GET icd10?q= · GET audit-logs?entity=&from=&to=                                                                                                                                  | Admin (GET danh mục: tất cả)  |
| Lịch làm việc         | GET/PUT doctors/:id/schedules                                                                                                                                                                                                                                                                                  | Admin                         |
| Lịch hẹn              | GET appointments/available-slots?doctorId=&date= · POST appointments (online) · POST appointments/walk-in · GET appointments?date=&doctorId=&status= · GET appointments/me · PATCH appointments/:id/confirm · PATCH appointments/:id/cancel · PATCH appointments/:id/check-in · PATCH appointments/:id/no-show | BN, Lễ tân                    |
| Bệnh nhân             | GET patients?q= · GET patients/:id · POST patients · PATCH patients/:id · POST patients/link (BN liên kết tài khoản bằng CCCD + ngày sinh) · GET patients/:id/history                                                                                                                                          | Lễ tân, BS, BN (chỉ của mình) |
| Khám bệnh             | POST medical-records (từ appointment, chuyển sang in_progress) · GET medical-records/:id · PATCH medical-records/:id · POST medical-records/:id/finalize · POST medical-records/:id/service-orders · PATCH service-orders/:id/result                                                                           | BS                            |
| Đơn thuốc             | PUT medical-records/:id/prescription (lưu nháp cả đơn) · GET prescriptions?status= · GET prescriptions/:id · POST prescriptions/:id/dispense                                                                                                                                                                   | BS, Dược sĩ                   |
| Kho                   | GET/POST/PATCH medicines (GET có ?q= và trả kèm tổng tồn) · GET medicines/:id/batches · POST inventory/import · GET inventory/alerts (cận date + dưới mức tối thiểu)                                                                                                                                           | Dược sĩ (GET thuốc: cả BS)    |
| Hóa đơn               | GET invoices?status=&date= · GET invoices/:id · POST invoices/:id/pay · POST invoices/:id/cancel                                                                                                                                                                                                               | Lễ tân, BN (chỉ của mình)     |
| Báo cáo               | GET reports/visits · GET reports/revenue · GET reports/top-diseases · GET reports/top-medicines (đều nhận from, to)                                                                                                                                                                                            | Admin                         |

### 3.4. Luồng trạng thái (4 state machine)

Mỗi dòng sau đây là một mũi tên trên State Machine Diagram trong báo cáo, đồng thời là một test case kiểm thử chuyển trạng thái. Mọi chuyển đổi không có trong bảng đều trả về lỗi 409.

**Lịch hẹn**

| Từ                 | Sang        | Sự kiện / API             | Ai                | Điều kiện                                                   |
| ------------------ | ----------- | ------------------------- | ----------------- | ----------------------------------------------------------- |
| (mới)              | pending     | POST appointments         | BN                | Slot còn trống, chưa qua giờ, BN có ≤ 3 lịch đang hoạt động |
| (mới)              | checked_in  | POST appointments/walk-in | Lễ tân            | Cấp số thứ tự ngay                                          |
| pending            | confirmed   | confirm                   | Lễ tân            |                                                             |
| pending, confirmed | cancelled   | cancel                    | BN hoặc Lễ tân    | BN chỉ được hủy trước giờ khám ≥ 2 giờ                      |
| confirmed          | checked_in  | check-in                  | Lễ tân            | Đúng ngày khám. Cấp số thứ tự                               |
| confirmed          | no_show     | no-show hoặc cron 18:00   | Lễ tân / hệ thống | Đã qua giờ khám                                             |
| checked_in         | in_progress | POST medical-records      | BS                | Đúng bác sĩ của lịch hẹn                                    |
| in_progress        | completed   | finalize bệnh án          | BS                | Tự động, cùng transaction                                   |

**Bệnh án:** in_progress → finalized khi bác sĩ gọi finalize. Điều kiện: có mã ICD-10, mọi service_orders (nếu có làm P2) đã completed hoặc cancelled. Khi chốt, hệ thống làm trong **một transaction**: đơn thuốc draft → issued, lịch hẹn → completed, sinh hóa đơn issued. Sau khi đã finalized, mọi PATCH đều trả 409.

**Đơn thuốc**

| Từ     | Sang      | Sự kiện            | Ai       | Điều kiện                                      |
| ------ | --------- | ------------------ | -------- | ---------------------------------------------- |
| (mới)  | draft     | PUT …/prescription | BS       | Bệnh án đang in_progress                       |
| draft  | issued    | Chốt bệnh án       | Hệ thống | Có ít nhất 1 dòng thuốc. Đơn rỗng thì xóa      |
| issued | dispensed | dispense           | Dược sĩ  | Hóa đơn đã **paid**, đủ tồn kho các lô còn hạn |
| issued | cancelled | Hủy hóa đơn        | Lễ tân   | BN không mua thuốc tại quầy                    |

**Hóa đơn**

| Từ     | Sang      | Sự kiện      | Ai       | Điều kiện                                                                                      |
| ------ | --------- | ------------ | -------- | ---------------------------------------------------------------------------------------------- |
| (mới)  | issued    | Chốt bệnh án | Hệ thống | Gồm: tiền khám + các service_orders completed + thuốc trong đơn                                |
| issued | paid      | pay          | Lễ tân   | Số tiền khớp total_amount                                                                      |
| issued | cancelled | cancel       | Lễ tân   | Bắt buộc ghi lý do. Nếu chỉ bỏ phần thuốc thì hủy đơn thuốc và sinh lại hóa đơn không có thuốc |

Ghi rõ trong báo cáo (mục Phạm vi): "Để đơn giản hóa, hệ thống thu một lần sau khi khám. Thực tế có thể thu tiền khám khi tiếp đón và thu tiền CLS trước khi làm." Chủ động nêu trước thì hội đồng không bắt lỗi.

### 3.5. Quy tắc nghiệp vụ

| Mã    | Quy tắc                                                                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-01 | Slot dài 30 phút, sinh từ doctor_schedules của ngày đó trong tuần. Không hiển thị slot đã qua giờ hoặc đã có người đặt                                                    |
| BR-02 | Một slot của một bác sĩ chỉ có 1 lịch hẹn đang hoạt động, được đảm bảo bằng unique index trong DB                                                                         |
| BR-03 | Đặt trước tối đa 14 ngày. Mỗi BN tối đa 3 lịch pending/confirmed                                                                                                          |
| BR-04 | BN chỉ được hủy lịch trước giờ khám ít nhất 2 giờ                                                                                                                         |
| BR-05 | Số thứ tự cấp lúc check-in, tăng dần theo từng bác sĩ trong ngày, bắt đầu từ 1                                                                                            |
| BR-06 | Mã BN có dạng BN-YYYYMMDD-XXXX. Mã hóa đơn có dạng HD-YYYYMMDD-XXXX                                                                                                       |
| BR-07 | Liên kết tài khoản với hồ sơ: CCCD và ngày sinh phải khớp, hồ sơ chưa liên kết tài khoản khác. Nếu chưa có hồ sơ thì tạo mới                                              |
| BR-08 | Bệnh án đã chốt thì không sửa được. Mọi thay đổi trước khi chốt đều ghi audit log                                                                                         |
| BR-09 | BMI = cân nặng (kg) / chiều cao (m)², làm tròn 1 chữ số thập phân, do server tính                                                                                         |
| BR-10 | Thuốc quản lý theo đơn vị nhỏ nhất (viên, ống, ml). Nhập kho và kê đơn cùng một đơn vị                                                                                    |
| BR-11 | Xuất kho theo FEFO: lô có hạn sớm nhất xuất trước, bỏ qua lô đã hết hạn. Một dòng thuốc có thể lấy từ nhiều lô                                                            |
| BR-12 | Cận date: hạn dùng còn dưới 90 ngày. Sắp hết: tổng tồn các lô còn hạn thấp hơn min_stock                                                                                  |
| BR-13 | Chỉ phát thuốc khi hóa đơn của lượt khám đã thanh toán                                                                                                                    |
| BR-14 | BHYT rút gọn: thẻ còn hạn và hạng mục có insurance_covered = true thì BHYT chi trả = round(thành tiền × insurance_rate / 100) cho từng dòng. Thẻ hết hạn thì tỷ lệ bằng 0 |
| BR-15 | Đơn giá được chốt (snapshot) tại thời điểm kê đơn hoặc chỉ định. Đổi giá danh mục không ảnh hưởng hóa đơn đã phát sinh                                                    |
| BR-16 | BN chỉ xem được dữ liệu của hồ sơ mình. Lễ tân không xem được chẩn đoán và đơn thuốc. BS chỉ sửa được bệnh án của chính mình                                              |
| BR-17 | Không xóa cứng dữ liệu đã có lịch sử (thuốc, dịch vụ, bác sĩ). Chỉ đặt is_active = false                                                                                  |

### 3.6. Yêu cầu phi chức năng và tiêu chí nghiệm thu

| Mã     | Yêu cầu                                                                                                          | Cách đo                  |
| ------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------ |
| NFR-01 | Tìm bệnh nhân trên 10.000 hồ sơ: p95 < 500 ms                                                                    | k6, dùng dữ liệu seed    |
| NFR-02 | Các API còn lại: p95 < 1 giây với 30 người dùng đồng thời                                                        | k6                       |
| NFR-03 | 20 request đặt cùng một slot cùng lúc: đúng 1 request thành công, 19 request nhận 409                            | Test tích hợp / k6       |
| NFR-04 | Mật khẩu ≥ 8 ký tự, bcrypt cost 10. Access token 15 phút, refresh token 7 ngày, logout thì thu hồi refresh token | Test API                 |
| NFR-05 | Mọi endpoint dữ liệu cá nhân đều kiểm tra quyền sở hữu (truy cập chéo trả về 403)                                | Bộ test phân quyền       |
| NFR-06 | Check-in một bệnh nhân có lịch: tối đa 3 thao tác (tìm → chọn → check-in)                                        | Kịch bản UAT             |
| NFR-07 | Unit test phủ ≥ 70% các service nghiệp vụ (lịch hẹn, kho, hóa đơn, bệnh án)                                      | Jest coverage            |
| NFR-08 | Chạy trên Chrome/Edge bản mới nhất; màn nhân viên ≥ 1366×768; Portal BN dùng được ở độ rộng 375 px               | Kiểm tra thủ công        |
| NFR-09 | Cài đặt toàn bộ hệ thống bằng docker compose up trong dưới 10 phút trên máy mới                                  | Người ngoài nhóm làm thử |

**Tiêu chí nghiệm thu chức năng:** toàn bộ 8 bước của kịch bản demo (mục 2.1) chạy đúng, và mọi test case P0 đều pass.

## 4. Cấu trúc dự án

Toàn bộ dự án nằm trong một repo (monorepo) gồm backend/ và frontend/. Mỗi thư mục có một chủ sở hữu duy nhất. Chỉ chủ sở hữu sửa code trong thư mục đó; người khác cần thì gọi qua service hoặc API đã export.

### 4.1. Thư mục gốc

clinic-system/  
├── docker-compose.yml # db (postgres:16), backend, frontend \[TV1\]  
├── .env.example \[TV1\]  
├── .github/workflows/ci.yml # lint + test + build \[TV1\]  
├── README.md # cách chạy, tài khoản demo \[TV1\]  
├── docs/ # báo cáo, diagram, Postman collection, k6  
├── backend/  
└── frontend/

### 4.2. Backend (NestJS)

backend/src/  
├── main.ts # Swagger /api/docs, ValidationPipe, prefix /api \[TV1\]  
├── app.module.ts \[TV1\]  
├── config/ # biến môi trường, cấu hình TypeORM \[TV1\]  
├── database/  
│ ├── migrations/ # migration đầu tiên: TV1; sau đó ai sửa bảng nào thì thêm migration  
│ └── seeds/ # 01-users, 02-catalog, 03-doctors, 04-patients, 05-medicines, ...  
│ # mỗi người viết file seed cho bảng của mình; TV1 viết run-seeds.ts  
├── common/ \[TV1\]  
│ ├── enums/ # role, appointment-status, record-status, prescription-status, invoice-status, ...  
│ ├── guards/ # jwt-auth.guard.ts, roles.guard.ts  
│ ├── decorators/ # roles.decorator.ts, current-user.decorator.ts, audit.decorator.ts, public.decorator.ts  
│ ├── filters/ # http-exception.filter.ts -> {code, message}  
│ ├── interceptors/ # audit.interceptor.ts  
│ ├── errors/ # app-error.ts + error-codes.ts (SLOT_TAKEN, INVALID_TRANSITION, ...)  
│ ├── dto/ # pagination.dto.ts, date-range.dto.ts  
│ └── services/ # ownership.service.ts, counter.service.ts  
└── modules/  
├── auth/ # login, refresh, logout, me \[TV1\]  
├── users/ \[TV1\]  
├── catalog/ # specialties, services, icd10 \[TV1\]  
├── audit/ # audit-logs \[TV1\]  
├── doctors/ # doctors, doctor_schedules \[TV2\]  
├── appointments/ # đặt lịch, slot, check-in, hàng chờ \[TV2\]  
├── patients/ # hồ sơ BN, đăng ký (auth/register), lịch sử \[TV3\]  
├── invoices/ # hóa đơn, thanh toán, reports/revenue \[TV3\]  
├── medical-records/ # bệnh án, chốt, reports/top-diseases \[TV4\]  
├── prescriptions/ # đơn thuốc \[TV4\]  
├── medicines/ # danh mục thuốc, lô \[TV5\]  
└── inventory/ # nhập kho, cấp phát FEFO, cảnh báo \[TV5\]

**Cấu trúc bên trong một module** (ví dụ appointments/):

appointments/  
├── entities/appointment.entity.ts  
├── dto/create-appointment.dto.ts, query-appointments.dto.ts, ...  
├── appointments.controller.ts # chỉ nhận request, kiểm tra quyền, gọi service  
├── appointments.service.ts # toàn bộ logic nghiệp vụ + chuyển trạng thái  
├── appointment-state.ts # bảng chuyển trạng thái + assertTransition()  
├── appointments.module.ts # exports: \[AppointmentsService\] nếu module khác cần  
└── appointments.service.spec.ts # unit test

Quy tắc: logic nghiệp vụ chỉ nằm trong service. Hàm tính toán thuần (tính BHYT, phân bổ FEFO, sinh slot) tách thành hàm riêng không phụ thuộc DB để dễ unit test. Hàm nào được module khác gọi trong transaction thì nhận thêm tham số manager: EntityManager.

### 4.3. Frontend (React + Vite + Ant Design)

frontend/src/  
├── main.tsx, App.tsx, routes.tsx # route theo vai trò \[TV1\]  
├── api/  
│ ├── client.ts # axios + tự refresh token \[TV1\]  
│ └── &lt;module&gt;.api.ts # mỗi module một file, chủ module viết  
├── auth/ # AuthContext, ProtectedRoute, useAuth \[TV1\]  
├── layouts/ # StaffLayout (menu theo role), PatientLayout \[TV1\]  
├── components/ # dùng chung \[TV1\]  
│ ├── StatusTag.tsx # tag màu theo trạng thái  
│ ├── MoneyText.tsx # định dạng tiền VND  
│ ├── PageHeader.tsx  
│ └── PrintLayout.tsx # khung trang in (CSS @media print)  
├── shared/types/ # enums.ts, models.ts (khớp với BE) \[TV1\]  
└── features/  
├── auth/ # LoginPage \[TV1\]  
├── admin/ # AdminPage: tab Tài khoản, Chuyên khoa, Dịch vụ \[TV1\]  
├── dashboard/ # DashboardPage \[TV1\]  
├── doctors/ # DoctorScheduleTab (gắn vào AdminPage) \[TV2\]  
├── booking/ # BookingWizardPage, MyAppointmentsPage \[TV2\]  
├── reception/ # ReceptionQueuePage, WalkInModal \[TV2\]  
├── patients/ # RegisterPage, PatientsPage, PatientPicker (dùng chung) \[TV3\]  
├── billing/ # BillingPage, InvoicePrint \[TV3\]  
├── portal/ # MyHistoryPage, VisitDetailPage \[TV3\]  
├── examination/ # DoctorQueuePage, ExaminationPage (các tab) \[TV4\]  
└── pharmacy/ # DispensePage, InventoryPage, PrescriptionPrint \[TV5\]

Mỗi thư mục features/&lt;x&gt;/ tự chứa trang, component con và hook React Query của nó (useXxx.ts). Chỉ đưa vào components/ những thứ ít nhất 2 module dùng.

## 5. Phân công

### 5.1. Năm phần việc

Mỗi phần việc là một lát dọc trọn vẹn: bảng, API, màn hình, unit test và tài liệu của module đó. Gửi cho mỗi thành viên link tab của họ. Khối lượng các phần tương đương nhau; phần TV1 nên giao cho người vững backend và Git nhất.

| Mã  | Thành viên | Phần việc                                                 | Tab việc                     | Số việc (P0 / P1 / P2) | Bước demo |
| --- | ---------- | --------------------------------------------------------- | ---------------------------- | ---------------------- | --------- |
| TV1 |            | Nền tảng, đăng nhập, quản trị, dashboard                  | TV1 · Nền tảng & Quản trị    | 9 / 3 / 1              | 8         |
| TV2 |            | Lịch làm việc, đặt lịch, check-in, hàng chờ               | TV2 · Lịch hẹn & Hàng chờ    | 10 / 1 / 1             | 1, 2, 3   |
| TV3 |            | Hồ sơ bệnh nhân, đăng ký, hóa đơn, BHYT, lịch sử khám     | TV3 · Bệnh nhân & Thanh toán | 9 / 3 / 1              | 1, 5, 7   |
| TV4 |            | Bệnh án, kê đơn, chốt bệnh án                             | TV4 · Khám bệnh & Kê đơn     | 6 / 1 / 1              | 4         |
| TV5 |            | Danh mục thuốc, nhập kho theo lô, cấp phát FEFO, cảnh báo | TV5 · Dược & Kho             | 7 / 2 / 1              | 6, 8      |

TV4 có ít việc hơn nhưng việc nặng hơn: màn Phiếu khám nhiều tab và transaction chốt bệnh án nối với ba module khác.

### 5.2. Điểm nối giữa các phần việc

Các module chỉ gọi nhau qua những hàm và API dưới đây. **Bên cung cấp làm những việc này trước** và export sớm một bản stub đúng chữ ký hàm. Bên dùng code theo chữ ký đó, không chờ bản thật. Muốn đổi chữ ký thì phải báo bên dùng.

| Bên cung cấp  | Hàm / API                                                                                                                       | Bên dùng | Việc liên quan         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------- |
| TV1           | Khung dự án, entity + migration, @Roles, @CurrentUser, OwnershipService, CounterService, AuthContext, layout                    | Tất cả   | TV1-01 đến TV1-04      |
| TV1           | GET icd10?q=, GET specialties, GET services                                                                                     | TV2, TV4 | TV1-07                 |
| TV3           | PatientsService.findByUserId(userId), findOrCreate(dto, manager?), component PatientPicker                                      | TV2      | TV3-02                 |
| TV2           | GET appointments?doctorId=&date=&status=, AppointmentsService.markInProgress(id, doctorId, manager), markCompleted(id, manager) | TV4      | TV2-09                 |
| TV5           | GET medicines?q= (kèm tồn), MedicinesService.getAvailableStock(ids, manager?)                                                   | TV4      | TV5-01, TV5-02         |
| TV3           | InvoicesService.createForVisit(appointmentId, manager)                                                                          | TV4      | TV3-06                 |
| TV3           | InvoicesService.isPaid(appointmentId, manager?)                                                                                 | TV4, TV5 | TV3-07                 |
| TV4           | GET prescriptions?status=, GET prescriptions/:id, PrescriptionsService.markDispensed(id, pharmacistId, manager)                 | TV5      | TV4-05                 |
| TV4           | GET medical-records/:id, PrescriptionsService.cancel(id, manager)                                                               | TV3      | TV4-02, TV4-05         |
| TV3           | GET patients/:id/history                                                                                                        | TV4      | TV3-09                 |
| TV3, TV4, TV5 | reports/revenue, reports/top-diseases, inventory/alerts                                                                         | TV1      | TV3-12, TV4-07, TV5-08 |

Khi tất cả việc P0 đã xong, cả nhóm cùng chạy trọn 8 bước của kịch bản demo (mục 2.1) trên một máy. Mỗi lỗi phát hiện được giao cho chủ module chứa lỗi.

## 6. Quy ước code và Definition of Done

### 6.1. Quy ước code

| Chủ đề       | Quy ước                                                                                                                                                                                                                                                   |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đặt tên      | DB dùng snake_case, TypeScript dùng camelCase, class dùng PascalCase. Route số nhiều, chữ thường, nối bằng gạch ngang (/medical-records). Hành động chuyển trạng thái dùng PATCH /x/:id/&lt;động-từ&gt; hoặc POST /x/:id/&lt;động-từ&gt; đúng như mục 3.3 |
| Enum         | Khai báo một lần ở backend/src/common/enums, chép sang frontend/src/shared/types/enums.ts. Không viết chuỗi trạng thái trực tiếp trong code                                                                                                               |
| Lỗi          | Ném AppError(code, message, httpStatus). Mã lỗi khai báo trong common/errors/error-codes.ts. FE hiển thị message bằng message.error() của Ant Design                                                                                                      |
| Phân quyền   | Mọi controller có @Roles(...). Endpoint trả dữ liệu cá nhân của bệnh nhân phải gọi OwnershipService (BR-16). Endpoint công khai gắn @Public()                                                                                                             |
| Transaction  | Thao tác ghi từ 2 bảng trở lên dùng dataSource.transaction(async manager => ...). Service của module khác gọi bên trong thì truyền manager                                                                                                                |
| Tiền và ngày | Tiền là NUMERIC(12,0). TypeORM trả về chuỗi nên dùng transformer để chuyển sang number. Ngày giờ tính theo múi Asia/Ho_Chi_Minh (cấu hình TZ trong Docker)                                                                                                |
| Git          | Nhánh main chỉ nhận PR. Nhánh làm việc đặt tên feat/&lt;mã-việc&gt;-&lt;mô-tả&gt; (ví dụ feat/TV5-04-dispense-fefo). Commit theo dạng feat(inventory): ..., fix(invoices): ...                                                                            |
| Pull request | Mỗi PR ứng với một việc trong tab, tiêu đề có mã việc. Cần 1 người review và CI xanh. Cặp review: TV4 review TV5, TV3 review TV4, TV2 review TV3, TV5 review TV2, TV1 review TV1 và mọi PR đụng common/ hoặc migration                                    |
| Đổi thiết kế | Muốn thêm hoặc đổi bảng, cột, enum, API: comment vào mục 3 và báo nhóm. Nếu ảnh hưởng người khác thì phải được TV1 và người đó đồng ý. Sau đó tạo migration mới, không sửa migration cũ                                                                   |
| Dữ liệu      | Chỉ tạo dữ liệu bằng file seed (npm run seed). Không sửa tay trong DB dùng chung                                                                                                                                                                          |

### 6.2. Tài khoản demo (seed sẵn, mật khẩu chung Demo@123)

| Vai trò   | Tài khoản                       |
| --------- | ------------------------------- |
| Admin     | admin                           |
| Lễ tân    | letan1, letan2                  |
| Bác sĩ    | bs01 … bs20                     |
| Dược sĩ   | duoc1, duoc2                    |
| Bệnh nhân | bn01 … bn10 (đã liên kết hồ sơ) |

### 6.3. Definition of Done (đạt đủ mới được tích một việc là xong)

1. API đúng đường dẫn, tham số và vai trò như mục 3.3, có trong Swagger.
2. Phân quyền đúng: sai vai trò hoặc không sở hữu dữ liệu thì nhận 403. Chuyển trạng thái sai thì nhận 409.
3. Logic nghiệp vụ có unit test (không cần test CRUD đơn giản). CI xanh.
4. Màn hình gọi API thật, có trạng thái đang tải, danh sách rỗng và báo lỗi.
5. Đã merge vào main và chạy được bằng docker compose up với dữ liệu seed.
6. Phần việc đó có trong kịch bản demo thì đã tự chạy thử bước tương ứng (mục 2.1).