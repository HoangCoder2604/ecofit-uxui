# Chuẩn bị MODEL/IMAGE

Trạng thái hiện tại: **Bị chặn**. Người dùng xác nhận ngày 14/12/2026 rằng nhóm chưa có ảnh thực phẩm, nhãn và thông tin quyền sử dụng. `image-manifest.json` có 0 ảnh; chưa huấn luyện hoặc đánh giá model nhận diện.

## Tệp và lệnh

- `image-manifest.json`: danh sách ảnh thực tế đã được kiểm duyệt; hiện rỗng.
- `image-config.json`: version, số lớp và số ảnh tối thiểu cho thử nghiệm; phân chia train/validation/test.
- Ảnh đặt trong `datasets/images/` hoặc thư mục dữ liệu riêng truyền qua CLI. Ảnh không được commit mặc định.
- Chạy `npm run prepare:images`. Báo cáo ở `docs/reports/image-readiness.json`: `blocked` nghĩa là thiếu dữ liệu, `invalid` là dữ liệu sai, `ready-for-baseline` mới đủ điều kiện khởi động thử nghiệm.
- Có thể chạy `node scripts/prepare-image-dataset.cjs <manifest.json> <thu-muc-anh>` với đường dẫn của nhóm.

## Mỗi phần tử images cần có

| Trường | Ý nghĩa |
| --- | --- |
| id | Mã ảnh duy nhất |
| foodId | ID dạng chuỗi trong foods.json v4; không tự gán kcal từ ảnh |
| relativePath | Đường dẫn nằm trong thư mục ảnh đã chỉ định; JPG/PNG/WebP, tối đa 20 MB |
| split | train, validation hoặc test |
| captureGroup | Nhóm cùng ảnh gốc/lần chụp; không trải qua nhiều split |
| sourceKind | real-photo; tài nguyên Figma/minh họa không dùng làm dữ liệu huấn luyện |
| sourceUrl | URL nguồn ảnh HTTPS có thể kiểm tra |
| license | Giấy phép hoặc thỏa thuận sử dụng thực tế, không đoán |
| permissionUrl | Bằng chứng điều khoản/quyền sử dụng HTTPS |
| permissionVerified | true sau khi người phụ trách xác minh quyền |
| labelVerified | true sau khi người phụ trách xác minh đúng món |
| reviewedBy | Người phụ trách kiểm duyệt |

Công cụ kiểm tra ID, đường dẫn/symlink trong thư mục ảnh, chữ ký định dạng, hash trùng và nhóm ảnh bị lẫn giữa các split. Kiểm tra kỹ thuật không thay cho việc người thật kiểm tra ảnh có đúng món, ảnh có đọc được đầy đủ và quyền sử dụng.

Ngưỡng khởi động hiện là ít nhất 3 lớp, mỗi lớp 20 train/5 validation/5 test. Đây là cấu hình thử nghiệm của đồ án, không phải chứng cứ độ chính xác hay quy mô nghiệm thu sản phẩm. Thay ngưỡng phải ghi version và lý do, không giảm để biến tập rỗng thành hoàn tất.

## Hợp đồng pipeline ảnh

Ảnh thật được xác nhận quyền/nhãn → xử lý kích thước RGB theo cấu hình model → classifier trả tối đa 3 cặp `{foodId, confidence}` → đối chiếu catalog/version → người dùng xác nhận món → người dùng nhập gram/phần → bộ tính dinh dưỡng chung → form xác nhận → bấm lưu nhật ký.

Model không được sinh kcal, macro, giá hoặc tự ước lượng gram rồi ghi Firestore. Ngưỡng confidence dự kiến 0,8 chỉ là điều kiện đề xuất danh sách, vẫn luôn yêu cầu xác nhận món và khẩu phần. Dưới ngưỡng, ID không tồn tại hoặc thiếu artifact hợp lệ thì chuyển sang tra cứu thủ công. Màn camera/AI ảnh vẫn nằm ngoài MVP cho tới khi có dữ liệu, artifact và bằng chứng nghiệm thu.

## Đầu việc tiếp theo khi có dữ liệu

1. Thu thập nguồn, quyền sử dụng và ảnh thật; điền manifest sau kiểm duyệt.
2. Chốt taxonomy ID và nhóm lần chụp; tách tập theo nhóm trước huấn luyện.
3. Chạy kiểm tra readiness và kiểm tra ảnh bằng thư viện giải mã ảnh thật ở pipeline huấn luyện.
4. Huấn luyện baseline; lưu cấu hình, seed, hash manifest, class mapping, model version và artifact.
5. Chạy đánh giá trên tập test chưa dùng để chỉnh model; báo top-1/top-3, confusion matrix, từng lớp và các lỗi khó.
6. Chỉ nối vào UI sau khi nghiệm thu pipeline xác nhận khẩu phần, lỗi mạng và fallback.
