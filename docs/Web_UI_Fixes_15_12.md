# Sửa lỗi UI phát hiện khi QA web — 15/12/2026

Nền: main 805f5f9. Bản sửa đã lưu ở commit 9106d64; kết quả kiểm thử bản ghép hiện hành xem Release_Gate_18_12.md.

- Nhãn trợ năng của NativeScene đọc cùng hàm biến đổi văn bản với nội dung đang hiển thị. Các số kcal, macro, ngày sinh, nước, tên và bữa đã lưu không còn lấy chữ mẫu từ Figma. Giữ nguyên dữ liệu thiết kế và cơ chế xử lý nút.
- Điều kiện banner nhật ký và hồ sơ ép lỗi chuỗi sang boolean. Khi không tải và không có lỗi, nhánh JSX trả false thay vì chuỗi rỗng nằm trực tiếp trong View. Banner tải/lỗi và thử lại vẫn hoạt động.
- Khi mở hộp thành phần, màn bữa ăn phía sau tiếp tục dùng selectedMeal; nền được ẩn khỏi trình đọc màn hình trong thời gian modal hoạt động, trong khi nội dung modal vẫn dùng đúng món/gram đã lưu.
- Thêm scripts/test-web-ui-regressions.cjs (7 ca) vào test:core. Test toàn bộ tự thu thập file này qua run-integration.cjs.

## Xác minh

385/385 test đạt, 0 fail, 0 skip, trên Firestore Emulator cục bộ demo-ecofit. TypeScript, validate:design, export web và git diff --check đạt. Thiết kế vẫn có 100 màn hình, 37 hộp thoại, 500 tài nguyên.

Hồi quy renderer dùng cây màn hình thiết kế thực và callback văn bản lấy từ App: Home với số 0/có dữ liệu/đang tải; hồ sơ/ngày sinh/macro/tên; thẻ nhật ký thật/trống; nền và modal thành phần; banner tải/lỗi; khả năng ẩn nền modal.

Đã khởi động lại Expo web và mở tab mới để tránh bản bundle cũ. Điều hướng giới thiệu → đăng nhập → quên mật khẩu → quay lại: không ghi nhận console error trong tab mới, nhãn Gửi liên kết đặt lại mật khẩu khớp chữ hiển thị. Không gửi email reset. Các màn có dữ liệu tài khoản được kiểm chứng ở hồi quy renderer; chưa đăng nhập và chạy lại toàn bộ QA tài khoản thật sau bản sửa. Không tự đánh dấu offline/đổi tài khoản/điện thoại đã nghiệm thu.

Không sửa hồ sơ, nhật ký, Firestore Rules hoặc thông tin đăng nhập trong phiên sửa code này. Máy chủ web giữ tại http://localhost:8081.
