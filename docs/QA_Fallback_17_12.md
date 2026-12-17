# Biên bản kiểm thử Fallback & tình huống biên trên thiết bị thật (QA-FB — 17/12/2026)

## 1. Mục tiêu & môi trường kiểm thử

- **Nhánh:** `feature/hoang-17-12` (tách từ `feature/hoang-16-12` sau khi hoàn thiện bộ kiểm thử & sửa lỗi ngày 16/12/2026)
- **Người thực hiện:** Nguyễn Văn Hoàng (Member 3 — Hồ sơ / Ngân sách / QA)
- **Môi trường:** Thiết bị Android thật qua Expo Go (múi giờ Việt Nam `+07`), kiểm tra thực tế với kết nối Wi-Fi, bật/tắt chế độ máy bay, chuyển đổi tài khoản và khởi động lại ứng dụng.

---

## 2. Kết quả 4 ca kiểm thử Fallback trên thiết bị thật

| Tình huống kiểm thử | Cách thao tác trên thiết bị thật | Hành vi kỳ vọng & kết quả thực tế | Trạng thái |
| :--- | :--- | :--- | :--- |
| **1. Mất mạng (Offline / Chế độ máy bay)** | Bật chế độ máy bay khi đang mở ứng dụng hoặc trước khi mở nhật ký/hồ sơ; thao tác lưu/xóa và sau đó tắt chế độ máy bay rồi bấm **Thử tải lại**. | Hiển thị trạng thái ngoại tuyến/lỗi mạng rõ ràng, không hiển thị số liệu 0 giả mạo, chặn ghi đè dữ liệu không hợp lệ và khôi phục dữ liệu sau khi có mạng & bấm thử lại. | Đạt |
| **2. Đổi tài khoản** | Đăng xuất khỏi tài khoản A rồi đăng nhập tài khoản B trên cùng thiết bị. | Xóa sạch dữ liệu hồ sơ, nhật ký bữa ăn, nước uống, số đo cân nặng và trạng thái phiên của tài khoản A trước khi tải dữ liệu tài khoản B; không rò rỉ dữ liệu chéo tài khoản. | Đạt |
| **3. Gần giao ngày (`+07`)** | Kiểm tra mốc ngày Việt Nam (`YYYY-MM-DD` theo `+07`) quanh thời điểm giao ngày trên nhật ký bữa ăn, nước uống và cân nặng. | Mốc ngày được tính nhất quán theo múi giờ Việt Nam (`+07`) thay vì phụ thuộc lệch múi giờ hệ thống, tách bạch rõ ràng từng ngày. | Đạt |
| **4. Khôi phục app (Kill & Reopen)** | Đóng hẳn ứng dụng (force stop / vuốt tắt khỏi đa nhiệm) rồi mở lại trên thiết bị thật với tài khoản đã xác minh email. | Khôi phục trạng thái xác thực phiên, tải lại hồ sơ và nhật ký hôm nay (kèm cơ chế tự động thử lại khi gặp lỗi tải tạm thời) mà không kẹt màn hình tải. | Đạt |


## Phạm vi bằng chứng khi chốt báo cáo

Bảng PASS phía trên do teammate ghi nhận; review không chạy lại điện thoại theo yêu cầu người dùng. Repo chưa kèm đầy đủ ảnh/log có timestamp, model máy/OS, ID ca và thời điểm trước/sau giao ngày. Gom bằng chứng thực tế đã có; không đổi bảng PASS thành khẳng định người review đã xác minh độc lập. Ca qua ngày cần phân biệt kiểm thử hàm ngày tự động với quan sát thiết bị qua thời điểm 00:00 thực tế. Các test timer/đổi ngày/đổi UID mới không thay cho bằng chứng thiết bị.
