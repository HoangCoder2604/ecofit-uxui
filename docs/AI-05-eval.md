# Báo cáo đánh giá bộ gợi ý thực đơn theo ngân sách (AI-05)

- **Phiên bản nền (`base`):** `origin/main` (`fe02a16` — đã tích hợp PR #5 và PR #7 / `IMAGE-02`)
- **Người thực hiện:** Nguyễn Văn Hoàng (Member 3 — Hồ sơ / Ngân sách / QA)
- **Ngày cập nhật:** 16/12/2026
- **Bộ kiểm thử chức năng:** `npm run test:core` (`scripts/test-ai-05.cjs`) — **282/282** bài test đạt (100%)
- **Công cụ đo hiệu năng tách riêng:** `npm run bench:ai-05` (`scripts/bench-ai-05.cjs`)

---

## 1. Tổng hợp chỉ số KPI thực tế (trên cổng UI `recommendPlans`)

| Chỉ số đánh giá | Ngưỡng yêu cầu | Kết quả đo thực tế | Trạng thái |
| :--- | :--- | :--- | :--- |
| Tỷ lệ đạt 17 tình huống chuẩn (`SC-01` → `SC-17`) | 100% (17/17) | **17/17 (100%)** | Đạt |
| Tỷ lệ đạt 12 ca sửa sai & phục hồi (`FIX-01` → `FIX-12`) | 100% (12/12) | **12/12 (100%)** | Đạt |
| Tuân thủ trần ngân sách ngày (`total <= budget`) | 100% | **100.0% (0 vi phạm)** | Đạt |
| Độ lệch năng lượng trung bình so với `targetCalories` | ≤ 20.0% | **7.68%** | Đạt |
| Đánh giá sai lệch macro (`protein`, `carb`, `fat`) & trọng số `balanced`/`economy` | Nhất quán & hữu hạn | **Đã kiểm chứng khớp công thức `calculateMacroTargets`** | Đạt |
| An toàn dị ứng (`fail-safe` chặn gợi ý khi chưa xác minh) | 0% rò rỉ | **0% rò rỉ** | Đạt |
| Độ trễ sinh thực đơn (`bench:ai-05`, Node `v22.23.3` win32/x64) | Tối ưu < 250 ms | **TB 157.51 ms / Max 218.05 ms** *(giảm ~10× từ ~2.189 ms)* | Đạt |

---

## 2. Chi tiết 17 tình huống đánh giá (`SC-01` → `SC-17`)

| Mã | Tình huống kiểm thử | Ngân sách / Mục tiêu | Chế độ | Trạng thái `recommendPlans` | Kết quả |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SC-01` | Sinh viên tiết kiệm | 35.000đ / 1.700 kcal | Tự nấu + mua ngoài | `ready` | Đạt |
| `SC-02` | Mức tối thiểu tự nấu theo catalog hiện hành | 34.000đ / 1.600 kcal | Tự nấu + mua ngoài | `ready` (3 phương án) | Đạt |
| `SC-03` | Dưới ngưỡng tối thiểu tự nấu (`33.999đ` thiếu `1đ`) | 33.999đ / 1.600 kcal | Tự nấu + mua ngoài | `insufficient-budget` (`min = 34.000đ`) | Đạt |
| `SC-04` | Dưới ngưỡng tối thiểu chỉ mua ngoài (`49.999đ` thiếu `1đ`) | 49.999đ / 1.800 kcal | Chỉ mua ngoài | `insufficient-budget` (`min = 50.000đ`) | Đạt |
| `SC-05` | Mức tối thiểu chỉ mua ngoài theo catalog hiện hành | 50.000đ / 1.800 kcal | Chỉ mua ngoài | `ready` (5 phương án) | Đạt |
| `SC-06` | Giảm cân nữ văn phòng | 55.000đ / 1.400 kcal | Tự nấu + mua ngoài | `ready` (20 phương án) | Đạt |
| `SC-07` | Giảm cân chỉ mua ngoài | 65.000đ / 1.450 kcal | Chỉ mua ngoài | `ready` | Đạt |
| `SC-08` | Duy trì cân nặng chuẩn | 60.000đ / 1.850 kcal | Tự nấu + mua ngoài | `ready` (20 phương án) | Đạt |
| `SC-09` | Duy trì cân nặng chỉ mua ngoài | 75.000đ / 1.900 kcal | Chỉ mua ngoài | `ready` | Đạt |
| `SC-10` | Tăng cân / tập gym (tự động nhân đôi suất trưa/tối) | 85.000đ / 2.300 kcal | Tự nấu + mua ngoài | `ready` (20 phương án) | Đạt |
| `SC-11` | Tăng cân chỉ mua ngoài | 110.000đ / 2.400 kcal | Chỉ mua ngoài | `ready` | Đạt |
| `SC-12` | Ngân sách thoải mái (giới hạn top 20 phương án tối ưu) | 150.000đ / 2.000 kcal | Tự nấu + mua ngoài | `ready` (20 phương án) | Đạt |
| `SC-13` | Chưa hoàn thiện mục tiêu năng lượng (`target = 0`) | 60.000đ / 0 kcal | Tự nấu + mua ngoài | `missing-target` (chặn trên UI) | Đạt |
| `SC-14` | Dị ứng `đậu phộng` (`fail-safe` chặn gợi ý) | 80.000đ / 1.800 kcal | `unrestricted: false` | `restrictions-unverified` | Đạt |
| `SC-15` | Dị ứng `sữa` (`fail-safe` chặn gợi ý) | 80.000đ / 1.800 kcal | `unrestricted: false` | `restrictions-unverified` | Đạt |
| `SC-16` | Chưa xác nhận trạng thái dị ứng (`unspecified`) | 70.000đ / 1.750 kcal | `unrestricted: false` | `restrictions-unverified` | Đạt |
| `SC-17` | Ngân sách biên tối đa hợp lệ (`99.999.999đ`) | 99.999.999đ / 2.000 kcal | Tự nấu + mua ngoài | `ready` (20 phương án) | Đạt |

---

## 3. Chi tiết 12 ca sửa sai & phục hồi (`FIX-01` → `FIX-12`)

- **`FIX-01`**: Chuyển từ *Chỉ mua ngoài* (`49.999đ`, thiếu ngân sách) sang *Tự nấu* (`49.999đ`) → ghép thành công thực đơn 3 bữa.
- **`FIX-02`**: Tăng ngân sách *Chỉ mua ngoài* từ `49.999đ` lên mức tối thiểu `50.000đ` → ghép thành công phương án `50.000đ`.
- **`FIX-03`**: Chuyển trạng thái dị ứng từ `unspecified` sang xác nhận không dị ứng (`unrestricted: true`) → mở khóa gợi ý thực đơn.
- **`FIX-04`**: Từ chối ngân sách âm, `0`, `NaN`, hoặc vượt trần `99.999.999đ` (`invalid-input`) và phục hồi khi nhập lại hợp lệ.
- **`FIX-05`**: Từ chối ngày dữ liệu sai định dạng / không tồn tại (`2026-02-30`, `15/12/2026`, rỗng) và phục hồi khi truyền ngày hợp lệ.
- **`FIX-06`**: Loại bỏ các món có giá quá hạn (`> 90` ngày) hoặc ngày cập nhật ở tương lai khỏi phương án gợi ý.
- **`FIX-07`**: Chặn toàn bộ danh mục (`invalid-catalog`) khi `catalog.updatedAt > today`.
- **`FIX-08`**: Tự động nhân `2x` khẩu phần bữa trưa/tối khi mục tiêu năng lượng cao (`2.400 kcal`), giữ nguyên bữa sáng `1x`.
- **`FIX-09`**: Kiểm tra trực tiếp điểm phạt đa dạng (`components.variety = 1`) khi trưa và tối trùng nguyên liệu chính `>= 40g`, làm điểm `score` kém ưu tiên hơn thực đơn đa dạng (`variety = 0`).
- **`FIX-10`**: Bảo vệ an toàn sức khỏe: từ chối mục tiêu *Giảm cân* (`calculateHealth` trả `null`) khi `BMI < 18.5` hoặc mức thâm hụt chạm dưới sàn calo tối thiểu, cho phép chuyển sang *Duy trì cân nặng*.
- **`FIX-11`**: Xác thực công thức BMI và chặn đầu vào chiều cao/cân nặng không hợp lệ.
- **`FIX-12`**: Kiểm tra `restrictionStatus` với nhãn UTF-8 tiếng Việt (`đậu phộng`, `sữa`) trả về `'excluded'` cho món chứa dị nguyên và `'unverified'` cho món chưa có bằng chứng thành phần.