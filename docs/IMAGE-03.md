# IMAGE-03.1 · Nhận diện món nội bộ

Chỉ dùng bản phát triển Android cho nhóm thử nghiệm từ 18 tuổi. Dùng dự án Gemini Free Tier riêng, tắt thanh toán. Không gửi ảnh cá nhân. Google có thể dùng dữ liệu để cải thiện dịch vụ miễn phí. Kiểm tra [điều khoản Gemini](https://ai.google.dev/gemini-api/terms) trước khi mở rộng.

## Đăng nhập và sử dụng AI

Tài khoản mới đăng ký nhận thư xác minh. Đăng nhập bằng email và mật khẩu. Nếu chưa xác minh, chọn Nhận diện món ăn trên hộp thoại xác minh để quét, xem khẩu phần hoặc tra cứu. Muốn lưu nhật ký, hãy xác minh qua email rồi đăng xuất và đăng nhập lại. Tài khoản đã xác minh vào Ăn uống → Thêm bữa ăn → AI món ăn. Không cần thêm email vào Cloudflare. Mỗi tài khoản xác nhận gửi tự động một lần trên từng thiết bị và có thể tắt lựa chọn này.

## C · Redmi qua USB

Tại thư mục dự án, chạy trong PowerShell sau khi cài thư viện bằng npm ci.

    .\vision\start-qa.ps1

Gõ YES nếu đáp ứng điều kiện. Tại mục Gemini key input, sao chép khóa rồi gõ C và Enter hoặc nhấn Enter để gõ ẩn. Giữ cửa sổ mở. Không chia sẻ khóa hay đưa khóa vào EXPO_PUBLIC.

Mở PowerShell thứ hai tại thư mục dự án. Khi chuyển về USB, bỏ riêng dòng EXPO_PUBLIC_VISION_GATEWAY_URL trong các tệp .env, kể cả .env.local.

    adb reverse tcp:8791 tcp:8791
    adb reverse tcp:8086 tcp:8086
    $env:EXPO_PUBLIC_VISION_QA='1'
    $env:EXPO_PUBLIC_VISION_GATEWAY_URL=''
    npx expo start --go --localhost --port 8086

Mở exp://127.0.0.1:8086 trong Expo Go. Vào Ăn uống → Thêm bữa ăn → AI món ăn → Chọn ảnh. Lần đầu xem ảnh và quyết định có bật gửi tự động hay không. Lần sau chọn ảnh mới để kiểm tra tự nhận diện. Muốn thu hồi, hủy trình chọn ảnh rồi nhấn Tắt gửi ảnh tự động. Nếu cần, chọn Tra cứu thủ công. Kiểm tra biến thể và khẩu phần trước khi thêm. Chỉ thao tác lưu bữa mới ghi nhật ký.

## D · Cloudflare Workers Free

Sau khi nghiệm thu C, dùng tài khoản Cloudflare Free và chọn tên miền phụ workers.dev. Không bật gói trả phí. Kiểm tra project Firebase ở vision/wrangler.jsonc. Trong thư mục vision chạy từng lệnh sau, nhập bí mật tại lời nhắc của Wrangler. Không lưu thông tin thật trong Git.

    npx wrangler@4.176.0 login
    npx wrangler@4.176.0 deploy --dry-run
    npx wrangler@4.176.0 deploy
    .\set-cloud-secrets.ps1

Script PowerShell gửi khóa Gemini và xác nhận Free Tier qua đầu vào chuẩn của Wrangler. Nhập YES nếu đủ điều kiện. Chọn C để đọc khóa vừa sao chép hoặc nhấn Enter để gõ ẩn. Không đưa khóa vào lệnh hoặc tệp .env của ứng dụng. Để tạm dừng, chạy npx wrangler@4.176.0 secret delete ECOFIT_ADULT_QA_FREE_TIER trong thư mục vision.

Trong cửa sổ chạy Expo ở thư mục gốc, thay YOUR-SUBDOMAIN bằng tên miền phụ thực của nhóm và khởi động lại Metro.

    $env:EXPO_PUBLIC_VISION_QA='1'
    $env:EXPO_PUBLIC_VISION_GATEWAY_URL='https://ecofit-vision-qa.YOUR-SUBDOMAIN.workers.dev'
    npx expo start --go --clear

Có thể lưu hai biến EXPO_PUBLIC ở trên trong .env.local (đã được Git bỏ qua) để dùng lại khi chạy Expo trên máy. Chỉ dùng URL Worker mà nhóm sở hữu. Không lưu khóa Gemini, email hoặc token vào ứng dụng.

Địa chỉ không có dấu / cuối. Dùng bản phát triển Android qua mạng nội bộ để thử khi rút USB. Máy chủ từ xa thay thế gateway USB, Expo Go vẫn cần kết nối Metro.

## Hạn mức và dữ liệu

Gateway xác minh chữ ký Firebase, dự án, thời hạn, UID và nhà cung cấp đăng nhập. Mọi tài khoản Firebase của dự án, kể cả chưa xác minh email, đều có thể gọi AI với token hợp lệ. Phiên ẩn danh bị chặn. Phạm vi nội bộ dựa vào việc nhóm kiểm soát phân phối ứng dụng và đăng ký. Gateway không kiểm tra tư cách thành viên nhóm hoặc độ tuổi. Ứng dụng lưu lựa chọn đồng ý theo tài khoản trên thiết bị. Gateway xử lý ảnh trong bộ nhớ. Không lưu ảnh vào Firestore. Bộ đếm chỉ lưu ngày, số lượt và mốc thời gian gần nhất.

Mỗi môi trường dùng chung 12 lượt trong 60 giây và 450 lượt mỗi ngày theo giờ Thái Bình Dương, kể cả lần thử lại. USB dùng vision/.qa-budget.json, Worker dùng một SQLite Durable Object. Hai bộ đếm độc lập. Khi chuyển sang D, dừng C và kiểm tra hạn mức thực tế của dự án, kể cả lượt dùng ngoài ứng dụng. Chờ kỳ đặt lại nếu cần. Theo dõi cả giới hạn CPU và số yêu cầu của Workers Free.

Chạy npm run test:vision, npm run test:core và npm run typecheck ở thư mục gốc. Kiểm thử lại tài khoản cũ, mới, chưa xác minh, phiên ẩn danh, hủy, mất mạng, tắt gửi tự động và xác nhận khẩu phần khi đổi môi trường.

Sau khi triển khai, từ thư mục gốc chạy lệnh dưới đây với tên miền của nhóm. Kiểm tra này yêu cầu hai phản hồi 401, gồm cả bước nạp chứng chỉ Firebase. Không dùng ảnh, khóa Gemini hoặc tài khoản người dùng.

    node scripts/check-vision-cloud.cjs https://ecofit-vision-qa.YOUR-SUBDOMAIN.workers.dev
