# TV5 · Dược & Kho

Bạn phụ trách danh mục thuốc, kho theo lô, nhập kho, **cấp phát thuốc theo FEFO** (lô hết hạn trước xuất trước) và cảnh báo kho. Đây là bước 6 và phần cảnh báo ở bước 8 của kịch bản demo. FEFO là một trong ba "điểm nhấn" khi bảo vệ.

- **Sở hữu:** backend/src/modules/{medicines, inventory}; frontend/src/features/pharmacy; seed 05-medicines.ts.
- **Bảng:** medicines, medicine_batches, inventory_transactions. Phải tuân thủ BR-10 đến BR-13 và BR-17.
- **Cung cấp cho TV4:** GET medicines?q= kèm tồn kho, MedicinesService.getAvailableStock(). **Cho TV1:** GET inventory/alerts.
- **Cần từ người khác:** khung + guard (TV1); đơn thuốc issued và PrescriptionsService.markDispensed() (TV4); InvoicesService.isPaid() (TV3). Chưa có thì tạm dùng stub.
- **Làm được ngay khi TV1 chưa xong khung:** hàm phân bổ FEFO thuần + unit test (TV5-04), giao diện Kho với dữ liệu giả, chuẩn bị file dữ liệu 300 thuốc.

## P0 · Bắt buộc

- ☐ **TV5-01 · Danh mục thuốc và seed**

GET medicines?q=&category=&page= (dược sĩ, bác sĩ): tìm theo tên, mã, hoạt chất (bỏ dấu), mỗi thuốc kèm availableStock = tổng quantity_remaining của các lô còn hạn. POST/PATCH medicines (dược sĩ): mã duy nhất, đơn vị là đơn vị nhỏ nhất (viên, ống, ml; BR-10), giá bán, min_stock, có được BHYT chi trả hay không; không xóa cứng, chỉ đặt is_active = false (BR-17). Seed 300 thuốc, mỗi thuốc 1–3 lô; có chủ đích tạo vài lô còn dưới 90 ngày, vài lô đã hết hạn nhưng còn hàng, vài thuốc dưới mức tối thiểu, và 3 thuốc dùng trong demo có hai lô để thấy việc tách lô.

**Xong khi:** gõ "para" ra Paracetamol kèm số tồn đúng (không tính lô đã hết hạn).

- ☐ **TV5-02 · Hàm tồn kho cho TV4** (cung cấp cho TV4, làm sớm)

Export trong MedicinesModule: getAvailableStock(medicineIds: string\[\], manager?) trả Map&lt;medicineId, number&gt; (chỉ tính lô còn hạn). API tìm thuốc phải xong trước tiên vì TV4 cần cho ô kê đơn.

**Xong khi:** TV4 gọi được, có unit test.

- ☐ **TV5-03 · Nhập kho theo lô**

POST inventory/import {supplier, items: \[{medicineId, batchNo, expiryDate, quantity, importPrice}\]} (dược sĩ). Trong một transaction: hạn dùng phải sau hôm nay; nếu lô (medicine_id + batch_no) đã tồn tại và cùng hạn dùng thì cộng dồn, khác hạn dùng thì trả 409; ghi inventory_transactions loại import cho từng dòng. GET medicines/:id/batches: danh sách lô (số lô, hạn dùng, số còn lại, giá nhập), sắp theo hạn dùng.

**Xong khi:** nhập một phiếu 3 dòng thì tồn kho tăng đúng và có 3 giao dịch import; một dòng sai thì cả phiếu không được ghi.

- ☐ **TV5-04 · Thuật toán phân bổ FEFO** (làm được ngay)

Hàm thuần allocateFefo(batches, requestedQty, today) trả \[{batchId, qty}\]: bỏ lô có expiry_date < today hoặc hết hàng; sắp theo hạn dùng tăng dần (bằng nhau thì theo imported_at); lấy dần từng lô cho đến khi đủ; không đủ thì ném INSUFFICIENT_STOCK kèm số còn thiếu (BR-11).

**Xong khi:** unit test các trường hợp: một lô đủ; phải tách hai lô; có lô hết hạn bị bỏ qua; lô hết hạn đúng hôm nay vẫn dùng được; tổng không đủ; số lượng yêu cầu bằng đúng tổng tồn.

- ☐ **TV5-05 · Cấp phát thuốc**

POST prescriptions/:id/dispense (dược sĩ; đặt trong inventory/dispense.controller.ts). Trong một transaction: (1) đơn phải đang issued; (2) InvoicesService.isPaid(appointmentId, manager) (TV3) phải đúng, nếu không thì trả 409 INVOICE_NOT_PAID (BR-13); (3) với từng dòng thuốc: SELECT … FROM medicine_batches WHERE medicine_id = \$1 AND expiry_date >= today AND quantity_remaining > 0 ORDER BY expiry_date, imported_at FOR UPDATE, chạy allocateFefo, trừ quantity_remaining, ghi inventory_transactions loại dispense với reference_id là id đơn; (4) PrescriptionsService.markDispensed(id, pharmacistId, manager) (TV4). Thiếu hàng thì rollback toàn bộ. Kết quả trả về các lô đã dùng cho từng dòng.

**Xong khi:** test tích hợp: đơn chưa thanh toán nhận 409; phát xong thì tồn giảm đúng theo lô; hai dược sĩ cùng phát một đơn thì chỉ một người thành công; không có lô nào bị âm.

- ☐ **TV5-06 · Màn Kho**

InventoryPage dạng tab: **Danh mục thuốc** (bảng + Drawer tạo/sửa, cột tồn kho, dòng mở rộng xem các lô); **Nhập kho** (form phiếu nhập nhiều dòng với Form.List, chọn thuốc bằng ô tìm kiếm, nhập số lô, hạn dùng, số lượng, giá nhập).

**Xong khi:** dược sĩ nhập được một phiếu trên giao diện và thấy lô mới ngay trong danh mục.

- ☐ **TV5-07 · Màn Đơn chờ phát**

DispensePage: gọi GET prescriptions?status=issued (TV4), hiển thị tag "Đã thanh toán" hoặc "Chưa thanh toán"; Drawer chi tiết đơn (thuốc, SL, liều dùng, hướng dẫn); nút "Phát thuốc" bị khóa khi chưa thanh toán (server vẫn kiểm tra). Phát xong thì hiển thị các lô đã xuất cho từng thuốc. Có tab "Đã phát hôm nay".

**Xong khi:** demo được bước 6 của kịch bản, thấy rõ một dòng được tách qua hai lô.

## P1 · Nên có

- ☐ **TV5-08 · Cảnh báo kho** (cung cấp cho TV1)

GET inventory/alerts (dược sĩ, admin) trả ba danh sách theo BR-12: nearExpiry (lô còn hàng và hạn dùng dưới 90 ngày), expired (lô đã hết hạn mà còn hàng), lowStock (tổng tồn còn hạn dưới min_stock). Tab "Cảnh báo" trong InventoryPage và badge số lượng trên menu.

**Xong khi:** test giá trị biên: còn 89 / 90 / 91 ngày; hết hạn đúng hôm nay.

- ☐ **TV5-09 · In đơn thuốc**

PrescriptionPrint dùng PrintLayout: thông tin bệnh nhân, bác sĩ, chẩn đoán, bảng thuốc (tên, SL, liều, tần suất, số ngày, hướng dẫn); nút In trên DispensePage.

## P2 · Nếu còn thời gian

- ☐ **TV5-10 · Báo cáo top thuốc**

GET reports/top-medicines?from=&to=&limit=10 (admin): tổng số lượng đã phát và doanh thu theo thuốc, lấy từ inventory_transactions loại dispense.

## Tài liệu báo cáo đi kèm phần của bạn

Activity diagram thuật toán FEFO; sequence "Cấp phát thuốc FEFO"; đặc tả UC Nhập kho, Cấp phát thuốc, Xem cảnh báo kho; mục thuật toán FEFO; từ điển dữ liệu 17 bảng; 12–15 test case của module.