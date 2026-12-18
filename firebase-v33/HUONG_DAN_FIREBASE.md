# Bật sao lưu Firebase (tùy chọn)

Bản patch không tự thay thế Firestore Rules. App vẫn lưu 3 nhóm dữ liệu mới trên máy nếu chưa cấu hình Firebase. Cần dùng tài khoản Firebase có email đã xác minh.

1. Sao lưu rules hiện tại của dự án. Dùng file `food-backup.rules.txt` để bổ sung đúng block `match /users/{uid}/ecofit_food_backup/{backupId}` vào bên trong `match /databases/{database}/documents` của rules hiện tại. Block dùng hàm `owner(uid)` có sẵn trong repo gốc (kiểm tra UID và email_verified). Không mở quyền đọc/ghi công khai. `firestore.rules.example` chỉ là rules repo gốc đã thêm block, không phải bản sao rules production của nhóm.
2. Kiểm tra block với Firebase Emulator, tài khoản chính chủ và tài khoản khác, trước khi publish. Khi đã chắc chắn đúng dự án và giữ nguyên các rules hiện tại, publish rules đã hợp nhất trong Firebase Console hoặc theo quy trình deploy của nhóm.
3. Trong app: Khám phá EcoFit > Quản lý thực phẩm > Quản lý tủ lạnh > cuộn tới Đồng bộ Firebase. Chọn Sao lưu lên Firebase hoặc Khôi phục từ Firebase. Sao lưu ghi đè bản sao cloud sau xác nhận; khôi phục thay thế ba nhóm bản ghi trên máy sau xác nhận. Không tự hợp nhất xung đột hay đồng bộ nền. Chỉ thao tác khi đã xác định bản dữ liệu muốn giữ.
4. Bản sao ở `users/{uid}/ecofit_food_backup/v1`, giới hạn 200.000 ký tự JSON. Không bao gồm dữ liệu ảnh AI, nhật ký ăn chính, công thức hay nhóm mở rộng khác. Xóa dữ liệu trên máy không xóa bản sao cloud. Có thể xóa document này bằng Firebase Console theo quy trình quản lý dữ liệu của nhóm (không xóa document user).

Đã kiểm tra client backup/restore bằng SDK giả lập, chưa test Firebase Emulator hay deploy vào Firebase thật. Nếu báo thiếu quyền, kiểm tra đúng project, rules và email_verified. Không gửi API key Gemini hoặc file .env lên chat/GitHub.
