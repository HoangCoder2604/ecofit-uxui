# Biên bản nghiệm thu QA thiết bị thật & Release Gate (15/12/2026)

## 1. Thông tin môi trường & bản dựng kiểm thử
- **Người kiểm thử:** Nguyễn Văn Hoàng (Member 3 — Hồ sơ / Ngân sách / QA)
- **Nhánh & Commit:** `feature/hoang-15-12` (rebased trên `origin/main` `7c80abf`)
- **Môi trường kiểm thử tự động:** Node.js `v22.23.3` (`win32/x64`), TypeScript `tsc --noEmit` (0 lỗi), cổng `npm run test:core` (**282/282** pass), benchmark tách riêng `npm run bench:ai-05` (độ lệch calo trung bình **7.68%**, độ trễ TB **157.51 ms** / Max **218.05 ms**).
- **Môi trường kiểm thử thiết bị thật (E2E):**
  - **Thiết bị & Hệ điều hành:** Điện thoại Android thật chạy ứng dụng **Expo Go** (kết nối mạng Wi-Fi / 4G và chế độ máy bay để kiểm thử offline).
  - **Backend thật:** Firebase Authentication (xác minh email thật qua hộp thư Gmail) & Cloud Firestore production rules (`firestore.rules`).
  - **Phạm vi E2E thiết bị thật:** Đã nghiệm thu luồng đăng ký/xác minh email thật, lưu & khôi phục hồ sơ, màn hình gợi ý thực đơn theo ngân sách (Màn 32), nhật ký bữa ăn/nước uống/cân nặng, và cô lập dữ liệu khi đổi tài khoản. *(Lưu ý: Sau khi rebase thêm PR #6 / sprint macro từ `origin/main` `7c80abf`, các kiểm thử hồi quy của `meal-planner` và `planner-ui` đã được xác minh qua bộ tự động trên `main` mới; cần chạy lại smoke test ngắn trên Expo Go sau khi merge PR #5 vào `main`.)*

---

## 2. Kết quả kiểm thử E2E trên thiết bị thật

| Hạng mục kiểm thử | Kịch bản thao tác thực tế | Kết quả thực tế | Trạng thái |
| :--- | :--- | :--- | :--- |
| **1. Đăng ký & Xác minh Email thật** | Tạo tài khoản mới bằng email thật, mở liên kết xác minh trong hộp thư và đăng nhập lại trên Expo Go. | Chặn truy cập khi chưa xác minh; sau khi bấm liên kết xác minh, đăng nhập thành công vào luồng thiết lập hồ sơ. | Đạt |
| **2. Lưu & Khôi phục Hồ sơ Firestore** | Nhập thông số chiều cao, cân nặng, mức vận động (`activityFactor`), ngân sách ngày (`dailyBudgetVnd`), xác nhận dị ứng (`avoidedFoods`), đăng xuất và đăng nhập lại. | Toàn bộ lựa chọn Radio và trường số liệu được khôi phục chính xác từ Firestore. *(Tần suất tập luyện tuần ở màn 15 thuộc UI định hướng ngoài schema MVP trên `firestore.rules`.)* | Đạt |
| **3. Gợi ý thực đơn theo ngân sách (Màn 32)** | Kiểm tra mức `50.000đ` chế độ *Chỉ mua ngoài*, chuyển sang *Tự nấu*, và tăng ngân sách lên `70.000đ` / `100.000đ`. | Mức `50.000đ` *Chỉ mua ngoài* ghép đủ 3 bữa hợp lệ ngay theo dữ liệu giá hiện hành (đúng ngưỡng tối thiểu `50.000đ` của catalog); chuyển *Tự nấu* hoặc tăng ngân sách sinh thêm phương án và đổi thực đơn mượt mà. | Đạt |
| **4. Nhật ký bữa ăn, nước & cân nặng** | Thêm bữa ăn nhiều thực phẩm từ thực đơn gợi ý, dùng Lưu nhanh, chỉnh định lượng/xóa món, ghi lượng nước uống và cập nhật cân nặng. | Tổng calo/macro tự động tính lại chính xác theo định lượng mới và đồng bộ tức thì với Firestore. | Đạt |
| **5. Xử lý mất mạng (Chế độ máy bay)** | Bật chế độ máy bay trên điện thoại khi mở nhật ký/hồ sơ, sau đó tắt chế độ máy bay và bấm **Thử tải lại**. | Hiển thị thông báo lỗi mạng rõ ràng (không hiện số liệu 0 giả), không cho ghi đè dữ liệu lỗi; khôi phục đầy đủ sau khi có mạng và bấm **Thử tải lại**. | Đạt |
| **6. Cô lập dữ liệu giữa các tài khoản** | Đăng xuất tài khoản A và đăng nhập tài khoản B trên cùng thiết bị. | Toàn bộ trạng thái hồ sơ, nhật ký bữa ăn, nước uống và cân nặng của tài khoản A được xóa sạch khỏi bộ nhớ phiên, không rò rỉ sang tài khoản B. | Đạt |