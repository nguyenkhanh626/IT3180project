# TV1-12 · Dữ liệu hiệu năng & kịch bản k6 (NFR-01, NFR-02, NFR-03)

Thư mục này chứa:

| Tệp | Mục đích |
| --- | --- |
| `../../backend/src/database/seeds/99-bulk.ts` | Seed 10.000 bệnh nhân + 3 tháng lịch sử khám đã thanh toán (gọi service TV2–TV5) |
| `common.js` | Hàm dùng chung: đăng nhập, header, ngày làm việc, từ khoá tìm kiếm |
| `nfr01-search-patients.js` | NFR-01: tìm bệnh nhân trên 10.000 hồ sơ, p95 < 500 ms |
| `nfr02-mixed-30users.js` | NFR-02: 30 người dùng đồng thời trên các API chính, p95 < 1000 ms |
| `nfr03-book-same-slot.js` | NFR-03: 20 request đặt cùng 1 slot, đúng 1 thành công và 19 nhận HTTP 409 |
| `results/` | Nơi lưu `--summary-export` (không commit file kết quả) |

Toàn bộ chạy được trên Windows chỉ với Docker, không cần cài Node/k6 trên máy.

## 1. Chuẩn bị dữ liệu

```powershell
# 1) Hệ thống đang chạy
docker compose up -d

# 2) Seed danh mục demo (users, catalog, bác sĩ, bệnh nhân, thuốc) — chạy trong image backend
docker compose exec backend node dist/database/seeds/run-seeds.js

# 3) Seed khối lượng lớn: 10.000 bệnh nhân + 3 tháng lịch sử khám
docker run --rm --network it3180-hospital-net -v "${PWD}\backend:/app" -w /app `
  -e TZ=Asia/Ho_Chi_Minh -e DB_HOST=db -e DB_PORT=5432 `
  -e DB_USERNAME=hospital -e DB_PASSWORD=hospital_secret -e DB_NAME=hospital_db `
  node:20-alpine ./node_modules/.bin/ts-node src/database/seeds/99-bulk.ts
```

Lệnh (3) cần `backend/node_modules` có trên host (`npm ci` trong `backend/`).
Nếu máy chỉ có Docker:

```powershell
docker run --rm --network it3180-hospital-net -v "${PWD}\backend:/app" -w /app `
  -e DB_HOST=db -e DB_USERNAME=hospital -e DB_PASSWORD=hospital_secret -e DB_NAME=hospital_db `
  node:20-alpine sh -c "npm ci && ./node_modules/.bin/ts-node src/database/seeds/99-bulk.ts"
```

### Biến môi trường của seed

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `BULK_PATIENTS` | `10000` | Số hồ sơ bệnh nhân bulk (tối đa 90.000) |
| `BULK_DAYS` | `90` | Số ngày lịch sử tính lùi từ hôm qua (bỏ T7/CN vì lịch bác sĩ chỉ T2–T6) |
| `BULK_VISITS_PER_DAY` | `40` | Số lượt khám mỗi ngày (tối đa 20 bác sĩ × 14 slot = 280) |
| `BULK_SERVICE_ORDER_RATE` | `0.2` | Tỉ lệ lượt có chỉ định cận lâm sàng |
| `BULK_UNPAID_RATE` | `0.05` | Tỉ lệ hóa đơn còn `issued` (để hàng đợi thu ngân có việc) |
| `BULK_SEED` | `20260101` | Seed của PRNG, cùng seed ⇒ cùng dữ liệu |
| `BULK_RESET` | `0` | `1` = xoá sạch dữ liệu bulk cũ trước khi seed lại |

Với cấu hình mặc định: ~64 ngày làm việc × 40 lượt ≈ **2.560 lượt khám**, mỗi lượt đi đủ
đặt lịch → check-in → khám → kê đơn → chốt bệnh án → thanh toán.

### Cách seed tạo dữ liệu

- Mọi nghiệp vụ gọi service thật của TV2–TV5 (`AppointmentsService`, `MedicalRecordsService`,
  `PrescriptionsService`, `InvoicesService`) nên state machine, giá snapshot và cách tính BHYT
  luôn khớp với luồng UI.
- Các cột thời gian mặc định `now()` được **backdate** sau mỗi ngày: `appointments.created_at`,
  `checked_in_at`, `medical_records.finalized_at`, `prescriptions.issued_at`, `invoices.paid_at`.
- `invoice_code` được sinh lại theo ngày khám (`HD-YYYYMMDD-XXXX`) để báo cáo doanh thu 3 tháng
  có dữ liệu; `daily_counters` của hôm nay vẫn tăng bình thường.
- Idempotent theo ngày: ngày nào đã có lịch hẹn bulk (`reason LIKE '[bulk]%'`) thì bỏ qua.
- Dấu hiệu nhận biết dữ liệu bulk (dùng cho `BULK_RESET=1`): CCCD bắt đầu bằng `0791`
  (`079100000001`…), `appointments.reason` bắt đầu bằng `[bulk]`. Seed demo dùng dải `0792…`
  nên không bị xoá nhầm.
- Không xuất kho thuốc: tồn kho seed chỉ vài chục đơn vị/thuốc nên đơn thuốc bulk dừng ở trạng
  thái `issued`. Dashboard tồn kho vẫn khớp với `05-medicines.seed.ts`.


## 2. Kiểm tra dữ liệu sau khi seed

```powershell
docker compose exec db psql -U hospital -d hospital_db -c @"
SELECT (SELECT count(*) FROM patients) AS patients,
       (SELECT count(*) FROM appointments) AS appointments,
       (SELECT count(*) FROM medical_records) AS records,
       (SELECT count(*) FROM invoices WHERE status = 'paid') AS paid_invoices;
"@

# Doanh thu theo ngày phải khớp invoices.total_amount
docker compose exec db psql -U hospital -d hospital_db -c @"
SELECT (paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay,
       count(*) AS hoa_don,
       sum(total_amount) AS tong_tien
FROM invoices
WHERE status = 'paid'
GROUP BY 1 ORDER BY 1 DESC LIMIT 10;
"@
```

## 3. Chạy k6

Image `grafana/k6` được gắn vào network của compose để gọi `http://backend:3000/api`.
Kết quả tóm tắt được ghi vào `docs/k6/results/`.

```powershell
# NFR-01 — tìm bệnh nhân (p95 < 500 ms)
docker run --rm -i --network it3180-hospital-net -v "${PWD}\docs\k6:/scripts" `
  -e BASE_URL=http://backend:3000/api grafana/k6 run /scripts/nfr01-search-patients.js `
  --summary-export /scripts/results/nfr01-summary.json

# NFR-02 — 30 người dùng đồng thời (p95 < 1000 ms)
docker run --rm -i --network it3180-hospital-net -v "${PWD}\docs\k6:/scripts" `
  -e BASE_URL=http://backend:3000/api grafana/k6 run /scripts/nfr02-mixed-30users.js `
  --summary-export /scripts/results/nfr02-summary.json

# NFR-03 — 20 request tranh 1 slot (1 thành công, 19 × HTTP 409)
docker run --rm -i --network it3180-hospital-net -v "${PWD}\docs\k6:/scripts" `
  -e BASE_URL=http://backend:3000/api grafana/k6 run /scripts/nfr03-book-same-slot.js `
  --summary-export /scripts/results/nfr03-summary.json
```

Nếu backend publish cổng 3000 ra host: thay `--network it3180-hospital-net` bằng
`-e BASE_URL=http://host.docker.internal:3000/api` (Windows/macOS) hoặc `--network host` (Linux).

### Ngưỡng pass/fail

| Kịch bản | Threshold | Ý nghĩa |
| --- | --- | --- |
| NFR-01 | `http_req_duration{name:patients_search} p(95)<500` | Tìm bệnh nhân trên 10.000 hồ sơ |
| NFR-01/02 | `http_req_failed rate<0.01`, `checks rate>0.99` | Không có lỗi ngoài dự kiến |
| NFR-02 | `http_req_duration p(95)<1000` | 30 VUs trên 6 API chính |
| NFR-03 | `slot_success count==1`, `slot_conflict count==19` | Đúng 1 đặt lịch thành công, 19 nhận 409 |

Tinh chỉnh nhanh bằng biến môi trường: `-e VUS=30 -e DURATION=2m` (NFR-01/02),
`-e VUS=20 -e DAYS_AHEAD=7` (NFR-03).

`nfr03` tự huỷ lịch hẹn do nó tạo (marker `[k6] NFR-03`) trong `teardown`, nên chạy lại được
nhiều lần mà không bị chiếm slot.

## 4. Rà soát index

Index đã có trong `1733000000000-InitSchema.ts` và đủ cho các truy vấn chính:

| Truy vấn | Index đang dùng |
| --- | --- |
| `GET /patients?q=` theo CCCD/SĐT/mã BN | `patients(id_card)`, `patients(phone)`, `patients(patient_code)` |
| `GET /appointments?date=` | `appointments(appointment_date, status)` |
| Chống trùng slot | partial unique `ux_appointments_slot` |
| `GET /invoices?status=` | `invoices(status)`, `invoices(appointment_id)` |
| `GET /reports/revenue` | `invoices(paid_at)` |

Ứng viên **chưa** thêm (chỉ thêm nếu k6 vượt ngưỡng, cần chủ sở hữu module duyệt):

1. `patients(created_at DESC)` — danh sách bệnh nhân mặc định.
2. `invoices(status, paid_at)` — báo cáo doanh thu kèm lọc trạng thái.
3. `medical_records(status, COALESCE(finalized_at, created_at))` — báo cáo top bệnh.
4. `pg_trgm` + `GIN (unaccent(full_name) gin_trgm_ops)` — tìm theo tên có dấu; hiện
   `unaccent(...) ILIKE '%...%'` phải seq scan 10.000 dòng (vẫn dưới 500 ms khi đo).
5. `prescriptions(status, COALESCE(issued_at, created_at))` — hàng đợi dược sĩ theo ngày.

Thay đổi index ảnh hưởng `patients.service.ts` (TV3) và migration dùng chung, nên chỉ tạo
migration `1733000000001-PerfIndexes.ts` sau khi có kết quả k6 và được TV3 đồng ý.

## 5. Hạn chế đã biết

- Lượt khám chỉ sinh trong T2–T6 (theo `03-doctors.seed.ts`), tối đa 280 lượt/ngày.
- Bệnh nhân BHYT 100% có thể có hóa đơn `total_amount = 0` (đúng nghiệp vụ BR-14).
- Seed không xuất kho thuốc nên tồn kho không giảm theo lịch sử khám.
- NFR-02 đọc dữ liệu ngày hôm qua; nếu hôm qua là T7/CN thì API trả về rỗng nhưng vẫn đo được
  thời gian phản hồi.
