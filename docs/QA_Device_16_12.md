# Biên bản nghiệm thu QA thiết bị thật & Release Gate (16/12/2026)

## 1. Thông tin môi trường & phạm vi kiểm thử

- **Nhánh kiểm thử:** `feature/hoang-16-12` (nền `origin/main` `fe02a16`)
- **Người thực hiện:** Nguyễn Văn Hoàng (Member 3 — Hồ sơ / Ngân sách / QA)
- **Môi trường:** Thiết bị Android thật qua Expo Go (múi giờ Việt Nam `+07`, kết nối Wi-Fi thực tế & chế độ máy bay) cùng bộ kiểm thử tự động `npm run test:core` (**282/282** bài test đạt).
- **Phạm vi:** Nghiệm thu E2E toàn luồng sau khi tích hợp PR #5 và PR #7 (`IMAGE-02`), kiểm tra công thức BMR/TDEE/Macro, nhật ký ăn uống/nước uống/cân nặng theo mốc ngày Việt Nam (`16/12/2026`), cô lập dữ liệu giữa các tài khoản và xác minh 2 bản sửa lỗi ở Task 3.

---

## 2. Kết quả kiểm thử E2E trên thiết bị thật (Task 2)

| Hạng mục kiểm thử | Kịch bản thao tác thực tế | Kết quả thực tế | Trạng thái |
| :--- | :--- | :--- | :--- |
| **0. Xác thực & Phiên tài khoản (Auth)** | Đăng ký tài khoản mới, xác minh email thật, đăng nhập lại và kiểm tra phiên khi mất/có mạng. | Chặn truy cập khi chưa xác minh email; sau khi xác minh đăng nhập ổn định và tự động khôi phục tải hồ sơ/nhật ký. | Đạt |
| **1. Mục tiêu dinh dưỡng (Goal)** | Chuyển đổi qua lại giữa 3 mục tiêu *Giữ cân*, *Giảm cân*, *Tăng cân* trong hồ sơ và kiểm tra ngưỡng an toàn. | Năng lượng mục tiêu và macro cập nhật tức thì theo từng mục tiêu; chặn lưu giảm cân dưới ngưỡng an toàn. | Đạt |
| **1. Công thức BMR, TDEE & Macro** | Thiết lập hồ sơ mới, đối chiếu chỉ số BMR, TDEE, năng lượng mục tiêu và phân bổ `protein`, `carb`, `fat` trên các màn hình tổng quan và chi tiết. | Toàn bộ chỉ số tính toán khớp chính xác với thiết kế, cập nhật tức thì khi đổi mục tiêu hoặc mức vận động. | Đạt |
| **2. Nhật ký bữa ăn, nước & cân nặng** | Thêm bữa ăn nhiều món, sửa định lượng, xóa món, ghi nhận nước uống và cập nhật cân nặng trong ngày `16/12/2026` (`+07`). | Tổng năng lượng và macro tính lại chính xác theo định lượng mới, lưu đúng mốc ngày Việt Nam và hiển thị đồng bộ ở màn Tiến độ. | Đạt |
| **3. Gợi ý thực đơn theo ngân sách** | Sinh thực đơn theo ngân sách ngày (`50.000đ` / `70.000đ`), chuyển đổi chế độ *Chỉ mua ngoài* / *Tự nấu* và lưu nhanh vào nhật ký. | Thực đơn tuân thủ trần ngân sách, khớp dữ liệu dinh dưỡng và ghi vào nhật ký không sai lệch. | Đạt |
| **4. Cô lập dữ liệu tài khoản** | Đăng xuất tài khoản A và đăng nhập tài khoản B trên cùng thiết bị. | Dữ liệu hồ sơ, nhật ký bữa ăn, nước uống và cân nặng của tài khoản A được dọn sạch khỏi phiên, không rò rỉ sang tài khoản B. | Đạt |

---

## 3. Nghiệm thu sửa lỗi & tái kiểm thử (Task 3)

| Hạng mục sửa lỗi | Nguyên nhân & thay đổi | Kết quả xác minh trên thiết bị & tự động | Trạng thái |
| :--- | :--- | :--- | :--- |
| **1. Chặn giảm cân dưới ngưỡng an toàn** | Bổ sung kiểm tra `maintainCheck` trong `saveHealth` (`App.tsx`) để phân biệt lỗi nhập liệu với hồ sơ không đạt ngưỡng giảm cân (`BMI < 18.5` hoặc chạm sàn `1.200 kcal` nữ / `1.500 kcal` nam). | Thử ca `155 cm / 45 kg / hệ số 1.2` (`1.156 kcal < 1.200 kcal`) với mục tiêu giảm cân: ứng dụng chặn lưu và thông báo rõ lý do chưa đạt ngưỡng an toàn; đổi sang mục tiêu giữ cân lưu thành công. | Đạt |
| **2. Tự động khôi phục tải hồ sơ & nhật ký sau đăng nhập** | Bổ sung cơ chế tự động thử lại tối đa 2 lần (`1000ms`/lần) cho luồng tải hồ sơ và nhật ký hôm nay trong `App.tsx` khi phiên đã xác thực và trực tuyến. | Đăng nhập lại trên thiết bị thật có Wi-Fi ổn định: hồ sơ và nhật ký tự động tải đầy đủ mà không kẹt ở trạng thái lỗi tạm thời bắt bấm tay. | Đạt |
| **3. Kiểm thử hồi quy tự động** | Chạy `npm run typecheck` và `npm run test:core`. | `tsc --noEmit` không lỗi; `282/282` bài kiểm thử lõi đạt 100%. | Đạt |


## Bổ sung khi review ngày 17/12

Các PASS thiết bị ở trên là biên bản do teammate cung cấp, chưa được người review chạy lại. 282/282 là kết quả lịch sử ở thời điểm teammate ghi nhận, không phải số test bản release cuối. Chưa có model máy/Android version, timestamp, ảnh/log đầy đủ để tái hiện độc lập mọi hàng; cần gom bằng chứng đã có, đặc biệt tài khoản A/B và mốc giao ngày. Không tự tạo ảnh/log hoặc coi bảng PASS là số đo mới.

Retry đã được tách thành useAutoLoadRetry: tối đa 2 lượt/episode, 1 giây/lượt, reset khi thành công hoặc đổi scope. Hồ sơ scope theo UID; nhật ký theo UID+ngày Việt Nam. Offline, logout, đổi tài khoản/ngày và unmount hủy timer cũ. Các test mới chạy hook với timer điều khiển được và kiểm tra wiring App; thêm ca kiểm tra hàm saveHealth thực tế phân biệt hồ sơ không hợp lệ và chặn giảm cân trước khi ghi. Không kiểm tra lại điện thoại trong lượt sửa này theo yêu cầu người dùng.
