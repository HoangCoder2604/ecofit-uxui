# Báo cáo đánh giá bộ gợi ý thực đơn & tính toán AI-05 (15/12/2026)

Phụ trách: Member 3 (Hồ sơ / Ngân sách / QA) · Nhánh: `feature/hoang-15-12` · Script: `scripts/test-ai-05.cjs`

## 1. Bảng ngưỡng nghiệm thu & kết quả đo thực tế

| Chỉ số đánh giá | Ngưỡng yêu cầu | Kết quả đo thực tế | Trạng thái |
| :--- | :--- | :--- | :--- |
| Tỷ lệ đạt 17 tình huống chuẩn (`SC-01` → `SC-17`) | 17/17 (100%) | **17/17 (100%)** | ĐẠT |
| Tỷ lệ đạt 12 ca sửa sai & phục hồi (`FIX-01` → `FIX-12`) | 12/12 (100%) | **12/12 (100%)** | ĐẠT |
| Tuân thủ trần ngân sách ngày (`total <= budget`) | 100% phương án | **100.0%** (12/12 ca sinh thực đơn) | ĐẠT |
| Độ lệch năng lượng trung bình so với `targetCalories` | ≤ 20.0% | **10.65%** (đạt 80.09% độ khớp suất cố định) | ĐẠT |
| An toàn dị ứng (`fail-safe` khi `avoid` / `unspecified`) | 0% rò rỉ món chưa xác minh | **0%** (chặn 100% ca hạn chế) | ĐẠT |
| Thời gian phản hồi sinh thực đơn (`suggest()`) | TB < 50 ms, Max < 150 ms | **TB 23.13 ms / Max 108.25 ms** | ĐẠT |

## 2. Danh sách 17 tình huống đánh giá (`SC-01` → `SC-17`)

1. `SC-01`: Sinh viên tiết kiệm (tự nấu, 35.000đ, 1.700 kcal) → Ghép 3 bữa đạt chuẩn.
2. `SC-02`: Sinh viên mức tối thiểu tự nấu (34.000đ, 1.600 kcal) → Ghép 3 bữa đúng 34.000đ.
3. `SC-03`: Sinh viên dưới ngưỡng tự nấu (33.999đ) → Chặn ghép bữa, báo `minimum = 34.000đ`.
4. `SC-04`: Chỉ mua ngoài mức mặc định (50.000đ) → Chặn ghép bữa, báo `minimum = 50.000đ` (thiếu 2.000đ).
5. `SC-05`: Chỉ mua ngoài mức tối thiểu (50.000đ, 1.800 kcal) → Ghép 3 bữa đúng 50.000đ.
6. `SC-06`: Giảm cân nữ văn phòng (tự nấu, 55.000đ, 1.400 kcal) → Ghép 3 bữa đạt chuẩn.
7. `SC-07`: Giảm cân chỉ mua ngoài (65.000đ, 1.450 kcal) → Ghép 3 bữa đạt chuẩn.
8. `SC-08`: Duy trì cân nặng chuẩn (tự nấu, 60.000đ, 1.850 kcal) → Ghép 3 bữa đạt chuẩn.
9. `SC-09`: Duy trì cân nặng mua ngoài (75.000đ, 1.900 kcal) → Ghép 3 bữa đạt chuẩn.
10. `SC-10`: Tăng cân/tập gym (tự nấu, 85.000đ, 2.300 kcal) → Tự động thêm khẩu phần bữa chính.
11. `SC-11`: Tăng cân mua ngoài (110.000đ, 2.400 kcal) → Tự động thêm khẩu phần bữa chính.
12. `SC-12`: Ngân sách thoải mái (150.000đ, 2.000 kcal) → Giới hạn danh sách tối đa 20 phương án.
13. `SC-13`: Chưa xác nhận target kcal (`target = 0`, 60.000đ) → Xếp hạng thuần theo tỷ lệ chi phí.
14. `SC-14`: Dị ứng đậu phộng (`unrestricted = false`) → Chặn toàn bộ gợi ý (`plans = []`).
15. `SC-15`: Dị ứng sữa (`unrestricted = false`) → Chặn toàn bộ gợi ý (`plans = []`).
16. `SC-16`: Chưa xác nhận hạn chế ăn uống (`unspecified`) → Chặn toàn bộ gợi ý, yêu cầu xác nhận.
17. `SC-17`: Ngân sách biên tối đa hợp lệ (99.999.999đ) → Xử lý ổn định, không tràn số.

## 3. Danh sách 12 ca sửa sai & phục hồi (`FIX-01` → `FIX-12`)

1. `FIX-01`: Mở rộng chế độ từ *Chỉ mua ngoài (50k)* sang *Có thể tự nấu* → ghép thành công.
2. `FIX-02`: Tăng ngân sách mua ngoài từ 50.000đ lên 50.000đ (+2.000đ thiếu) → ghép thành công.
3. `FIX-03`: Người dùng xác nhận *"Không cần tránh thực phẩm nào"* từ trạng thái `unspecified` → mở khóa thực đơn.
4. `FIX-04`: Sửa ngân sách âm/0/thập phân về mức hợp lệ → khôi phục gợi ý.
5. `FIX-05`: Cập nhật giá cá nhân cho món hết hạn >90 ngày → tự động mở khóa lại món.
6. `FIX-06`: Sửa giá nguyên liệu cốt lõi (`20445`) → tự động tính lại và làm tròn bội số 500đ cho món tự nấu.
7. `FIX-07`: Bỏ qua giá cá nhân không hợp lệ (<=0 hoặc >99.999.999đ), giữ nguyên giá gốc.
8. `FIX-08`: Khôi phục nguyên liệu bị thiếu giá → món tự nấu trở lại danh sách `eligible`.
9. `FIX-09`: Áp dụng hệ số phạt `+0.06` khi bữa trưa và tối trùng tiền tố hoặc nguyên liệu chính ≥ 40g.
10. `FIX-10`: Tự động thêm 1 phần ăn cho bữa trưa/tối khi nhu cầu năng lượng cao (2.300 kcal).
11. `FIX-11`: Đổi mục tiêu từ *Giảm cân* (`lose_weight`) sang *Duy trì* (`maintain`) → giữ BMR/TDEE, cập nhật `targetKcal`.
12. `FIX-12`: Kiểm tra phân loại dị ứng chéo → không bao giờ gán nhãn `safe` khi chưa xác minh tại điểm bán.