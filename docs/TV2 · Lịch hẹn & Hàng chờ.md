# TV2 · Lịch hẹn & Hàng chờ

Bạn phụ trách toàn bộ vòng đời lịch hẹn: lịch làm việc của bác sĩ, sinh slot, đặt lịch (có chống trùng), xác nhận, hủy, check-in, lượt khám vãng lai và hàng chờ. Đây là bước 1–3 của kịch bản demo. Chống trùng slot là một trong ba "điểm nhấn" khi bảo vệ.

- **Sở hữu:** backend/src/modules/{doctors, appointments}; frontend/src/features/{doctors, booking, reception}; seed 03-doctors.ts.
- **Bảng:** doctors, doctor_schedules, appointments. Phải tuân thủ state machine Lịch hẹn (mục 3.4), BR-01 đến BR-05.
- **Cung cấp cho TV4:** GET appointments?doctorId=&date=&status=, AppointmentsService.markInProgress(), markCompleted().
- **Cần từ người khác:** khung + guard + CounterService (TV1); PatientsService.findByUserId(), findOrCreate() và component PatientPicker (TV3). Chưa có thì tạm dùng stub.
- **Làm được ngay khi TV1 chưa xong khung:** viết hàm sinh slot thuần + unit test (TV2-03), dựng giao diện wizard đặt lịch với dữ liệu giả (TV2-07).

## P0 · Bắt buộc

- ☐ **TV2-01 · API bác sĩ và seed bác sĩ**

GET doctors?specialtyId= công khai (tên, chuyên khoa, giới thiệu); GET doctors/:id; POST/PATCH doctors (admin) gắn một user có role doctor với chuyên khoa, số chứng chỉ, giới thiệu. Seed 20 bác sĩ gắn với tài khoản bs01–bs20 (TV1 đã seed), chia đều 8 chuyên khoa.

**Xong khi:** chọn một chuyên khoa thì ra đúng danh sách bác sĩ của khoa đó.

- ☐ **TV2-02 · Lịch làm việc theo tuần**

GET doctors/:id/schedules; PUT doctors/:id/schedules (admin) thay toàn bộ lịch tuần bằng một mảng {weekday, startTime, endTime}. Validate: startTime < endTime, các ca trong cùng một ngày không chồng nhau. FE: component DoctorScheduleTab (chọn bác sĩ → bảng 7 ngày, thêm/xóa ca), đưa TV1 gắn vào AdminPage. Seed: mỗi bác sĩ làm 5 ngày/tuần, ca sáng 07:30–11:30 và ca chiều 13:30–16:30.

**Xong khi:** sửa lịch trên giao diện thì slot (TV2-03) thay đổi theo; ca chồng nhau bị từ chối với lỗi 400.

- ☐ **TV2-03 · Sinh slot trống** (làm được ngay)

Hàm thuần generateSlots(schedules, date, slotMinutes, bookedStartTimes, now) trả \[{start, end, available}\] theo BR-01: slot 30 phút trong các ca của ngày đó trong tuần; slot đã có lịch đang hoạt động (pending/confirmed/checked_in/in_progress/completed) thì available = false; slot đã qua giờ thì không trả về. GET appointments/available-slots?doctorId=&date= (công khai) gọi hàm này. Ngày ngoài phạm vi 0–14 ngày tới thì trả rỗng (BR-03).

**Xong khi:** unit test phủ các trường hợp: ngày bác sĩ nghỉ, hai ca trong ngày, slot đã đặt, slot đã qua giờ, lịch bị hủy thì slot trống lại.

- ☐ **TV2-04 · Đặt lịch online và chống trùng slot**

POST appointments (role patient) {doctorId, date, startTime, reason}. patient_id lấy từ tài khoản đang đăng nhập qua PatientsService.findByUserId(); chưa liên kết hồ sơ thì trả 409 PATIENT_NOT_LINKED. Kiểm tra slot thuộc lịch làm việc, chưa qua giờ, trong 14 ngày, bệnh nhân có dưới 3 lịch pending/confirmed (BR-03). INSERT với status = pending, source = online. **Không tự SELECT kiểm tra trùng rồi mới INSERT:** dựa vào partial unique index, bắt lỗi Postgres 23505 và trả 409 SLOT_TAKEN (BR-02).

**Xong khi:** test e2e bắn 20 request đặt cùng một slot cùng lúc ra đúng 1 request thành công và 19 request nhận 409 (NFR-03).

- ☐ **TV2-05 · Chuyển trạng thái lịch hẹn**

File appointment-state.ts khai báo bảng chuyển trạng thái đúng mục 3.4 và hàm assertTransition(from, to) ném 409 INVALID_TRANSITION. Các endpoint (role lễ tân, riêng hủy thì cả bệnh nhân): PATCH appointments/:id/confirm; PATCH …/cancel {reason} (bệnh nhân chỉ hủy được lịch của mình và trước giờ khám ít nhất 2 giờ, BR-04); PATCH …/check-in (chỉ đúng ngày khám, cấp queue_number bằng CounterService.next('queue:' + doctorId, date), ghi checked_in_at, BR-05).

**Xong khi:** unit test phủ mọi chuyển trạng thái hợp lệ và ít nhất 5 chuyển trạng thái không hợp lệ; có test giá trị biên BR-04 (còn 1 giờ 59 phút / đúng 2 giờ / 2 giờ 1 phút).

- ☐ **TV2-06 · Lượt khám vãng lai**

POST appointments/walk-in (lễ tân) {patientId | patient mới, doctorId, reason}: nếu là bệnh nhân mới thì gọi PatientsService.findOrCreate() (TV3); tạo lịch hẹn source = walk_in, start_time = NULL, status = checked_in, cấp số thứ tự ngay, tất cả trong một transaction. Bác sĩ phải có ca làm việc hôm nay.

**Xong khi:** lượt vãng lai xuất hiện ngay trong hàng chờ của bác sĩ với số thứ tự tiếp theo.

- ☐ **TV2-07 · Wizard đặt lịch (Portal bệnh nhân)** (giao diện làm được ngay)

BookingWizardPage dùng Steps của Ant Design: (1) chọn chuyên khoa → (2) chọn bác sĩ → (3) chọn ngày (DatePicker giới hạn 14 ngày) và slot (lưới nút, slot hết chỗ bị mờ) → (4) nhập lý do và xác nhận. Gặp 409 SLOT_TAKEN thì báo "Slot vừa có người đặt", tải lại danh sách slot và quay về bước 3. Gặp PATIENT_NOT_LINKED thì chuyển sang trang liên kết hồ sơ của TV3. Giao diện hiển thị tốt ở độ rộng 375 px.

**Xong khi:** demo được bước 1 và bước 2 của kịch bản (hai tab cùng đặt một slot).

- ☐ **TV2-08 · Lịch hẹn của tôi**

GET appointments/me (role patient): danh sách sắp tới và đã qua. MyAppointmentsPage: tag trạng thái, nút Hủy chỉ hiện khi còn được hủy theo BR-04 (server vẫn kiểm tra).

**Xong khi:** bệnh nhân hủy được lịch của mình và slot đó trống lại trong wizard.

- ☐ **TV2-09 · Danh sách lịch hẹn và hàm cho TV4** (cung cấp cho TV4)

GET appointments?date=&doctorId=&status= (status nhận nhiều giá trị, phân cách bằng dấu phẩy): lễ tân xem tất cả, bác sĩ chỉ xem lịch của mình. Kết quả kèm tên, mã, tuổi, dị ứng của bệnh nhân, sắp theo queue_number. Export trong AppointmentsModule: markInProgress(id, doctorId, manager) (kiểm tra đúng bác sĩ, đang checked_in) và markCompleted(id, manager).

**Xong khi:** TV4 gọi được cả ba thứ này và có unit test cho hai hàm.

- ☐ **TV2-10 · Màn hàng chờ lễ tân**

ReceptionQueuePage: lọc theo ngày (mặc định hôm nay), bác sĩ, trạng thái; các cột giờ, số thứ tự, bệnh nhân, bác sĩ, trạng thái, nguồn; nút Xác nhận / Check-in / Hủy theo trạng thái. Tìm nhanh theo SĐT/CCCD. Nút "Tiếp nhận vãng lai" mở WalkInModal (dùng PatientPicker của TV3 để tìm hoặc tạo bệnh nhân, chọn bác sĩ). Tự tải lại mỗi 10 giây (refetchInterval của React Query).

**Xong khi:** check-in một bệnh nhân có lịch mất tối đa 3 thao tác (NFR-06): tìm → chọn → check-in.

## P1 · Nên có

- ☐ **TV2-11 · Đánh dấu no-show**

PATCH appointments/:id/no-show (lễ tân): chỉ cho lịch confirmed đã qua giờ khám. Thêm nút tương ứng trên màn hàng chờ.

## P2 · Nếu còn thời gian

- ☐ **TV2-12 · Cron no-show và báo cáo lượt khám**

Cron 18:00 mỗi ngày (@nestjs/schedule) chuyển lịch confirmed của hôm đó sang no_show. GET reports/visits?from=&to= (admin): số lượt khám completed theo ngày, tách online và vãng lai.

## Tài liệu báo cáo đi kèm phần của bạn

State machine Lịch hẹn; use case diagram phân rã cho Bệnh nhân và Lễ tân; sequence "Đặt lịch và xử lý trùng slot"; đặc tả UC Đặt lịch khám, Hủy lịch, Check-in & tiếp nhận vãng lai; mục thuật toán chống trùng slot; 12–15 test case của module.