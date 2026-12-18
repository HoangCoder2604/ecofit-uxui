# Thêm món và chỉnh sửa nhật ký

## Cách dùng

Mở **Thêm bữa ăn** từ màn Ăn uống hoặc **Thêm món** trong một card của nhật ký. Dropdown đầu màn hình chọn bữa; ngày ghi nhận giữ theo ngày đang xem trong nhật ký. Ngày quá khứ vẫn không cho thêm mới.

- **Tất cả**: món đã lưu từ những ngày trước, gộp các món trùng và lấy khẩu phần gần nhất. Không lấy món hôm nay hoặc bữa tương lai. Bấm `+`, nhập khẩu phần rồi **Đưa vào bữa**. Bản ghi cũ chỉ có tổng dinh dưỡng, không có dữ liệu trên 100 g, sẽ mở tìm kiếm theo tên để chọn thực phẩm có cơ sở tính đúng.
- **Thanh tìm kiếm**: dùng kho thực phẩm và logic tìm kiếm/khẩu phần hiện có của EcoFit. Món chọn được đưa vào bữa đang soạn, chưa ghi Firestore.
- **AI món ăn**: Chụp món / Chọn ảnh nối với VisionPicker hiện có, giữ bước kiểm tra món, khẩu phần và xác nhận gửi ảnh. Vẫn cần bản Android QA và gateway như trước.
- **Món của tôi / Công thức**: màn “Chưa khả dụng”.

Danh sách đang soạn ở cuối màn hình cho sửa khẩu phần hoặc bỏ món trước khi **Lưu bữa ăn**. Giới hạn mỗi lần lưu vẫn là 6 thực phẩm. Đóng màn hình sẽ bỏ bản nháp chưa lưu.

Trong nhật ký, **Chỉnh sửa bữa ăn** nằm cạnh **Sao chép bữa ăn**:

1. Kéo tay nắm `≡` lên/xuống hoặc sang card bữa khác. Khi kéo sát mép, danh sách tự cuộn.
2. Hoặc chọn một/nhiều món rồi **Chuyển bữa** / **Xóa món**. Checkbox đầu card chọn cả bữa.
3. **Hoàn tác** phục hồi thao tác trong bản nháp. Không có trường sửa macro trong màn chỉnh sửa này.
4. Chỉ **Xong** mới ghi thay đổi. Quay lại bỏ các thay đổi chưa lưu.

## Dữ liệu và Rules cần publish

Mỗi `meal_logs` có thêm `sortOrder` tùy chọn, số nguyên 0–10000. Bản ghi cũ không cần chuyển đổi; món thêm mới được nối sau các món đã sắp xếp. Khi chuyển riêng món từ bản ghi nhiều thực phẩm, giao dịch tách thành bản ghi từng thực phẩm, giữ nguyên snapshot dinh dưỡng, khẩu phần và ngày nhật ký. Bản ghi được tái sử dụng giữ `createdAt` cũ. Thay đổi không được ghi một phần; thử lại cùng lần xác nhận không tạo trùng.

Rules trong `firestore.rules` đã bổ sung cho phép `sortOrder` hợp lệ. Quyền truy cập vẫn theo chủ tài khoản và email đã xác minh. Cần publish Rules mới trước khi thử **Xong** trên Firebase thật:

```powershell
cd D:\EcoFitProject\ecofit-uxui
npx.cmd firebase login --reauth
npx.cmd firebase deploy --only firestore:rules --project ecofit-4abc2
```

Đăng nhập bằng tài khoản Google có quyền với `ecofit-4abc2`. Nếu CLI báo 403, kiểm tra tài khoản/quyền dự án. Có thể thay bằng cách mở Firebase Console → đúng project → Firestore Database → Rules, dán nguyên nội dung `firestore.rules` rồi Publish.

## Kiểm tra nhanh sau khi publish

1. Thêm hai món vào Bữa sáng; không có ghi mới cho đến khi bấm Lưu bữa ăn.
2. Mở Chỉnh sửa, chuyển riêng một món sang Bữa trưa, xóa món khác rồi bấm Xong. Đối chiếu từng món và tổng kcal/CFP.
3. Mở lại nhật ký và app: vị trí món phải được giữ đúng.
4. Thử chỉnh sửa rồi quay lại: dữ liệu cũ phải còn nguyên.
5. Kiểm tra Tất cả lấy món của ngày trước; tìm kiếm và AI vẫn xác nhận khẩu phần trước khi đưa vào bữa đang soạn.

Kiểm thử riêng: `npm.cmd run test:meal-workflow`. Toàn bộ kiểm thử tích hợp: `npm.cmd run test:all` (cần Java 21 cho Firestore Emulator).
