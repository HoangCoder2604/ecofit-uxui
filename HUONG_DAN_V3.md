# EcoFit V3.3 - Source patch tích lũy

## Cài vào app
Sao lưu dự án hiện tại. Giải nén ZIP, mở thư mục EcoFit_App_V3_3_Patch, copy toàn bộ nội dung vào thư mục gốc chứa package.json của source GitHub EcoFit ban đầu hoặc V3.2. Chọn ghi đè các file trùng. Không dán vào riêng src. Patch không chứa .env, font, node_modules, package-lock.json, gateway hay file firestore.rules đang dùng. Giữ nguyên cấu hình và tài nguyên hiện tại.

Chạy ở thư mục gốc:
```
npm install
npm run typecheck
node --test scripts/test-v3.cjs scripts/test-v33-food.cjs
npm run validate:design
npx expo start --clear
```

## Phạm vi
76 route mở rộng, 24 màn chính ban đầu và 10 state hỗ trợ trong bộ Figma; giữ lại phạm vi MVP thực tế trong source (không bật lại 72 màn mock). Bảy route AI mở rộng bị loại bỏ, thay bằng: Vi chất dinh dưỡng; So sánh giá thực phẩm; Thay thế nguyên liệu; Quản lý tủ lạnh; Theo dõi hạn sử dụng; Nấu từ nguyên liệu có sẵn; Lãng phí thực phẩm. Truy cập từ Home/Cá nhân > Khám phá EcoFit > Quản lý thực phẩm. Thiết kế dùng lại palette và component V3.2, Light/Dark. Dữ liệu mẫu trong Figma không phải dữ liệu thật của người dùng.

AI Gemini gốc: giữ nguyên `vision/`, `src/services/vision.ts`, `src/components/VisionPicker.tsx`, `src/components/FoodPicker.tsx`. Tab AI của AddMealScreen vẫn có Chụp món/Chọn ảnh và các điều kiện QA cũ; chỉ bỏ nút Nhận diện mở rộng. Không bật hỗ trợ iOS mới, không sửa API model, không nhúng key. Cấu hình gateway riêng theo hướng dẫn gốc.

## Dữ liệu và logic
- Vi chất: nhập từ nhãn, tổng hợp theo đơn vị và ngày. Không tự suy đoán thiếu/đủ dưỡng chất.
- Giá: quy đổi theo khối lượng bán đã biết; bỏ giá thiếu dữ liệu/hết hàng. Đây không phải giá phần ăn được sau chế biến.
- Thay thế: cùng nhóm, cùng trạng thái, sắp theo giá; không đảm bảo thay thế tương đương hoặc an toàn dị ứng.
- Tủ lạnh: thêm/xóa lô thực phẩm, nhập khối lượng và hạn dùng. Muốn thay đổi một lô, có thể xóa và thêm lại bản ghi.
- Hạn dùng: sắp xếp theo ngày nhập, hiển thị số ngày còn lại; không khẳng định an toàn thực phẩm.
- Nấu từ nguyên liệu: so khớp tên và tổng khối lượng theo công thức cá nhân đã lưu; chỉ tính lô có hạn dùng hợp lệ và chưa qua hạn, không tự trừ tồn kho.
- Lãng phí: ghi khối lượng, chi phí và lý do; tổng hợp 7 ngày.
- Lưu trên máy theo UID. Bổ sung sao lưu/khôi phục thủ công 3 nhóm mới (pantry, micros, waste) theo Firebase UID; xem firebase-v33/HUONG_DAN_FIREBASE.md. Không có tự đồng bộ hay tự hợp nhất xung đột. Các dữ liệu mở rộng khác vẫn local. Giữ các tích hợp Firebase gốc (bữa ăn, nước, cân nặng, hồ sơ). Nhắc nhở vẫn là thiết lập lưu, chưa có thông báo hệ điều hành.

## Kết quả kiểm tra
119/119 test được chọn đạt (7 test mới và 112 test hồi quy/logic cũ), cú pháp 9 file TS/TSX đạt. validate-design gốc: 100 màn, 37 dialog, 500 asset. Prototype mock: 100 màn chính/theme, 10 state/theme, 1582 liên kết, không có đích thiếu. Xem APP_TEST_LOG.txt. Chưa chạy full typecheck có đủ dependency, Expo trên thiết bị, Firebase Emulator, gateway Gemini thật hay Figma Desktop. Không coi bản này đã được nghiệm thu production.
