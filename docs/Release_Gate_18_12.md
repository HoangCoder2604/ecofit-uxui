# Release gate — báo cáo 18/12/2026

Trạng thái: **ĐẠT cổng kiểm thử tự động trước merge** — 407/407 test, 0 lỗi/0 bỏ qua/0 hủy; TypeScript, thiết kế và export web/Android Hermes đều đạt. Đây không phải xác nhận mọi mục tiêu chất lượng dinh dưỡng/hiệu năng hoặc bằng chứng thiết bị đều hoàn tất.

Phạm vi: PR #8 đã sửa retry/AI-05, PR #9 đã sửa tổng kết/QA và bổ sung demo ngày 18; giữ sửa UI 9106d64 và khung MODEL 7499040 của main cục bộ. MODEL tự train tạm dừng; không train trong lượt này. Không chạy lại điện thoại theo yêu cầu người dùng.

Nguồn đánh giá: [AI-05-eval.md](AI-05-eval.md), [JSON AI](reports/ai05-evaluation.json), [benchmark](reports/ai05-benchmark.json), [phân tích khả thi](reports/planner-feasibility.json). Kịch bản [Demo_Script_18_12.md](Demo_Script_18_12.md). Kết quả [release-gate-18-12.json](reports/release-gate-18-12.json). Log đầy đủ được lưu trong workspace review: PR8-PR9-FINAL-tests-17-12.log, PR8-PR9-FINAL-web.log và PR8-PR9-FINAL-android.log.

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


## Bản đã kiểm tra

- PR #8 fix: 492a319; PR #9 candidate: 88ddcd7; ghép cùng main cục bộ 7499040 (gồm UI 9106d64 và khung MODEL).
- Tested tree: `911edced0f6a447b29ca88b77d68a33cb3274c8e`. Khi ghép vào main, giữ toàn bộ script test cũ và mới trong package.json; chỉ thay tài liệu/metadata sau gate, đối chiếu code với tree này trước push.
- Java Temurin 21.0.13.1+2, Node v24.9.0, Firestore Emulator demo-ecofit. Không triển khai Rules hay ghi database thật trong lượt test.
- Thiết kế: 100 màn hình, 37 hộp thoại, 500 tài nguyên. Android export là bundle Hermes .hbc, không phải APK.
- 11 test mới bao phủ retry và mẫu số/CLI đánh giá, feasibility và thông báo mục tiêu giảm cân. Bộ tổng hợp có thêm các test UI/MODEL đã có; không train model thật hoặc gọi Gemini thật.
- Các số 282/282 trong biên bản cũ là lịch sử, không dùng thay kết quả 407/407 này. Hiệu năng <250ms và các ca dinh dưỡng lệch lớn là giới hạn đã ghi trong AI-05-eval, không biến thành PASS chất lượng chỉ vì bộ test chạy thành công.
