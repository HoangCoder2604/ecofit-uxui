# IMAGE-02 · Thử nhận diện một món trên Android qua USB

Bản nội bộ dành cho nhóm phát triển từ 18 tuổi. Tắt mặc định và chỉ bật trong bản phát triển Android. Không cung cấp tính năng này cho ứng dụng có khả năng được người dưới 18 tuổi sử dụng. Xem [điều khoản Gemini](https://ai.google.dev/gemini-api/terms). Để phục vụ học sinh, cần đánh giá phương án khác, chẳng hạn mô hình chạy trên thiết bị.

## Chạy thử

Dùng Node 22 trở lên, Expo Go SDK 58, ADB và một điện thoại Android đã cho phép gỡ lỗi USB. Trong thư mục dự án, dùng npm ci sau khi chuyển nhánh. Giữ nguyên cấu hình Firebase của ứng dụng. Chỉ dùng tài khoản thử đã xác minh. Trước khi gửi ảnh, kiểm tra đúng dự án Free Tier chưa bật thanh toán trong [AI Studio](https://aistudio.google.com/api-keys). Máy chủ không tự xác minh được gói thanh toán.

Trong PowerShell thứ nhất, chạy lệnh sau và nhập khóa khi được hỏi. Sao chép nguyên khóa vào clipboard; khi script hỏi cách nhập, gõ C rồi Enter để đọc clipboard mà không hiển thị khóa. Ô Read-Host ẩn ở một số terminal có thể nhận Ctrl+V như ký tự điều khiển. Không dán khóa vào mã, biến EXPO_PUBLIC, tệp cấu hình Expo hoặc nội dung chat. Gateway tự đọc project ID từ EXPO_PUBLIC_FIREBASE_PROJECT_ID trong các file .env của dự án, hoặc ECOFIT_FIREBASE_PROJECT_ID nếu thiết lập riêng ở máy chủ. Không cần nhập mã ghép nối.

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
.\vision\start-qa.ps1
```

Trong PowerShell thứ hai, chạy các lệnh sau. Nếu đang dùng Metro khác, mở đúng địa chỉ exp://127.0.0.1:8095 trong Expo Go.

```powershell
adb reverse tcp:8791 tcp:8791
adb reverse tcp:8095 tcp:8095
$env:EXPO_PUBLIC_VISION_QA='1'
npx expo start --localhost --port 8095
```

1. Đăng nhập bằng tài khoản Firebase đã xác minh email. Chọn Ăn uống → Thêm bữa ăn → tab AI món ăn → Chụp món / Chọn ảnh.
2. Chụp hoặc chọn ảnh một món. Kiểm tra ảnh xem trước. App tự gửi Firebase ID token tới gateway; gateway xác minh token trước khi gọi Gemini. Chỉ bấm đồng ý nếu ảnh được phép chia sẻ và không có người hoặc thông tin riêng tư. Dịch vụ miễn phí có thể dùng ảnh để cải thiện sản phẩm.
3. Chọn đúng biến thể. Kiểm tra gram, giá ước tính và các chỉ số trước khi điền vào bữa. Thử đổi gram và hủy để kiểm tra không ghi nhật ký. Chỉ lưu trên tài khoản thử nếu được phép ghi dữ liệu. Không suy đoán dị ứng từ ảnh.
4. Thử từ chối quyền camera, ảnh ngoài danh mục, mất kết nối, hủy giữa chừng và tra cứu thủ công. Nếu token hết hạn, app tự lấy lại token một lần. Nếu xác thực vẫn thất bại, đăng nhập lại tài khoản đã xác minh. Dừng hai tiến trình bằng Ctrl+C, đóng PowerShell thử nghiệm và gỡ các cổng bằng adb reverse --remove tcp:8791 và adb reverse --remove tcp:8095.

## Giới hạn và kiểm thử

### Thử riêng khi chưa hoàn tất hồ sơ

Giữ gateway Firebase Authentication ở cổng 8791. Thay bước khởi động Expo trong PowerShell thứ hai bằng các lệnh sau để mở màn hình thử riêng tại exp://127.0.0.1:8097.

```powershell
adb reverse tcp:8791 tcp:8791
adb reverse tcp:8097 tcp:8097
$env:EXPO_PUBLIC_VISION_QA='1'
$env:EXPO_PUBLIC_FIREBASE_APP_NAME='vision-sandbox'
npx expo start --localhost --port 8097
```

Đăng nhập bằng tài khoản thử đã xác minh email trong màn sandbox, sau đó chọn **Thử thêm bữa ăn → Chọn từ thư viện**. Màn hình này sử dụng trình sửa bữa ăn của ứng dụng. Thao tác lưu chỉ cập nhật trạng thái React trong phiên hiện tại. Đóng PowerShell sau khi thử và gỡ cổng 8097 bằng `adb reverse --remove tcp:8097`.

Ngày 15/12/2026, Redmi K20 Pro đã nhận diện ảnh mẫu 3da4da6e qua Gemini thật thành nhóm bánh mì. Danh mục v4 trả về 4 biến thể. Chọn bánh mì trứng rồi đổi từ 156 g xuống 78 g cho kết quả 314,16 → 157,08 kcal và 10.500 → 5.250 đ. Đã kiểm tra mở camera rồi hủy. Chưa chụp ảnh mới hoặc kiểm tra ghi Firestore trên thiết bị.

### IMAGE-02.9 và IMAGE-02.10

- Xem trước ảnh, xác nhận gửi rồi chọn thẻ món. Chọn 0,5 / 1 / 1,5 / 2 suất hoặc sửa gram. Bấm **Thêm vào bữa ăn** để tạo bản nháp, sau đó kiểm tra tổng trước khi lưu.
- Khi nhận diện, có thể hủy hoặc tra cứu thủ công. Sau 10 giây, màn hình báo đang chờ. Sau 80 giây, ứng dụng dừng chờ. Thử lại giữ ảnh đã chọn. Hủy không thu hồi ảnh đã gửi.
- Trên Redmi đã thử ảnh bánh mì từ thư viện và nút 0,5 suất. Kiểm thử tự động trong scripts/test-vision-ui.cjs dùng phản hồi mô phỏng để kiểm tra thử lại, chống bấm lặp, hủy, bỏ qua kết quả muộn và chuyển sang tra cứu thủ công.

### IMAGE-02.11 và IMAGE-02.12

- Ngày 15/12/2026 sau khi merge `origin/main` (`AI-01` v11 với 63 biến thể / 12 nhóm món), đã kiểm thử 12 ảnh đại diện đầu tiên của 12 nhóm từ `ecofit-image-ai/dataset/manifest.json` trên Redmi K20 Pro qua Gemini thật (sandbox cổng 8097 + `server.cjs` cổng 8791): **11/12 nhóm nhận diện đúng** ở lựa chọn đầu (`Cơm gà`, `Cơm sườn`, `Mì Quảng`, `Bánh mì`, `Xôi`, `Bánh cuốn`, `Bún thịt nướng`, `Mì xào`, `Miến`, `Cháo`, `Nui`); 1/12 ảnh (`0fb58bdc` – `com_chien`) trả trạng thái `outside` (*Món này ngoài 12 nhóm thử nghiệm. Hãy tra cứu thủ công.*, trùng với ca đã ghi nhận ở `IMAGE-01.7.md`). Ca `10_mien` kích hoạt và vượt qua trạng thái chờ lâu (*Vẫn đang chờ Gemini*).
- Trên bản đầy đủ (cổng 8095) với tài khoản thử đã xác minh email (mục tiêu `2.248 kcal/ngày`), đã kiểm thử trọn luồng thật: **Ăn uống → + Thêm món ăn → Chọn từ thư viện (`01_com_ga`) → Gemini nhận diện nhóm Cơm gà → chọn Cơm gà lát (335 g · 403,65 kcal · 40.000 đ) → chọn 0,5 suất (`167.5 g` → `201,83 kcal` · `20.000 đ`) → Thêm vào bữa ăn → Lưu bữa ăn lên Firestore**.
- Sau khi lưu: **Ăn uống** hiển thị `Đã ghi nhận 202 kcal`, `Còn lại 2.046 kcal`; **Trang chủ** hiển thị `202 / 2.248 kcal` (`9% mục tiêu`); **Tiến độ của bạn** (`ProgressDashboard`) cập nhật `202 kcal đã ăn · 0 ml nước`; tắt hẳn và mở lại Expo Go vẫn khôi phục đúng `202 / 2.248 kcal` và bản ghi `Bữa trưa · Cơm gà lát (167,5 g)` trong **Nhật ký ăn uống**.
- Kiểm thử tự động sau khi đồng bộ `origin/main`: `npm run typecheck` đạt, `npm run validate:design` đạt (`100` màn hình, `37` hộp thoại, `500` tài nguyên), `test-vision.cjs` + `test-vision-ui.cjs` đạt `9/9`, `npm run test:core` đạt `282/282`, `npm run test:all` (Firestore Emulator) đạt `387/387`.

### Phạm vi kỹ thuật

- Máy chủ Node chỉ lắng nghe 127.0.0.1 qua USB. Dùng Firebase ID token thay mã ghép nối; chỉ nhận tài khoản đúng project, email đã xác minh, không ẩn danh. Không triển khai công khai. Các giới hạn nằm trong bộ nhớ, không phải giới hạn chi phí của Google.
- Mỗi lần chỉ nhận một JPEG mã hóa base64 tối đa 2 triệu ký tự. Ứng dụng thu cạnh dài về tối đa 1024 px và mã hóa lại. Máy chủ kiểm tra định dạng cơ bản, không lưu ảnh, không gửi hồ sơ, UID hoặc tên tệp. Thư viện ảnh và bộ nhớ đệm thiết bị có thể chứa bản sao cục bộ.
- Tối đa 30 lượt gọi trong mỗi cửa sổ một giờ của gateway, gồm cả thử lại; thêm giới hạn theo UID và khoảng cách tối thiểu 5 giây cho mỗi UID. Gateway tiếp tục chạy khi sang giờ tiếp theo. Xác thực có giới hạn chung 60 yêu cầu/phút. Chờ tối đa 30 giây mỗi lượt gọi (gồm đọc JSON), tổng ngân sách xử lý Gemini 65 giây; thử lại tối đa hai lần khi lỗi mạng hoặc HTTP 503 nếu còn thời gian/lượt. Dừng khi gặp 429; không retry các HTTP 400/401/402/403/404. App dừng chờ ở 80 giây.
- Dùng đặc tả Gemini 3.1 Flash Lite từ IMAGE-01. Chỉ lấy trạng thái và thứ tự nhóm. Ánh xạ ID theo danh mục hiện tại. Bản main 2bd2d84 có 27 biến thể thuộc 7 nhóm. AI-01 3a4f5ac có 63 biến thể thuộc 12 nhóm. Thiếu nhóm thì chuyển sang tra cứu thủ công. Giá theo gram là ước tính tuyến tính theo suất.
- Chạy node --test scripts/test-vision.cjs để kiểm tra giao thức mô phỏng, sau đó npm run test:all với Firestore Emulator. Chạy lại 150 dự đoán Colab trên danh mục v11 cho 125 phản hồi có gợi ý và 25 phản hồi không tạo lựa chọn. Đây là kiểm tra ánh xạ, chưa đo lại độ chính xác với ảnh chụp thật.


### Chẩn đoán lỗi nhận diện (bản sửa 17/12)

Gateway mới in JSON với requestId, attempt, outcome, HTTP status, causeCode (nếu có) và elapsedMs. Không ghi API key, ID token, UID, ảnh hoặc nội dung lỗi gốc. Các loại lỗi được tách: timeout thật (504), mạng máy tính (502 GATEWAY_NETWORK), key/project/model bị từ chối (502 + mã phân loại), quota Google (429 GEMINI_QUOTA), giới hạn phiên hoặc gửi nhanh (429 SESSION_LIMIT/REQUEST_RATE_LIMIT). HTTP 400 có thể do key hoặc cấu hình request; không tự kết luận chỉ từ HTTP status.

Sau khi sửa server.cjs, terminal gateway đang chạy không tự reload. Ctrl+C → chạy lại vision/start-qa.ps1 → xác nhận YES, nhập key ẩn → kiểm tra dòng Firebase Authentication và đúng project ID → đăng nhập tài khoản đã xác minh trên app. Reload app từ Metro nếu thông báo vẫn là bản cũ. Nếu lỗi tiếp tục, lấy dòng JSON status/outcome để phân tích; không gửi API key hoặc ảnh chứa thông tin riêng tư vào log/chat. Không bật billing để chữa lỗi timeout.

Kết nối HTTPS không key tới host Google thành công chỉ chứng minh truy cập mạng cơ bản; chưa chứng minh generateContent, quyền key, hạn mức hoặc ảnh nhận diện thật thành công. Việc nghiệm thu bản chạy thật vẫn cần một ảnh do người dùng xác nhận gửi.


### Firebase Authentication thay mã ghép nối (18/12)

- Gateway dùng JOSE để kiểm tra chữ ký RS256 bằng chứng thư công khai Google, kiểm tra project/audience/issuer, UID, exp/iat/auth_time và email_verified. Không dùng service-account private key, không cần quyền quản trị Firebase CLI. App lấy ID token từ chính Firebase Auth singleton và làm mới một lần khi gateway báo token không hợp lệ/hết hạn hoặc claim xác minh email chưa cập nhật.
- Gateway tải chứng thư từ endpoint HTTPS cố định của Google, lưu đệm theo Cache-Control, có thời gian chờ và xử lý xoay khóa. Không chấp nhận token không ký, token Auth Emulator, PIN cũ hoặc tài khoản ẩn danh. Lỗi lấy chứng thư là AUTH_UNAVAILABLE; chưa gọi Gemini trong trường hợp này.
- Việc xác minh này kiểm tra chữ ký/thời hạn, không tra cứu thu hồi token hoặc trạng thái disabled tức thời qua Admin API. Token đã cấp có thể còn hợp lệ đến khi hết hạn. App ngăn yêu cầu và bỏ kết quả muộn sau khi đăng xuất/đổi tài khoản. Nếu triển khai ngoài USB/loopback cần thiết kế backend HTTPS và cơ chế quản trị phiên phù hợp.
- Bản sandbox cũ không có tài khoản nay cũng phải đăng nhập Firebase; lưu món trong sandbox vẫn chỉ là trạng thái tạm, không ghi nhật ký.
- Sau cập nhật phải dừng gateway cũ rồi chạy lại script và reload app. Gateway đang chạy không tự nạp code mới. Không cần sửa Firestore Rules cho thay đổi xác thực gateway này.
- Tài liệu giao thức: [Firebase — Verify ID tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [JOSE — jwtVerify](https://github.com/panva/jose/blob/main/docs/jwt/verify/functions/jwtVerify.md).
- Các kết quả thiết bị ngày 15/12 ở trên là lịch sử của bản trước khi đổi xác thực; không coi đó là nghiệm thu thiết bị cho bản Firebase Authentication mới. Kiểm thử mới dùng token ký RSA và Gemini giả lập; đã kiểm tra tải/đọc chứng thư công khai Google trên máy gateway.

Chạy kiểm thử liên quan: `npm.cmd run test:vision`. Khởi động lại gateway, đăng nhập app rồi kiểm tra một ảnh được phép gửi để nghiệm thu trên điện thoại.
