# Demo EcoFit — báo cáo ngày 18/12/2026 (8–10 phút)

## Chuẩn bị trước buổi báo cáo

- Chốt commit ở Release_Gate_18_12.md, cài dependency, dùng tài khoản demo đã xác minh và cấu hình Firebase cục bộ. Không công khai thông tin đăng nhập.
- Chuẩn bị ảnh một món đã có trong bộ smoke test, video demo thật đã quay (nếu có), báo cáo JSON và ảnh/log teammate đã cung cấp. Không có video thì ghi chưa có, không coi tài liệu là video dự phòng.
- Chạy Android development/Expo Go và gateway theo IMAGE-02.md: Node 22+, ADB, USB. Hai PowerShell riêng; nhập key ở prompt của vision/start-qa.ps1, không đưa key vào EXPO_PUBLIC.

```powershell
# Terminal 1
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
.\vision\start-qa.ps1
# Terminal 2
adb reverse tcp:8791 tcp:8791
adb reverse tcp:8095 tcp:8095
$env:EXPO_PUBLIC_VISION_QA='1'
npx expo start --localhost --port 8095
```

Đăng nhập tài khoản demo đã xác minh email; app tự gửi Firebase ID token để gateway xác thực, không nhập mã ghép nối. Gateway giới hạn 30 lượt/giờ tính cả retry. Web/release thường không hiển thị ảnh vì __DEV__/Android; không chọn nhầm bản chạy. Xem giới hạn đầy đủ trong IMAGE-02.md. Dừng Metro khác cùng cổng nếu đang dùng, không đổi cấu hình Firebase để chữa lỗi gateway.

## 0:00–1:00 — Bài toán và kiến trúc (Member 1)

Nêu: sinh viên cần quản lý dinh dưỡng trong ngân sách. Gemini chỉ nhận diện nhóm món; nhóm xây danh mục, bộ tính khẩu phần, thuật toán thực đơn và lớp kiểm chứng. MODEL tự train chưa hoàn thành và đang tạm dừng, không trình bày là thành quả đã có.

```mermaid
flowchart LR
  A[Hồ sơ và ngân sách] --> B[Lọc và tối ưu thực đơn]
  P[Ảnh một món] --> G[Gemini qua gateway]
  G --> C[Nhóm món và catalog]
  B --> V[Kiểm chứng giá và dinh dưỡng]
  C --> Q[Chọn biến thể và gram]
  Q --> V
  V --> U[Người dùng xác nhận]
  U --> J[Nhật ký và tiến độ]
```

## 1:00–3:00 — Đóng góp tối ưu thực đơn (Member 1)

1. Mở gợi ý, dùng hồ sơ demo; để tái hiện đúng số trong báo cáo cần target 1.800 kcal. Nếu hồ sơ có target khác, nói số trên UI thuộc hồ sơ đó, không gán số liệu fixture.
2. Với 70.000đ và cho phép tự nấu, chuyển Cân bằng/Ưu tiên tiết kiệm. Đọc giá, kcal, macro và cảnh báo trên UI. Không hứa tất cả chế độ cho kết quả giống bảng benchmark.
3. Thử Chỉ mua ngoài 49.999đ: ngân sách thiếu; nâng lên 50.000đ có thể ghép ba bữa nhưng chưa đủ kcal. Chiếu báo cáo SC-05: 944,29/1.800 kcal, lệch 47,54%, chỉ có 5 tổ hợp trong catalog hiện tại.
4. Chuyển cho phép tự nấu 50.000đ: fixture cho 1.689,69 kcal/43.000đ. Giải thích catalog/giá/ràng buộc thay đổi miền nghiệm. Không chỉnh hồ sơ hoặc dữ liệu thật chỉ để khớp số.
5. Trình bày J cân bằng = .50E + .30M + .15(C/B) + .05V; tiết kiệm = .25E + .15M + .55(C/B) + .05V. Ba món khác nhau, đúng mode, tổng giá ≤ budget; validator tính lại trước lưu. Model không “học” các trọng số này.

## 3:00–5:00 — AI ảnh đến nhật ký thật (Member 2)

1. Thêm bữa ăn → chọn ảnh một món → xem preview → xác nhận đồng ý gửi → nhập mã phiên → nhận nhóm món.
2. Chọn biến thể từ catalog, nhập gram/0,5 suất. Giải thích AI không đo gram, giá hay macro; bộ tính chung tính theo định lượng đã xác nhận.
3. Bấm điền vào bữa, đối chiếu tổng rồi xác nhận lưu. Hủy trước xác nhận không được tạo bản ghi.
4. Nếu API/mạng lỗi: trình bày thông báo thật, chuyển tra cứu thủ công để hoàn thành luồng; dùng video đã quay nếu có. Không thay bằng ảnh/kết quả mô phỏng rồi nói là nhận diện trực tiếp.

## 5:00–6:00 — Luồng phần mềm hoàn chỉnh (Member 2)

Mở nhật ký và tiến độ; chỉnh lượng/xóa bản ghi demo nếu cần; kiểm tra cùng ngày Việt Nam. Trình bày Rules và cách ly UID bằng bằng chứng kiểm thử, không cần mất thời gian đăng ký/xác minh email trực tiếp trong buổi demo. Dọn dữ liệu demo do nhóm tạo, không xóa dữ liệu người dùng khác.

## 6:00–8:00 — Đánh giá và giới hạn (Member 3)

- 11 ca có thực đơn trong 17 SC: kcal 10.78%, macro 18.99%; baseline rẻ nhất kcal 34.96%, ngẫu nhiên 25.94%.
- 7,68% chỉ thuộc 7 ca benchmark. Bộ fixture riêng có 6 ca sinh được thực đơn, kcal 22.64%; không giấu các ca khó hoặc gọi tỷ lệ test pass là accuracy AI.
- Hiệu năng TB/p95/max 296.81/452.50/484.97 ms trên v24.9.0 Windows x64, 21 mẫu; mục tiêu <250 ms chưa đạt lần đo.
- Chiếu log test final và JSON có môi trường/mẫu số. Với số 95% nhận diện từ project ngoài: chỉ dùng khi có manifest/prediction/notebook để đối chiếu; nếu chưa có thì ghi rõ số teammate báo cáo/chưa xác minh độc lập.
- Nêu giá/dinh dưỡng ước tính, chưa chứng nhận dị ứng, chưa tự suy gram từ ảnh, chưa học hành vi, ảnh đang là tích hợp nội bộ qua USB.

## 8:00–10:00 — Hỏi đáp và dự phòng (cả nhóm)

**Vì sao 50.000đ lệch nhiều?** Trong miền mua ngoài hiện có, duyệt đủ tổ hợp vẫn tối đa 944,29 kcal; cho tự nấu mở thêm nghiệm. Không có nghĩa ngoài thực tế 50.000đ luôn thiếu. Mở rộng món giá rẻ đã xác minh và hỗ trợ món phụ là bước tiếp theo.

**Nhóm tự làm AI ở đâu?** Model nhận diện là Gemini; đóng góp nhóm ở hợp đồng/ánh xạ, tối ưu thực đơn, bộ dữ liệu và kiểm chứng/tích hợp. Chưa có model nhóm tự train; trình bày đúng phạm vi AI ứng dụng và bài toán tối ưu.

**Sao không chọn món sát kcal nhất?** Hàm mục tiêu còn cân nhắc macro, chi phí và đa dạng; kết quả không phải chỉ tối thiểu sai lệch kcal. Bảng đánh giá phải kèm các tiêu chí này.

**Mạng/API chết?** Dùng catalog, chọn gram và tính macro; báo lỗi thật và dùng bằng chứng/video đã có. Nếu Firebase offline, chỉ demo phần có thể đọc/tính; không giả vờ đã ghi lên cloud.
