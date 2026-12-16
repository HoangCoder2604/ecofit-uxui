# Báo cáo tổng hợp cuối sprint — Kiểm thử, Rules, AI-05 & giới hạn còn lại (17/12/2026)

## 1. Tổng hợp kết quả kiểm thử

- **Bộ kiểm thử lõi tự động (`npm run test:core`):** Đạt **282/282** bài kiểm thử (`0` lỗi), bao phủ tính toán dinh dưỡng/BMR/TDEE/Macro, quản lý phiên & hồ sơ, nhật ký đa thực phẩm, bộ lập kế hoạch bữa ăn (`meal-planner` & `planner-ui`), phạm vi MVP và sẵn sàng dữ liệu ảnh (`IMAGE-02`).
- **Kiểm tra kiểu dữ liệu (`npm run typecheck`):** `tsc --noEmit` hoàn tất không phát sinh lỗi kiểu.
- **Kiểm thử E2E & Fallback trên thiết bị thật:** Đã nghiệm thu qua các biên bản `docs/QA_Device_15_12.md`, `docs/QA_Device_16_12.md` và `docs/QA_Fallback_17_12.md` trên thiết bị Android thật qua Expo Go (`+07`).

---

## 2. Cơ chế bảo mật & phân quyền trong `firestore.rules`

- **Xác thực & xác minh email:** Hàm `owner(uid)` yêu cầu `request.auth != null`, khớp `request.auth.uid == uid` và `request.auth.token.email_verified == true`.
- **Quy tắc hồ sơ (`validProfile`):** Giới hạn danh sách trường hợp lệ, kiểm tra khớp `uid` và `email`, ép kiểu và khoảng giá trị cho `heightCm` (`80..250`), `weightKg` (`20..350`), `activityFactor` (`1.2..2`), `bodyFatMeasuredPercent` (`2..75`), `dailyBudgetVnd` (`1.000..10.000.000`), định dạng `birthDate` (`YYYY-MM-DD`), và kiểm tra `validAvoid` (`peanut`, `milk`) cũng như điều kiện hồ sơ hoàn chỉnh khi `setupComplete == true`.
- **Quy tắc dinh dưỡng & nhật ký (`validNutrients`, `validFoodBasis`, `validBasis`):** Kiểm tra miền giá trị hợp lệ cho calo và macro (`proteinGrams`, `carbsGrams`, `fatGrams`), ràng buộc nguồn dữ liệu (`per100g`, `source`, `quantityGrams`) và sai số làm tròn (`closeTo`).

---

## 3. Kết quả đánh giá bộ gợi ý thực đơn AI-05

- **Bao phủ đánh giá (`docs/AI-05-eval.md`):** Đánh giá 17 tình huống (`SC-01` -> `SC-17`), 12 ca sửa sai & phục hồi (`FIX-01` -> `FIX-12`), sai lệch năng lượng trung bình **7.68%** (đạt ngưỡng `<= 20.0%`), **100%** tuân thủ trần ngân sách ngày, **0%** rò rỉ dị ứng chưa xác minh và kiểm chứng phân bổ macro (`protein`, `carb`, `fat`) cùng trọng số `balanced` / `economy`.
- **Hiệu năng (`npm run bench:ai-05`):** Độ trễ sinh thực đơn trung bình **79.24 ms** / tối đa **121.57 ms** trên Node `v22.23.3` (`win32/x64`).

---

## 4. Các giới hạn còn lại của hệ thống

- **Dữ liệu ảnh thực tế (`IMAGE-02`):** Luồng nhận diện/ảnh vẫn đang ở trạng thái kiểm soát chặt và chờ bổ sung bộ ảnh thật có bản quyền đầy đủ trước khi huấn luyện/mở rộng thực tế.
- **Dữ liệu giá & thực phẩm catalog:** Giá tham chiếu và danh mục thực phẩm phụ thuộc dữ liệu catalog hiện hành, cần tiếp tục cập nhật định kỳ theo giá thị trường thực tế tại địa phương.
- **Môi trường mạng & phiên thiết bị di động:** Các thao tác ghi dữ liệu đám mây yêu cầu kết nối mạng ổn định và tài khoản đã xác minh email; các ca lỗi mạng tạm thời đã có cơ chế thông báo rõ ràng và thử lại.
