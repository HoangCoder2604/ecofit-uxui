# Biên bản kiểm thử thiết bị thật & Cổng kiểm tra ngày 15/12/2026

Phụ trách: Member 3 (Hồ sơ / Ngân sách / QA) · Nhánh: `feature/hoang-15-12` · Môi trường: Expo Go + Firebase thật (`ecofit-4abc2`)

## 1. Kết quả kiểm thử E2E trên điện thoại thật & email thật

| Luồng kiểm thử | Thao tác thực tế trên thiết bị | Kết quả |
| :--- | :--- | :--- |
| **1. Đăng ký & Email thật** | Đăng ký/xác minh qua hộp thư email thật trên Firebase Auth, đăng nhập và làm mới phiên. | ĐẠT |
| **2. Hồ sơ & Đồng bộ Radio** | Lưu hồ sơ, đổi mức vận động (`activityFactor` màn 14), ngân sách (`50.000đ` màn 16), dị ứng (màn 17); đăng xuất và đăng nhập lại khớp 100%. *(Ghi chú: Tần suất tập luyện tuần ở màn 15 chỉ là UI định hướng ngoài schema MVP trên `firestore.rules`, chỉ `activityFactor` được lưu để tính TDEE).* | ĐẠT |
| **3. Ngân sách & Thực đơn (Màn 32)** | Mức `50.000đ` *Chỉ mua ngoài* ghép đủ 3 bữa hợp lệ ngay (đạt ngưỡng tối thiểu `50.000đ` trên dữ liệu thực tế); chuyển *Tự nấu* hoặc `70.000đ` sinh thêm phương án và đổi thực đơn mượt mà. | ĐẠT |
| **4. Nhật ký, Nước & Tiến độ** | Thêm bữa 2 thực phẩm, thử Lưu nhanh, sửa định lượng/xóa món, thêm nước, ghi cân nặng; tắt/mở lại app giữ nguyên dữ liệu server. | ĐẠT |
| **5. Mất mạng & Thử tải lại** | Bật Chế độ máy bay khi tải nhật ký → hiện thông báo lỗi mạng (không hiện `0` giả); bật mạng và bấm **Thử tải lại** → khôi phục dữ liệu. | ĐẠT |
| **6. Đổi tài khoản** | Đăng xuất và đăng nhập tài khoản khác → dữ liệu tách biệt hoàn toàn, không rò rỉ phiên cũ. | ĐẠT |

## 2. Cổng kiểm tra trước khi Merge (Release Gate 15/12/2026)

- **Kiểm tra kiểu tĩnh (`npm run typecheck`):** Đạt (0 lỗi TypeScript).
- **Bộ kiểm thử tự động (`npm run test:core`):** Đạt **234/234** bài test (bao gồm `AI-02` và `AI-05`: 17 tình huống, 12 ca sửa sai, độ lệch calo 19.91% ≤ 20%, độ trễ TB 4.15 ms).
- **Kiểm thử thiết bị thật & email thật:** Đạt 6/6 luồng E2E trên Expo Go với Firestore thật.