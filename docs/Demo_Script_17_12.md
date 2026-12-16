# Kịch bản trình bày Demo cuối sprint — Hồ sơ, Tiến độ, Phân quyền & Bằng chứng kiểm thử (17/12/2026)

## 1. Hồ sơ (Profile & Goal Safety)

- **Thao tác demo:** Mở màn thiết lập/chỉnh sửa hồ sơ, nhập giới tính, ngày sinh, chiều cao, cân nặng, mức vận động và ngân sách ngày; thử chuyển qua lại giữa các mục tiêu (*Giữ cân*, *Giảm cân*, *Tăng cân*) và thử ca giảm cân dưới ngưỡng an toàn.
- **Điểm nhấn trình bày:** Chỉ số BMR, TDEE, năng lượng mục tiêu và macro tính toán động theo hồ sơ; khi chọn giảm cân ở mức không đạt ngưỡng an toàn (`BMI < 18.5` hoặc chạm sàn năng lượng tối thiểu), hệ thống chặn lưu và hiển thị lý do rõ ràng.

---

## 2. Tiến độ (Progress, Meals, Water & Vietnam Date)

- **Thao tác demo:** Thêm món ăn từ gợi ý/danh mục, chỉnh định lượng hoặc xóa món, ghi nhận lượng nước uống, cập nhật cân nặng và đối chiếu ở màn hình Tiến độ.
- **Điểm nhấn trình bày:** Tổng calo và macro cập nhật chính xác theo định lượng thực tế, gắn đúng mốc ngày Việt Nam (`+07`), và hỗ trợ nút thử lại/tự động khôi phục khi gặp lỗi tải tạm thời.

---

## 3. Phân quyền & Cô lập phiên (Auth, Session Isolation & Rules)

- **Thao tác demo:** Kiểm tra tài khoản chưa xác minh email bị chặn truy cập các luồng dữ liệu cá nhân; sau khi xác minh email, đăng xuất tài khoản A và đăng nhập tài khoản B.
- **Điểm nhấn trình bày:** Dữ liệu giữa các tài khoản được cô lập chặt theo `uid` và `sessionUid` ở client, kết hợp lớp bảo vệ `owner(uid)` và kiểm tra schema/giá trị trong `firestore.rules`.

---

## 4. Bằng chứng kiểm thử (Test & Evaluation Evidence)

- **Tự động:** Trình chiếu kết quả `npm run typecheck` (không lỗi), `npm run test:core` (**282/282** test đạt) và `npm run bench:ai-05` (độ lệch calo trung bình **7.68%**, độ trễ TB **79.24 ms** / Max **121.57 ms**).
- **Thiết bị thật & tài liệu:** Đối chiếu các biên bản `docs/QA_Device_15_12.md`, `docs/QA_Device_16_12.md`, `docs/QA_Fallback_17_12.md`, `docs/AI-05-eval.md` và `docs/Sprint_Summary_17_12.md`.
