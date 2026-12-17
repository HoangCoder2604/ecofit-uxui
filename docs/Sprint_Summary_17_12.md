# Tổng kết sprint cho báo cáo 18/12/2026

Ngày chốt nội dung 17/12; catalog v11. AI hiện tại: Gemini API nhận diện nhóm món + thuật toán tối ưu thực đơn có ràng buộc do nhóm xây dựng. Không có model nhóm tự train đang chạy, không học sở thích từ lịch sử. MODEL tự train tạm dừng; không chấm nhãn/train trong sprint báo cáo.

## Kết quả đánh giá thống nhất

Nguồn chuẩn [AI-05-eval](AI-05-eval.md) và các JSON trong docs/reports, không dùng số chép từ mô tả PR cũ:

- SC: 17/17 trạng thái; 11 ca có thực đơn, lệch kcal 10.78%, macro 18.99%. Protein 32.56%, carb 12.12%, fat 12.30%.
- 7 ca benchmark: kcal 7.68%; không gán số này cho toàn bộ 17 ca.
- Bộ planner-cases riêng: 6/17 ca có thực đơn, kcal 22.64%, macro 29.18%; hard gates đạt, soft kcal trung bình chưa đạt 20%.
- 11 ca chung: rẻ nhất kcal 34.96%, ngẫu nhiên 25.94%. Đây là đánh giá trên tình huống định sẵn, không phải accuracy hoặc khảo sát người dùng.
- Benchmark hiện hành: TB 296.81/p95 452.50/max 484.97 ms, 21 mẫu, Node v24.9.0 win32/x64, CPU 11th Gen Intel(R) Core(TM) i5-11320H @ 3.20GHz. Mục tiêu <250 ms chưa đạt lần đo này; JSON có từng mẫu và timestamp.

## Đóng góp kỹ thuật

1. Catalog 351 mục/203 nguyên liệu/148 công thức; ánh xạ ảnh 12 nhóm/63 biến thể. Kiểm soát dữ liệu nguồn, giá tham chiếu và giá cá nhân.
2. Gợi ý tối ưu năng lượng, macro, chi phí và đa dạng với ngân sách/hạn chế là ràng buộc bắt buộc. Duyệt tổ hợp miền hữu hạn, giữ tối đa 20 phương án; không gọi là model học máy hoặc cam kết tối ưu toàn cục ngoài miền.
3. validatePlan tính lại từ ID catalog và bộ tính khẩu phần chung; xác nhận trước ghi nhật ký. Không tin calo/gram/giá do Gemini đoán.
4. Firestore owner/schema rules, dọn trạng thái theo tài khoản, tải/lỗi/offline và retry theo account/ngày. Các biên bản thiết bị là bằng chứng teammate báo cáo, phân biệt với kiểm thử tự động của release.

## Giới hạn phải nêu

- Mua ngoài 50.000đ/1.800 kcal chỉ có 5 tổ hợp, cao nhất 944,29 kcal; cùng budget cho tự nấu có top 1.689,69 kcal/43.000đ. Không suy diễn thành chi phí ăn uống tối thiểu ngoài thực tế.
- Thông tin dị ứng chưa xác minh hoàn chỉnh: hệ thống chặn gợi ý khi có hạn chế, không chứng nhận món an toàn. Giá/nutrition có ước tính, không được nói đã xác minh toàn bộ.
- Gemini là dịch vụ bên ngoài; phần ảnh chỉ bật Android development/Expo Go + gateway USB, không phải chức năng có sẵn trong web hoặc APK release thông thường.
- 114/120 top-1 và 115/120 top-3 ảnh là số teammate ghi nhận trong project IMAGE-01 bên ngoài; manifest/notebook/prediction gốc chưa nằm trong repo này. 11/12 ảnh trên Redmi là smoke test; 125/150 ánh xạ được không phải accuracy 83,33%. Nếu chưa có artifact gốc, slide ghi nguồn/chưa kiểm chứng độc lập hoặc không dùng số này làm KPI chính.

## Nghiệm thu và demo

Số test/commit release và lệnh chạy ở [Release Gate](Release_Gate_18_12.md). Kịch bản ở [Demo ngày 18](Demo_Script_18_12.md). Không dùng lại 282/282 của bản cũ làm kết quả bản cuối. Không retest điện thoại trong lượt sửa này theo yêu cầu người dùng; gom ảnh/log/video teammate đã có. Không đưa API key, email/mật khẩu hoặc dữ liệu người dùng thật vào slide/log công khai.
