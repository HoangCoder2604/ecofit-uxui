# Bàn giao công việc Member 2 và Member 3 — ngày 12–13/12/2026

Thứ tự triển khai: Member 2 (ăn uống) rồi Member 3 (hồ sơ, tài nguyên, phiên, tiến độ).

## Phạm vi

| Mã | Đã triển khai | Nghiệm thu trực tiếp |
|---|---|---|
| P0-04 | Màn nhận diện mẫu chỉ mở form trống, không ghi món mẫu | Nhấn nút từ màn quét; nhật ký không tăng cho tới khi tự nhập và lưu |
| P1-04 | API transaction sửa món, giữ ngày/tạo, Rules owner-only, nút sửa ở lịch sử/chi tiết | Thêm → sửa → xóa; tổng đúng và không chuyển ngày bản ghi cũ |
| P1-05 | Schema nguồn, trạng thái sống/chín/đóng gói, dữ liệu trên 100 g, phần có gram | Đối chiếu nguồn và trạng thái của thực phẩm đã chọn |
| P1-06 | Hàm khẩu phần chung, số phần → gram, giữ độ chính xác trước hiển thị | 50/100/150 g cho kết quả tuyến tính; rỗng/âm/0 bị chặn |
| P0-05 | Tải hồ sơ có timeout/lỗi/thử lại; không nuốt lỗi | Tắt mạng lúc tải, bật lại và thử lại; sai Rules không báo thành công |
| P0-06 | Khôi phục byte LF của SVG theo manifest, .gitattributes | validate:design; kiểm tra SVG trên thiết bị |
| P1-01 | Lưu/khôi phục goal, vận động, ngân sách, dị ứng | Đổi lựa chọn → lưu → mở lại; giá trị và lựa chọn khôi phục đúng |
| P1-03 | Không gán mục tiêu mẫu, banner hoàn thiện và chặn hoàn tất hồ sơ thiếu | Tài khoản mới hoặc hồ sơ cũ thiếu dữ liệu không có mục tiêu cá nhân giả |
| P1-08 | Chỉ lưu theme trên thiết bị; xóa state khi đổi UID; bỏ kết quả cũ; bảo vệ deep link | A → đăng xuất → B → mở lại: không thấy dữ liệu A |
| P1-07 | Ghi số đo cùng transaction hồ sơ; biểu đồ/list và tổng nhật ký thật | Sửa 2 lần cùng ngày chỉ một record; ngày kế tiếp tạo record mới |

## Hợp đồng dữ liệu

- Thực phẩm: `Food {id,name,state,per100g,source,servingGrams?,servingLabel?}`; `source={title,url,accessedAt}`. Dữ liệu trên 100 g phần ăn được đúng trạng thái. Không chuyển hệ số khô↔chín tự động.
- `calories` giữ kcal do nguồn công bố; không ép bằng P×4+C×4+F×9 do nguồn có thể dùng hệ số khác/fiber. Macro mục tiêu cá nhân vẫn dùng 4/4/9.
- Món đã ăn: dinh dưỡng **cho lượng ăn**, `quantityGrams?`; nếu từ catalog có snapshot `basis={foodId,state,source,per100g}`. Giá trị snapshot bảo toàn khi catalog thay đổi. Đổi sang nhập nhãn sẽ bỏ basis cũ.
- Sửa món giữ `dateKey`, `createdAt`, thêm `updatedAt`; service lấy UID từ phiên thật và Rules xác thực lại. Listener tự cập nhật tổng hôm nay/lịch sử; không cộng lại dữ liệu vào state bằng tay.
- Hồ sơ: `dailyBudgetVnd` là VND/ngày; `allergyStatus=unspecified|none|avoid`; `avoidedFoods` hiện hỗ trợ `peanut`, `milk`. `none/unspecified` phải có danh sách rỗng; `avoid` phải có ít nhất một mục.
- Số đo: `users/{uid}/measurements/{dateKey}` với `weightKg,heightCm,bodyFatMeasuredPercent,dateKey,createdAt,updatedAt`. Ngày theo Asia/Ho_Chi_Minh, một bản ghi mới nhất/ngày, giữ thời điểm tạo khi cập nhật. Không tự tạo số đo cho ngày chưa từng ghi.
- Tiến độ hiển thị tối đa 90 ngày có bản ghi gần nhất, biểu đồ 14 lần đo gần nhất. Điểm cách đều theo lần đo, không suy diễn ngày thiếu hoặc vận động giả.

## Nguồn catalog

USDA National Nutrient Database SR28 (2015), nhóm 20, NDB 20444 (gạo trắng sống, tr.331–333) và 20445 (cơm trắng không muối, tr.334–336):
https://www.ars.usda.gov/ARSUserFiles/80400535/Data/SR/SR28/reports/sr28fg20.pdf

Đối chiếu 13/12/2026. Các khẩu phần cup là số gram do USDA công bố, không coi là một bát Việt Nam. Bộ khởi đầu hai thực phẩm không thay thế catalog AI ngày 14–15.

## Chạy và nghiệm thu

1. Chạy `npm install`, `npm run test:core`, `npm run typecheck`, `npm run validate:design`.
2. Với Java 21+ và Firebase CLI, chạy `npm run test:rules`: môi trường demo cục bộ, không chạm Firebase thật.
3. Publish nội dung `firestore.rules` vào đúng project Firebase thử nghiệm. Chưa Publish thì các thao tác mới có thể báo permission-denied.
4. `npm start`: dùng tài khoản email đã xác minh. Hoàn thiện hồ sơ cũ thiếu ngân sách/dị ứng trước khi lưu kế hoạch.
5. Chạy các bước ở bảng trên trên thiết bị thật, đặc biệt mất mạng, mở lại app, chuyển tài khoản và giao ngày Việt Nam. Test tự động/emulator không thay cho nghiệm thu thiết bị.
6. Ghi kết quả và bằng chứng vào sheet. Chỉ đổi Hoàn tất khi cả code, kiểm thử và nghiệm thu thực tế đều đạt.

Không cần dữ liệu Firebase thật cho các bài kiểm thử cục bộ. Chưa triển khai AI/model hoặc các task ngày 14 trở đi trong thay đổi này.

## Kết quả kiểm tra ngày 13/12/2026

- `npm run test:core`: 169/169 pass (gồm hồi quy P0-01/P0-02/P0-03, khẩu phần, hồ sơ và callback tải phiên).
- `npm run test:rules`: 11/11 pass trên Firestore Emulator 1.22.0, project demo-ecofit, Firebase CLI 15.34.1, Java 21 portable. Các thông báo PERMISSION_DENIED trong ca assertFails là kết quả mong đợi.
- `npm run typecheck`: pass.
- `npm run validate:design`: pass, 100 màn, 37 hộp thoại, 500 tài nguyên.
- `npm run export:web`: pass.
- Web smoke check: deep link màn 61 khi chưa đăng nhập hiển thị yêu cầu đăng nhập; nút tiếp tục mở form đăng nhập; không ghi nhận lỗi JavaScript.
- Chưa Publish Rules vào project thật và chưa nghiệm thu toàn luồng trên điện thoại/Firebase thật. Không đánh dấu hoàn tất nghiệm thu chỉ dựa trên emulator.
- Số đo mới hợp lệ làm mục tiêu giảm cân cũ không phù hợp vẫn được lưu; trạng thái hoàn tất hồ sơ bị gỡ để chọn lại mục tiêu.