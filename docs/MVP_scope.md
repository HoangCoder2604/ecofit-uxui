# Phạm vi MVP ngày 14/12/2026

## Phần hiển thị

- Đăng ký, xác minh email, đăng nhập và khôi phục mật khẩu qua liên kết email.
- Hồ sơ, mục tiêu, mức vận động, ngân sách, dị ứng, BMR/TDEE/BMI và macro.
- Nhật ký ăn uống: nhiều thực phẩm, gram/phần, chi tiết bữa đã lưu, sửa/xóa và lịch sử theo ngày.
- Kho 232 mục được mở trong form thêm bữa; bộ lọc giá và giá cá nhân vẫn giữ.
- Gợi ý thực đơn theo ngân sách ở màn 32, có nhãn dữ liệu và giá ước tính.
- Nước uống, tiến độ và lịch sử cân nặng từ dữ liệu thật; giao diện sáng/tối.

## Phần tạm ẩn

OTP mẫu; AI chat, AI phân tích/lịch tập/báo cáo mẫu; camera và kết quả nhận diện giả; thẻ công thức và món gợi ý cố định; lịch thực đơn và danh sách mua sắm mẫu; tập luyện chưa có dữ liệu thật; đánh giá tư thế; thiết bị; ngủ, cảm xúc, stress, check-in, tương quan và các phân tích mô phỏng; thử thách, huy hiệu, phần thưởng, chia sẻ, khuôn viên và vườn; nhắc nhở và tùy chỉnh chưa áp dụng toàn app.

Ẩn menu ngữ cảnh cũ và danh mục 100 màn hình khi nhấn giữ. Deep link không mở được các màn mô phỏng. Chi tiết bữa chỉ hiển thị khi có bản ghi thật được chọn; mở trực tiếp chuyển về nhật ký.

## Cách thực hiện

`src/design/mvpScope.ts` kiểm soát phạm vi ở runtime. `NativeScene` dựng cây giao diện đã lọc; không sửa hoặc xóa screens.json, overlays.json, navigation.json, ảnh, SVG hay font. Các màn nguyên bản vẫn giữ để phát triển sau. Muốn bật lại một tính năng cần hoàn thiện luồng và kiểm thử trước khi thay đổi danh sách cho phép.

Nút tìm món ở màn Ăn uống mở form nhiều thực phẩm thật. Nút gợi ý trên màn Ăn uống/hoàn tất thiết lập vẫn mở BudgetPlanner. Nút giải thích BMI mở hộp giải thích thật. Nội dung khôi phục mật khẩu và gợi ý được sửa cho đúng hành vi đang có.

## Kiểm tra trước merge

- Tám ca mới cho phạm vi, các thẻ bị ẩn, nút được giữ, dữ liệu thiết kế không bị đổi, overlay và handler điều hướng/thêm bữa/gợi ý thực tế.
- Chạy bộ tích hợp đầy đủ trên Firestore Emulator project demo; TypeScript; validate:design; export web và git diff --check.
- Cần nghiệm thu hình thức và tương tác trên điện thoại sau cập nhật: Home, Ăn uống, gợi ý ngân sách, thêm/sửa bữa, nước uống, tiến độ, hồ sơ và sáng/tối. Kiểm thử tự động không thay cho nghiệm thu thiết bị.
- Thay đổi này không sửa Firestore Rules hoặc schema dữ liệu.

Kết quả bộ tích hợp trước merge: 241/241 pass, không có ca bỏ qua. TypeScript và validate:design đạt; giữ nguyên 100 màn hình, 37 hộp thoại và 500 tài nguyên gốc.
Export web và git diff --check đạt trước merge.
