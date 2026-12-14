# GHÉP — Hồ sơ → mục tiêu → nhật ký (14/12/2026)

## Thay đổi

- Nhật ký hôm nay chỉ tải sau khi hồ sơ sẵn sàng. Chỉ công bố tổng sau khi cả bữa ăn và nước uống đã có kết quả cùng tài khoản/ngày.
- Lỗi đọc có thông báo cố định và nút thử lại. Khi lỗi không hiển thị 0 như dữ liệu thật hoặc kẹt ở Đang tải. Ngày không có bản ghi chỉ được coi là rỗng sau khi tải thành công.
- Lịch sử có nút thử lại tại đúng ngày đang chọn. Số đo, lịch sử và nhật ký có giới hạn chờ phản hồi đầu tiên 15 giây; lỗi quyền và kết nối có hướng xử lý.
- Hủy listener khi đóng, đổi ngày/tài khoản hoặc lỗi; phản hồi muộn không cập nhật phiên hiện tại.
- Lưu hồ sơ có trạng thái đang lưu, ngăn thao tác lặp, chỉ chuyển bước sau thành công. Lỗi giữ thông tin nhập và thông báo cho phép bấm lưu lại. Chỉnh tên và số đo cũng có trạng thái lưu/lỗi.
- Giữ nguyên bộ tính, Rules, schema, tài nguyên thiết kế, phạm vi MVP và chức năng ngân sách.

Giới hạn chờ trên áp dụng cho thao tác đọc. Ghi dữ liệu cần chờ Firebase xác nhận, không tự thông báo thất bại rồi gửi trùng khi kết quả ghi chưa rõ.

## Bằng chứng kiểm thử

- Kiểm thử listener: timeout, lỗi quyền, lỗi khởi tạo, retry, cleanup và callback cũ; tổng không công bố từ dữ liệu chưa đủ.
- Chạy effect/handler thật của App: chờ hồ sơ, retry nhật ký, giữ ngày lịch sử, lưu thất bại không chuyển bước, retry thành công mới chuyển, lưu lặp và tài khoản thay đổi.
- Kiểm tra hiển thị lỗi trên Home, Ăn uống, nhật ký, macro, năng lượng và nước.
- Firestore Emulator với Rules thật: tạo hồ sơ rỗng, chặn hoàn tất khi thiếu thông tin, lưu đủ hồ sơ, đổi goal giữ BMR/TDEE và đổi target; lưu bữa hai thực phẩm và nước; client mới khôi phục hồ sơ/nhật ký; sửa/xóa giữ ngày và timestamp tạo.
- Kiểm thử tự động không thay thế nghiệm thu toàn bộ tương tác trên điện thoại hoặc Firebase production.

## Nghiệm thu trên điện thoại

1. Đăng nhập; hồ sơ chưa hoàn thiện phải đi qua thiết lập, không hiện mục tiêu cá nhân giả.
2. Nhập hồ sơ, chọn mục tiêu, ngân sách và dị ứng. Lưu từng bước; không nhấn chuyển bước được khi đang lưu.
3. Tại Xem lại, lưu kế hoạch; vào nhật ký, thêm hai thực phẩm, lưu, sửa lượng ăn và kiểm tra tổng.
4. Đóng/mở app: mục tiêu và nhật ký vẫn đúng; chọn ngày cũ không làm đổi tổng Home hôm nay.
5. Khi tải lỗi, thông báo phải giữ trên màn hình. Khôi phục mạng/quyền rồi nhấn Thử tải lại tại nhật ký hôm nay và lịch sử ngày đang chọn.
6. Thử lưu hồ sơ bị từ chối trên môi trường thử: dữ liệu nhập còn nguyên, không chuyển bước; sửa nguyên nhân rồi bấm lưu lại.
7. Đổi tài khoản: không xuất hiện dữ liệu hoặc phản hồi từ phiên trước.

Không cần Publish Rules lại cho thay đổi này. Các kiểm tra tự động dùng project demo trên emulator.

Kết quả trước merge: 258/258 kiểm thử tích hợp pass, 0 fail, 0 skip; TypeScript, validate:design (100 màn hình/37 hộp thoại/500 tài nguyên), export web và git diff --check đều đạt.
