# Đặc tả AI-02 sau tích hợp sprint 14–15/12

Cập nhật 15/12/2026. Thay thế đặc tả dùng catalog v4; dữ liệu hiện tại là v11/schema 1, 351 mục: 203 nguyên liệu, 103 món chính, 25 món thêm, 20 đồ uống. Có 148 công thức. Tất cả còn unverified về dị nguyên.

## Ràng buộc

- Ngân sách nguyên từ 1 đến 99.999.999đ, ngày hợp lệ, catalog không ở tương lai. Mục tiêu năng lượng phải có trước khi hiển thị đề xuất.
- Chưa xác nhận không cần kiêng hoặc có bất kỳ hạn chế nào: không tự gợi ý. Nhãn dị nguyên trống không đồng nghĩa an toàn. Xác nhận trên màn hình gắn với tài khoản và hồ sơ hiện tại.
- Chỉ chọn main có parts, giá theo suất hợp lệ. Chỉ mua ngoài loại seller ecofit.
- reviewPrices kiểm tra cửa sổ 90 ngày bao gồm ngày thứ 90; chặn thiếu/hết hạn/tương lai. Giá conversion kế thừa giá đầu vào, công thức tự nấu kế thừa tình trạng nguyên liệu. Giá cá nhân dùng được nhưng giữ dữ liệu nguồn để kiểm tra cấu trúc.
- Nguồn cũ và hết hàng là cảnh báo hiển thị; không tự tuyên bố đã xác minh lại nơi bán.

## Ghép và kiểm tra

Ba ID khác nhau, sáng 1 suất, trưa/tối mỗi bữa 1 hoặc 2 suất nếu đủ ngân sách. Nhóm sáng theo ID bm-/xoi-/cuon-/yen-mach/banh-cuon. Xếp hạng bằng mục tiêu macro chung, sai lệch năng lượng, chi phí và trùng nguyên liệu; trọng số cân bằng/tiết kiệm tại budget.ts. Giữ tối đa 20 kết quả. Công thức và trọng số chi tiết tại AI_15_12.md.

validatePlan tính lại từ ID catalog qua bộ tính nhật ký; kiểm tra suất, tổng giá/kcal/P/C/F, hạn chế và giá hiện tại. Khi chọn món, kiểm tra lại rồi điền form để người dùng xác nhận lưu. Không tự ghi nhật ký.

## Các ca biên

| Ca | Kết quả |
| --- | --- |
| Có hạn chế hoặc chưa xác nhận | restrictions-unverified, không sinh món |
| Ngân sách/ngày sai | invalid-input |
| Chưa có mục tiêu | missing-target, hướng đến hồ sơ |
| Catalog sai schema/bằng chứng | invalid-catalog |
| Cho phép tự nấu 33.999đ | insufficient-budget, minimum 34.000đ |
| Chỉ mua ngoài 49.999đ | insufficient-budget, minimum 50.000đ |
| Đúng các mức tối thiểu trên | Có thực đơn, dinh dưỡng có thể lệch mục tiêu và phải cảnh báo |
| Giá hết hạn, không có giá cá nhân | no-eligible-foods |
| Thiếu giá trong catalog v11 | invalid-catalog; không tự coi là 0đ |
| Đề xuất sai giá/tổng/khẩu phần | Validator từ chối |

Các mức giá trên áp dụng bộ dữ liệu ngày 15/12/2026; không đảm bảo đủ mục tiêu dinh dưỡng. Các mốc 31.000/52.000đ của v4 đã lỗi thời.

Kiểm thử: test-ai-02.cjs, test-price-review.cjs, test-meal-planner.cjs, test-sprint-main-integration.cjs và suite Firestore qua npm run test:all. Mô hình ảnh vẫn bị chặn do chưa có dữ liệu ảnh/nhãn/quyền sử dụng.
