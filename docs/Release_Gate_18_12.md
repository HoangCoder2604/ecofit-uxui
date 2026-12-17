# Release gate — báo cáo 18/12/2026

Trạng thái: đang kiểm thử bản ghép; chưa được phép coi là đã nghiệm thu hoặc merge cho đến khi cập nhật kết quả bên dưới.

Phạm vi: PR #8 đã sửa retry/AI-05, PR #9 đã sửa tổng kết/QA và bổ sung demo ngày 18; giữ sửa UI 9106d64 và khung MODEL 7499040 của main cục bộ. MODEL tự train tạm dừng; không train trong lượt này. Không chạy lại điện thoại theo yêu cầu người dùng.

Nguồn đánh giá: [AI-05-eval.md](AI-05-eval.md), [JSON AI](reports/ai05-evaluation.json), [benchmark](reports/ai05-benchmark.json), [phân tích khả thi](reports/planner-feasibility.json). Kịch bản [Demo_Script_18_12.md](Demo_Script_18_12.md). Log test/cấu hình môi trường và kết quả gate sẽ được chốt sau khi kiểm thử xong bản ghép.

## Lệnh kiểm tra bản ghép

```powershell
npm ci --no-audit --no-fund
npm run typecheck
npm run validate:design
npm run test:all
```

`test:all` dùng Firestore Emulator demo-ecofit, Java 21+; không dùng database thật. Nếu PATH mặc định trỏ Java 20, chọn JDK/JRE 21 đã cài trong terminal hiện tại; không sửa Java toàn máy để chạy test. Benchmark chạy riêng sau khi test đã kết thúc; không nhập số từ một môi trường khác để thay kết quả không đạt.

Để chạy web: `npm run web`. Để demo ảnh: theo [IMAGE-02.md](IMAGE-02.md) trên Android development/Expo Go + gateway/USB. Bundle .hbc không phải APK; web/release thông thường không có nút nhận diện ảnh. API lỗi thì dùng tra cứu thủ công; offline không giả vờ lưu được lên Firebase.

## Bằng chứng còn cần nhóm gom

Ảnh/log/video thiết bị đã có, model máy/OS, timestamp và mốc giao ngày; artifact gốc của IMAGE-01 (manifest/nhãn/nguồn ảnh, notebook/config, prediction). Chưa có các file này trong repo thì ghi chưa xác minh độc lập; đây không phải lỗi test ứng dụng và không được tự tạo bằng chứng thay thế. Không coi bảng PASS của teammate là kiểm thử thiết bị mới của người review.
