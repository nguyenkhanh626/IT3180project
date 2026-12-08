# TV4 · Khám bệnh & Kê đơn

Bạn phụ trách phần việc của bác sĩ: danh sách chờ khám, bệnh án (sinh hiệu, chẩn đoán ICD-10), kê đơn và **chốt bệnh án**. Chốt bệnh án là transaction trung tâm của hệ thống: khóa bệnh án, phát hành đơn thuốc, hoàn tất lịch hẹn và sinh hóa đơn cùng một lúc. Đây là bước 4 của kịch bản demo.

- **Sở hữu:** backend/src/modules/{medical-records, prescriptions}; frontend/src/features/examination.
- **Bảng:** medical_records, prescriptions, prescription_details, service_orders (P2). Phải tuân thủ state machine Bệnh án và Đơn thuốc (mục 3.4), BR-08, BR-09, BR-15, BR-16.
- **Cung cấp cho TV5:** GET prescriptions?status=, GET prescriptions/:id, PrescriptionsService.markDispensed(). **Cho TV3:** GET medical-records/:id cho Portal, PrescriptionsService.cancel(). **Cho TV1:** GET reports/top-diseases.
- **Cần từ người khác:** GET icd10?q= (TV1); danh sách chờ, markInProgress, markCompleted (TV2); tìm thuốc kèm tồn kho, getAvailableStock (TV5); createForVisit (TV3); GET patients/:id/history (TV3). Chưa có thì tạm dùng stub.
- **Làm được ngay khi TV1 chưa xong khung:** giao diện Phiếu khám với dữ liệu giả (TV4-06), hàm tính BMI và validate sinh hiệu + unit test.

## P0 · Bắt buộc

- ☐ **TV4-01 · Bắt đầu khám (tạo bệnh án)**

POST medical-records {appointmentId} (bác sĩ). Trong một transaction: gọi AppointmentsService.markInProgress(id, doctorId, manager) (TV2; kiểm tra đúng bác sĩ và lịch đang checked_in); tạo bản ghi medical_records với status = in_progress, sao chép patient_id, doctor_id. Nếu lịch đã có bệnh án thì trả luôn bệnh án đó (bác sĩ bấm "Tiếp tục khám").

**Xong khi:** bác sĩ khác bấm bắt đầu khám nhận 403; lịch chưa check-in nhận 409.

- ☐ **TV4-02 · Cập nhật và xem bệnh án**

PATCH medical-records/:id (chỉ bác sĩ của bệnh án): sinh hiệu, triệu chứng, bệnh sử, icd10_code, ghi chú chẩn đoán, kết luận. Server tự tính BMI (BR-09). Validate: nhiệt độ 34–43 °C, nhịp tim 30–220, huyết áp dạng 120/80, chiều cao 30–250 cm, cân nặng 1–300 kg, ICD phải có trong bảng icd10. Bệnh án đã finalized thì trả 409 RECORD_LOCKED (BR-08). GET medical-records/:id: bác sĩ và bệnh nhân chủ sở hữu đọc được, lễ tân và dược sĩ không (BR-16). Kết quả trả về kèm tên ICD và đơn thuốc.

**Xong khi:** unit test cho BMI, validate giá trị biên của sinh hiệu, sửa sau khi chốt (409), bác sĩ khác sửa (403).

- ☐ **TV4-03 · Kê đơn (lưu nháp)**

PUT medical-records/:id/prescription {items: \[{medicineId, quantity, dosage, frequency, durationDays, instruction}\]}: tạo đơn draft nếu chưa có, thay toàn bộ chi tiết, lấy unit_price từ giá thuốc hiện tại (snapshot, BR-15). Không cho trùng thuốc trong một đơn, số lượng > 0. Gọi MedicinesService.getAvailableStock(ids) (TV5) và trả kèm warnings: \[{medicineId, available, requested}\] cho dòng thiếu hàng; vẫn cho lưu, không chặn.

**Xong khi:** lưu lại nhiều lần không sinh dòng trùng; thuốc thiếu hàng có cảnh báo.

- ☐ **TV4-04 · Chốt bệnh án (transaction trung tâm)**

POST medical-records/:id/finalize (bác sĩ của bệnh án). Trong dataSource.transaction(async manager => ...): (1) kiểm tra đang in_progress và đã có icd10_code, nếu có làm CLS thì mọi service_orders đã completed hoặc cancelled; (2) set status = finalized, finalized_at; (3) đơn thuốc có dòng thì draft → issued, đơn rỗng thì xóa; (4) AppointmentsService.markCompleted(appointmentId, manager) (TV2); (5) InvoicesService.createForVisit(appointmentId, manager) (TV3). Lỗi ở bất kỳ bước nào thì rollback toàn bộ.

**Xong khi:** unit/integration test: thiếu ICD nhận 400; chốt lần hai nhận 409; giả lập createForVisit ném lỗi thì bệnh án vẫn in_progress và lịch hẹn vẫn in_progress.

- ☐ **TV4-05 · API đơn thuốc cho dược sĩ** (cung cấp cho TV5 và TV3)

GET prescriptions?status=&date= (dược sĩ): danh sách đơn kèm tên, mã bệnh nhân, bác sĩ, số dòng và isPaid (gọi InvoicesService.isPaid của TV3). GET prescriptions/:id (dược sĩ, bác sĩ, bệnh nhân chủ sở hữu): chi tiết kèm tên thuốc, đơn vị. Export markDispensed(id, pharmacistId, manager) (chỉ từ issued) và cancel(id, manager) (chỉ từ issued).

**Xong khi:** TV5 lấy được danh sách đơn issued và gọi được markDispensed trong transaction của mình.

- ☐ **TV4-06 · Màn Danh sách chờ và Phiếu khám** (giao diện làm được ngay)

DoctorQueuePage: gọi GET appointments?doctorId=&lt;mình&gt;&date=&lt;hôm nay&gt;&status=checked_in,in_progress (TV2), sắp theo số thứ tự, nút "Bắt đầu khám" / "Tiếp tục", tự tải lại mỗi 10 giây. ExaminationPage: thanh thông tin bệnh nhân (tuổi, giới, BHYT, **dị ứng tô đỏ**) và các tab:

- **Sinh hiệu:** form, BMI hiển thị ngay.
- **Chẩn đoán:** triệu chứng, bệnh sử, Select ICD-10 tìm từ xa, kết luận.
- **Kê đơn:** bảng dòng thuốc, AutoComplete thuốc hiển thị tồn kho (API của TV5), dòng thiếu hàng tô đỏ.
- **Lịch sử:** các lượt khám trước (API history của TV3), bấm vào xem bệnh án cũ ở chế độ chỉ đọc.

Nút "Lưu nháp" và "Chốt bệnh án" (có hộp xác nhận). Sau khi chốt, toàn bộ phiếu chuyển sang chỉ đọc.

**Xong khi:** demo được bước 4 của kịch bản, gồm cả việc thử sửa sau khi chốt bị chặn.

## P1 · Nên có

- ☐ **TV4-07 · Báo cáo top bệnh** (cung cấp cho TV1)

GET reports/top-diseases?from=&to=&limit=10 (admin): đếm bệnh án finalized theo icd10_code, trả mã, tên, số lượt, tỷ lệ %.

## P2 · Nếu còn thời gian

- ☐ **TV4-08 · Chỉ định cận lâm sàng**

POST medical-records/:id/service-orders {serviceIds} (chỉ dịch vụ loại lab/imaging, snapshot giá), PATCH service-orders/:id/result {resultText} (bác sĩ nhập kết quả dạng text → completed), PATCH service-orders/:id/cancel. Tab "Cận lâm sàng" trong Phiếu khám. Tiền dịch vụ tự vào hóa đơn qua createForVisit của TV3.

## Tài liệu báo cáo đi kèm phần của bạn

State machine Bệnh án và Đơn thuốc; sequence "Khám và chốt bệnh án"; biểu đồ lớp thiết kế; đặc tả UC Khám bệnh, Kê đơn thuốc, Xem lịch sử bệnh án; ảnh chụp 12 màn hình + sơ đồ điều hướng màn hình; 12–15 test case của module.