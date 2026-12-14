# Đặc tả AI-02: Bộ lọc dị ứng, ngân sách và các ca không có món hợp lệ

Cập nhật: 14/12/2026 · Phụ trách: Member 3 (Hồ sơ / Firebase / QA).

## 1. Phạm vi và dữ liệu đầu vào

- **Hồ sơ người dùng (`fields` từ màn 16 & màn 17):**
  - `dailyBudgetVnd`: ngân sách ăn uống hằng ngày (đơn vị: VND, số nguyên hợp lệ từ `1` đến `99.999.999` đồng).
  - `allergyStatus`: trạng thái hạn chế thực phẩm (`unspecified` | `none` | `avoid`).
  - `avoidedFoods`: danh sách mã thực phẩm cần tránh phân tách bằng dấu phẩy (hiện hỗ trợ `peanut` → `'đậu phộng'`, `milk` → `'sữa'`).
- **Kho thực phẩm (`src/data/foods.json` v4 — khu vực `VN-DN`):**
  - Tổng 232 mục (`183 ingredient`, `38 main`, `3 side`, `8 drink`), cập nhật `2026-12-13`.
  - Tất cả 232 mục đều mang `allergenStatus: 'unverified'` (nhãn dị ứng sơ bộ suy từ nguyên liệu, chưa kiểm chứng chéo gia vị/dầu ăn/dụng cụ tại điểm bán).

## 2. Quy tắc lọc dị ứng và xác nhận hạn chế

Áp dụng nguyên tắc **an toàn phòng ngừa (fail-safe)** qua hàm `restrictionStatus()` (`src/services/foodCatalog.ts`) và bộ điều khiển màn 32 (`src/components/BudgetPlanner.tsx`):

1. **Có ràng buộc dị ứng (`allergyStatus === 'avoid'` hoặc `avoidedFoods` khác rỗng):**
   - `restricted = true` → truyền `unrestricted = false` vào `suggest()`.
   - Hàm `restrictionStatus(food, avoid)` đánh dấu `excluded` cho các món có chứa thành phần phải tránh (`đậu phộng`: 9 mục, `sữa`: 9 mục) và đánh dấu `unverified` cho các món còn lại do chưa có xác nhận an toàn dị ứng từ điểm bán.
   - **Phản hồi UI:** Chặn hoàn toàn việc sinh thực đơn tự động và hiển thị thông báo: *"Bạn đã chọn tránh [đậu phộng / sữa]. Chưa có món được xác minh phù hợp."*
2. **Chưa xác nhận dị ứng (`allergyStatus === 'unspecified'`):**
   - `confirmed = false` → truyền `unrestricted = false` vào `suggest()`.
   - **Phản hồi UI:** Không tự suy diễn là không dị ứng; hiển thị thẻ hỏi trực tiếp *"Bạn có cần tránh thực phẩm nào?"* kèm 2 lựa chọn:
     - **"Tôi không cần tránh thực phẩm nào"** → đặt `confirmed = true` để mở khóa bộ gợi ý.
     - **"Tôi có thực phẩm cần tránh"** → điều hướng quay lại màn 17 để cập nhật hồ sơ.
3. **Đã xác nhận không dị ứng (`allergyStatus === 'none'` hoặc đã xác nhận trên màn 32):**
   - `unrestricted = true` → cho phép lọc tiếp sang điều kiện ngân sách và thời hạn giá.

## 3. Quy tắc lọc ngân sách, hình thức nấu và ghép thực đơn (`src/services/budget.ts`)

### 3.1. Điều kiện món hợp lệ (`eligible`)
Một mục trong `catalog.foods` chỉ được đưa vào tập ứng viên ghép bữa khi thỏa mãn đồng thời:
1. **Vai trò & cấu trúc:** `role === 'main'` (chỉ lấy 38 món chính; loại nguyên liệu rời, món thêm, đồ uống) và có `parts` (công thức thành phần).
2. **Đơn vị & tính hợp lệ của giá:** `price.unit === 'portion'` và `validPrice(price.vnd)` (`Number.isSafeInteger(vnd) && vnd > 0 && vnd <= 99_999_999`).
3. **Chế độ nấu (`buyOnly`):**
   - **Có thể tự nấu (`buyOnly = false`):** Lấy cả món bán sẵn tại quán lẫn 5 công thức tự nấu (`price.seller === 'ecofit'`, `price.kind === 'estimate'`).
   - **Chỉ mua ngoài (`buyOnly = true`):** Loại bỏ toàn bộ công thức tự nấu có `price.seller === 'ecofit'`.
4. **Độ tươi của giá (cửa sổ 90 ngày tính theo ngày Việt Nam `vietnamDateKey()`):**
   - `price.kind === 'personal'` (giá cá nhân người dùng tự nhập): **luôn hợp lệ**, không hết hạn.
   - `price.kind === 'estimate'`: dùng `price.checked`; giá niêm yết tại quán (`kind === undefined`): dùng `price.observed`.
   - Điều kiện hợp lệ: `0 <= (today - stamp) <= 90 * 86.400.000 ms` (chặn cả giá quá hạn trên 90 ngày lẫn mốc thời gian tương lai `age < 0`).

### 3.2. Thuật toán ghép 3 bữa & xếp hạng (`suggest()`)
- **Phân nhóm bữa:**
  - **Bữa sáng (`breakfast`):** Các món hợp lệ có `id` khớp `/^(bm-|xoi-|cuon-|yen-mach|banh-cuon)/`.
  - **Bữa trưa & tối (`mains`):** Các món chính hợp lệ còn lại; ghép cặp 2 món khác nhau (`i < j`) để đảm bảo đủ 3 món khác nhau/ngày.
- **Khẩu phần phụ có trả phí:** Nếu `target > 0`, thuật toán thử thêm tối đa `+1 suất` cho bữa trưa hoặc bữa tối (`count = 2`) miễn tổng tiền không vượt `budget`.
- **Hàm chấm điểm (ưu tiên điểm thấp nhất, trả về tối đa 20 thực đơn):**
  - `score = |kcal - target| / target + 0.12 * (total / budget) + penalty`
  - `penalty = 0.06` nếu bữa trưa và bữa tối trùng tiền tố món hoặc trùng nguyên liệu chính từ `40 g` trở lên.

## 4. Ma trận các ca không có món / thực đơn hợp lệ (Edge Cases)

| Mã ca | Tình huống đầu vào | Kết quả từ `suggest()` / `restrictionStatus()` | Phản hồi bắt buộc trên UI (`BudgetPlanner.tsx`) |
| :--- | :--- | :--- | :--- |
| **EC-01** | Hồ sơ có dị ứng (`allergyStatus = 'avoid'`, chọn *Tránh đậu phộng* hoặc *Không dùng sữa*). | `restrictionStatus` trả `'excluded'` hoặc `'unverified'`; `suggest()` trả `plans = []`, `minimum = Infinity`. | Hiển thị thông báo chặn: *"Bạn đã chọn tránh [đậu phộng / sữa]. Chưa có món được xác minh phù hợp."* Không sinh thực đơn. |
| **EC-02** | Hồ sơ chưa xác nhận dị ứng (`allergyStatus = 'unspecified'`) và chưa xác nhận tại màn 32. | `unrestricted = false`; `suggest()` trả `plans = []`, `minimum = Infinity`. | Hiển thị thẻ hỏi *"Bạn có cần tránh thực phẩm nào?"* kèm 2 nút xác nhận. |
| **EC-03** | Ngân sách không hợp lệ (`<= 0`, rỗng, số thập phân, chuỗi không phải số, hoặc `> 99.999.999 đ`). | `validPrice(budget) = false`; `suggest()` trả `plans = []`, `minimum = Infinity`. | Hiển thị thông báo: *"Nhập ngân sách từ 1 đến 99.999.999 đồng."* |
| **EC-04** | Ngân sách hợp lệ nhưng thấp hơn mức tối thiểu có thể ghép 3 bữa (`budget < minimum`):<br>• Tự nấu: `minimum = 31.000 đ` (nhập `30.999 đ`).<br>• Chỉ mua ngoài: `minimum = 52.000 đ` (nhập `51.999 đ` hoặc `50.000 đ`). | `plans = []`, `minimum = 31000` (tự nấu) hoặc `52000` (chỉ mua ngoài). | Hiển thị thẻ **"Chưa ghép được 3 bữa"** kèm số tiền tối thiểu và khoản thiếu: *"Cần ít nhất [minimum] theo giá hiện có. Còn thiếu [minimum - budget]."* |
| **EC-05** | Toàn bộ giá trong catalog quá hạn trên 90 ngày (ví dụ `today = '2027-04-01'`) hoặc ngày hệ thống lùi về trước ngày niêm yết (`today = '2025-01-01'`), không có giá cá nhân. | `eligible = []`; `plans = []`, `minimum = Infinity`. | Hiển thị thẻ **"Chưa ghép được 3 bữa"** với thông báo: *"Chưa đủ món có giá trong 90 ngày gần đây."* |
| **EC-06** | Nguyên liệu cốt lõi bị thiếu giá (`price = null`, ví dụ mất giá cơm trắng `20445`) làm công thức tự nấu không tính được chi phí. | `applyPrices()` gán `price = null` cho món tự nấu liên quan và loại khỏi `eligible`. | Không tính giá `0 đ` cho món thiếu giá nguyên liệu; chỉ ghép từ các món còn đủ dữ liệu giá. |

## 5. Kiểm thử tự động

- Bộ kiểm thử đơn vị tại `scripts/test-ai-02.cjs` và `scripts/test-budget.cjs` bao phủ toàn bộ 6 ca biên (`EC-01` đến `EC-06`), đối chiếu `restrictionStatus`, ngưỡng ngân sách `30.999 / 31.000 đ`, `51.999 / 52.000 đ`, quá hạn 90 ngày và ghi đè giá cá nhân.
