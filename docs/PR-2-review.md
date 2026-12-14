# Review PR #2 — AI-01 integration

Ngày kiểm tra: 14/12/2026. Nhánh PR: `feature/ai-01-integration`.

## Các vấn đề đã sửa

1. Promise lưu giá tài khoản trước có thể ghi đè state của tài khoản sau, khiến kho bị kẹt chưa sẵn sàng. Chỉ cập nhật UI nếu khóa tài khoản vẫn còn hiệu lực.
2. Cache giá JSON bị hỏng không cho nhập lại giá. Khôi phục state rỗng kèm thông báo để người dùng lưu giá mới.
3. Form một thực phẩm trong PR chưa hỗ trợ chỉnh sửa bữa nhiều thành phần đã dùng trên app. Tích hợp picker 232 mục vào form nhiều thực phẩm: thêm nối tiếp, giữ khối lượng khi đổi đơn vị, lưu snapshot phần ăn và hỗ trợ nhật ký cũ.
4. Rules cho nhiều thành phần chưa nhận trạng thái dry/ready/portion và servingGrams. Cập nhật validator, giữ giới hạn sáu thành phần, quyền chủ sở hữu, ngày tạo và chặn tổng giả. Validator thành phần kiểm tra các trường được dùng, cho phép metadata thừa bên trong basis để nằm trong giới hạn 1.000 biểu thức cho sáu thành phần; serializer client chỉ lưu trường chuẩn.

## Kiểm tra

- Bộ tích hợp trên Firestore Emulator `demo-ecofit`: 233/233 pass, không bỏ qua ca nào. Các lỗi PERMISSION_DENIED trong ca từ chối ghi là kết quả mong đợi.
- Hai ca giá cá nhân được chạy trước sửa và đều thất bại, sau sửa đều pass.
- TypeScript, validate thiết kế (100 màn hình, 37 dialog, 500 asset), export web và diff whitespace đều pass.
- Không ghi dữ liệu hoặc deploy Firebase production khi review.

## Nghiệm thu sau cập nhật

- Publish file `firestore.rules` của bản hợp nhất; không dùng lại file patch Rules lịch sử trong docs.
- Khởi động Metro với cache sạch. Trên điện thoại: chọn nhiều thực phẩm, nhập gram/phần, lưu, mở lại, sửa và đối chiếu tổng ngày.
- Thử đổi tài khoản và giá cá nhân; kiểm tra dữ liệu không lẫn giữa các tài khoản.
- Gợi ý hiện là thuật toán theo quy tắc/ngân sách và dữ liệu có nguồn; chưa phải model AI đã huấn luyện. Món/giá ước tính vẫn cần nghiệm thu dữ liệu thực tế.
