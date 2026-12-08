# TV3 · Bệnh nhân & Thanh toán

Bạn phụ trách hồ sơ bệnh nhân, đăng ký tài khoản và liên kết hồ sơ, hóa đơn (gồm tính BHYT), thu tiền và trang lịch sử khám cho bệnh nhân. Đây là bước 1 (đăng ký), bước 5 và bước 7 của kịch bản demo. Kiểm tra quyền sở hữu dữ liệu (bước 7) là một trong ba "điểm nhấn" khi bảo vệ.

- **Sở hữu:** backend/src/modules/{patients, invoices}; frontend/src/features/{patients, billing, portal}; seed 04-patients.ts.
- **Bảng:** patients, invoices, invoice_details. Phải tuân thủ state machine Hóa đơn (mục 3.4), BR-06, BR-07, BR-14, BR-15, BR-16.
- **Cung cấp cho TV2:** PatientsService.findByUserId(), findOrCreate(), component PatientPicker. **Cho TV4:** InvoicesService.createForVisit(). **Cho TV5:** InvoicesService.isPaid(). **Cho TV1:** GET reports/revenue.
- **Cần từ người khác:** khung + guard + OwnershipService + CounterService (TV1); dữ liệu bệnh án và đơn thuốc (TV4) để tính hóa đơn.
- **Làm được ngay khi TV1 chưa xong khung:** hàm tính hóa đơn thuần + unit test (TV3-05), giao diện Hồ sơ bệnh nhân với dữ liệu giả.

## P0 · Bắt buộc

- ☐ **TV3-01 · API hồ sơ bệnh nhân**

POST patients, PATCH patients/:id (lễ tân); GET patients/:id (lễ tân, bác sĩ, bệnh nhân chủ sở hữu qua OwnershipService); GET patients?q=&page= (lễ tân, bác sĩ) tìm theo tên bỏ dấu (unaccent(full_name) ILIKE unaccent(:q)), SĐT, CCCD, mã BN. Sinh patient_code dạng BN-YYYYMMDD-XXXX bằng CounterService (BR-06). Validate: CCCD 12 số và duy nhất, SĐT 10 số, ngày sinh không ở tương lai, insurance_rate thuộc {0, 80, 95, 100}. Seed 50 bệnh nhân, trong đó 10 hồ sơ liên kết với bn01–bn10, có đủ các mức BHYT và vài thẻ đã hết hạn.

**Xong khi:** gõ "nguyen van" tìm ra "Nguyễn Văn …"; tạo trùng CCCD thì nhận 409.

- ☐ **TV3-02 · Hàm dùng chung cho TV2** (cung cấp cho TV2, làm sớm)

Export trong PatientsModule: findByUserId(userId) trả hồ sơ hoặc null; findOrCreate(dto, manager?) tìm theo CCCD, không có thì tạo mới. FE: component PatientPicker (ô tìm kiếm có gợi ý + nút "Tạo mới" mở form rút gọn), trả về bệnh nhân đã chọn qua onChange.

**Xong khi:** TV2 dùng được trong WalkInModal và trong API đặt lịch.

- ☐ **TV3-03 · Đăng ký tài khoản và liên kết hồ sơ**

POST auth/register (công khai, đặt trong patients/registration.controller.ts) {username, password, fullName, dob, gender, idCard, phone}. Trong một transaction: tạo user với **role luôn là patient** (không nhận role từ body); rồi theo BR-07: nếu đã có hồ sơ cùng CCCD và ngày sinh khớp, chưa liên kết tài khoản khác thì liên kết; CCCD có nhưng ngày sinh không khớp, hoặc hồ sơ đã liên kết, thì trả 409; chưa có hồ sơ thì tạo mới. FE: RegisterPage (link từ trang đăng nhập), đăng ký xong tự đăng nhập và chuyển sang trang đặt lịch.

**Xong khi:** unit test đủ 4 nhánh của BR-07; gửi role: admin trong body vẫn chỉ tạo được tài khoản patient.

- ☐ **TV3-04 · Màn Hồ sơ bệnh nhân**

PatientsPage (lễ tân): ô tìm kiếm, bảng có phân trang (mã, họ tên, ngày sinh, SĐT, CCCD, BHYT), Drawer tạo/sửa gồm nhóm trường BHYT (mã thẻ, mức hưởng, hạn thẻ) và dị ứng.

**Xong khi:** lễ tân tạo, tìm và sửa được hồ sơ; lỗi validate hiển thị ngay dưới trường.

- ☐ **TV3-05 · Hàm tính hóa đơn** (làm được ngay)

Hàm thuần calculateInvoice(items, insurance, today). Mỗi item gồm {type, refId, name, quantity, unitPrice, insuranceCovered}, insurance = {code, rate, expiry}. Với từng dòng: amount = quantity × unitPrice; nếu thẻ còn hạn và insuranceCovered thì insuranceAmount = round(amount × rate / 100), ngược lại bằng 0 (BR-14). Tổng: subtotal, insuranceAmount, total = subtotal − insuranceAmount.

**Xong khi:** unit test theo bảng quyết định: thẻ còn hạn / hết hạn / không có thẻ × mức 0, 80, 95, 100 × hạng mục có/không được BHYT chi trả; thẻ hết hạn đúng hôm nay.

- ☐ **TV3-06 · Sinh hóa đơn khi chốt bệnh án** (cung cấp cho TV4, làm sớm)

Trước tiên export ngay một stub InvoicesService.createForVisit(appointmentId, manager) trả hóa đơn giả để TV4 gọi được. Sau đó viết bản thật, dùng manager của transaction TV4 truyền vào: lấy dịch vụ khám (service loại consultation thuộc chuyên khoa của bác sĩ); các service_orders completed nếu có; các dòng thuốc trong đơn với unit_price đã snapshot (BR-15). Gọi calculateInvoice, sinh invoice_code HD-YYYYMMDD-XXXX, lưu invoices + invoice_details với status = issued.

**Xong khi:** chốt một bệnh án thì có đúng 1 hóa đơn issued với số tiền đúng; lỗi trong hàm này làm rollback cả việc chốt.

- ☐ **TV3-07 · Thanh toán và hàm isPaid** (cung cấp cho TV5)

GET invoices?status=&date=&q= (lễ tân); GET invoices/:id (lễ tân, bệnh nhân chủ sở hữu); POST invoices/:id/pay {method: cash | transfer, amount}: chỉ từ issued, amount phải bằng total_amount, ghi paid_at, cashier_id. Export isPaid(appointmentId, manager?) cho TV5.

**Xong khi:** thanh toán lần hai cùng một hóa đơn nhận 409; sai số tiền nhận 400.

- ☐ **TV3-08 · Màn Thu phí**

BillingPage (lễ tân): danh sách hóa đơn trong ngày, lọc theo trạng thái, tìm theo mã hoặc tên bệnh nhân. Chi tiết hóa đơn: các dòng (loại, tên, SL, đơn giá, BHYT chi trả, thành tiền), tổng, phần BHYT, bệnh nhân trả. Nút "Thu tiền" mở modal chọn phương thức.

**Xong khi:** demo được bước 5 của kịch bản.

- ☐ **TV3-09 · Lịch sử khám (Portal bệnh nhân)**

GET patients/:id/history (bệnh nhân chủ sở hữu, bác sĩ): danh sách lượt khám completed gồm ngày, bác sĩ, chuyên khoa, chẩn đoán ICD, trạng thái hóa đơn, id bệnh án, id đơn thuốc, id hóa đơn. FE: MyHistoryPage + VisitDetailPage (bệnh án tóm tắt, đơn thuốc, hóa đơn) gọi GET medical-records/:id (TV4) và GET invoices/:id. TV4 dùng lại API này cho tab Lịch sử trong phiếu khám.

**Xong khi:** test e2e: bệnh nhân A gọi history, hóa đơn, bệnh án của bệnh nhân B đều nhận 403 (demo bước 7).

## P1 · Nên có

- ☐ **TV3-10 · Hủy hóa đơn**

POST invoices/:id/cancel {reason, dropMedicines}: chỉ từ issued, bắt buộc có lý do. Nếu dropMedicines = true (bệnh nhân không mua thuốc tại quầy): trong một transaction gọi PrescriptionsService.cancel() (TV4) và sinh lại hóa đơn mới không có thuốc.

- ☐ **TV3-11 · In hóa đơn**

InvoicePrint dùng PrintLayout: tên phòng khám, mã hóa đơn, thông tin bệnh nhân, bảng dòng, tổng, BHYT, người thu; nút In gọi window.print().

- ☐ **TV3-12 · Báo cáo doanh thu** (cung cấp cho TV1)

GET reports/revenue?from=&to= (admin): theo từng ngày gồm số hóa đơn đã thanh toán, tổng tiền, phần BHYT, phần bệnh nhân trả; tách theo loại (khám, dịch vụ, thuốc).

## P2 · Nếu còn thời gian

- ☐ **TV3-13 · Liên kết hồ sơ cho tài khoản đã có**

POST patients/link {idCard, dob} cho tài khoản patient chưa liên kết, cùng quy tắc BR-07, kèm một trang nhỏ.

## Tài liệu báo cáo đi kèm phần của bạn

State machine Hóa đơn; activity diagram quy trình khám end-to-end (có swimlane); sequence "Chốt khám → sinh hóa đơn → thu tiền"; đặc tả UC Đăng ký & liên kết, Thanh toán viện phí, Xem lịch sử khám; mục thuật toán tính BHYT; 12–15 test case của module.