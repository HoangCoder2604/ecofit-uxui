# Rà main trước khi ghép sprint 14–15/12

Ngày kiểm tra: 15/12/2026. Main: fd22fb0, gồm PR #3 feature/hoang-member3 và PR #4 feature/ai-01-catalog-quality. Nhánh tích hợp: feature/sprint-14-15-12.

## Phát hiện và xử lý

| Phần | Phát hiện | Xử lý trong sprint |
| --- | --- | --- |
| Main: AI-02 EC-04 | Kỳ vọng ngân sách v4 và ngày 13/12 không còn phù hợp catalog v11 ngày 14/12 | Fixture ngày 15/12, biên 34.000đ tự nấu và 50.000đ mua ngoài, đối chiếu từng giá món |
| Catalog/giá cá nhân | Validator sprint cũ chỉ đổi kind rồi kiểm tra, không hỗ trợ bằng chứng benchmark/conversion/recipeCost v11 | Chế độ kiểm tra giá cá nhân riêng; tải từ xa vẫn dùng validator nghiêm ngặt, không chấp nhận personal |
| Giá kế thừa | Generator/validator sprint cũ chỉ xét ngày giá của món | Cùng dùng reviewPrices để kế thừa tình trạng nguyên liệu, giữ cảnh báo nguồn cũ/hết hàng trên UI |
| Xung đột | budget.ts và BudgetPlanner.tsx cùng thay đổi | Giữ tính điểm kcal/macro, lựa chọn cân bằng/tiết kiệm, validator và các cảnh báo mới |
| Hiệu năng | Sprint cũ lưu toàn bộ phương án rồi cắt 20 | Chèn vào danh sách tối đa 20, tái dùng mục tiêu macro và mức trùng nguyên liệu |
| Kiểm thử xếp hạng | Khóa cứng món thắng theo thuật toán kcal cũ | Đối chiếu ngân sách/thứ tự, kcal trong 10%, macro trung bình trong 30% cho các tình huống mẫu |
| Git | Gitlink ecofit-uxui không có .gitmodules; radio-fix.patch là patch lịch sử | Gỡ khỏi Git và ignore; giữ nguyên thư mục và patch trên máy |

## Phạm vi bảo toàn

Catalog v11 có 351 mục (203 nguyên liệu, 148 công thức), dữ liệu nguồn/dị nguyên, giá kế thừa và lockfile giữ nguyên so với main. Không đổi Firestore Rules, không deploy Firebase production. Giữ hồ sơ ngoại tuyến chỉ đọc, tự tải lại khi có mạng. Giữ 100 màn hình, 37 hộp thoại và 500 tài nguyên thiết kế.

## Kiểm tra

Main độc lập: 319/320 test đạt, lỗi duy nhất EC-04 nêu trên; TypeScript và validate:design đạt. Bản ghép đã xuất web thành công. Suite đầy đủ chạy qua scripts/run-integration.cjs với Firestore Emulator cục bộ project demo-ecofit, toàn bộ test-*.cjs, không bỏ qua các ca Rules.

Báo cáo AI: 17 tình huống, 12 thử nghiệm sửa sai; không vượt ngân sách, không gợi ý khi có hạn chế chưa xác minh, không sai số tổng, kết quả xác định, từ chối 100% kết quả sửa sai. Chất lượng dinh dưỡng là mục tiêu mềm và được cảnh báo khi lệch. MODEL/IMAGE vẫn blocked với 0 ảnh theo xác nhận của người dùng.

Chưa thao tác kiểm thử trực tiếp trên điện thoại trong phiên rà này; bằng chứng điện thoại trong tài liệu teammate là kết quả họ đã ghi trước đó.

Kết quả cuối của bản tích hợp: **377/377 test đạt, 0 lỗi, 0 bỏ qua**; TypeScript, validate:design, export web và git diff --check đều đạt. Toàn bộ suite chạy trên Firestore Emulator cục bộ. Main trên remote chưa được thay đổi trong bước kiểm tra này.
