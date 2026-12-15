# Bữa ăn gồm nhiều thực phẩm

## Luồng sử dụng

1. Mở Nhật ký ăn uống → thêm bữa ăn.
2. Chọn bữa sáng/trưa/tối/phụ và tên bữa (tùy chọn).
3. Tìm thực phẩm, chọn đúng trạng thái sống/chín/đóng gói, nhấn Thêm vào bữa.
4. Nhập lượng ăn cho từng dòng bằng gram hoặc số phần nếu thực phẩm có định nghĩa số gram/phần.
5. Thêm tiếp thực phẩm; bỏ dòng không dùng. App cập nhật kcal, protein, carb, fat và tổng khối lượng cả bữa ngay khi sửa.
6. Lưu một bản ghi bữa ăn chứa toàn bộ thành phần. Mỗi bữa tối đa 6 dòng thực phẩm.
7. Mở nhật ký theo ngày → Sửa để điều chỉnh từng khẩu phần hoặc bỏ/thêm thực phẩm. Ngày và thời điểm tạo bữa không đổi.

Form mới mặc định tự tính từ thực phẩm. Nhập tổng từ nhãn là lựa chọn bổ sung, đồng thời giữ khả năng sửa bản ghi thủ công cũ. Chuyển từ bản ghi thủ công sang tự tính cần tự chọn thành phần; app không đoán nguyên liệu từ tên bữa.

## Dữ liệu và công thức

- `items[]`: mỗi dòng có `name`, `quantityGrams` và `basis={foodId,state,source,per100g,servingGrams?}`.
- Kcal/P/C/F của dòng = chỉ số trên 100 g × số gram / 100.
- Chỉ số của bữa = tổng các dòng; `quantityGrams` của bữa = tổng số gram. Firestore chỉ lưu thành phần cho bữa tự tính; service tính lại tổng khi đọc, không lưu thêm bản sao tổng có thể lệch. Bản ghi thủ công cũ tiếp tục giữ tổng đã nhập.
- Không làm tròn trước khi cộng; chỉ định dạng khi hiển thị. Không suy ra kcal thực phẩm từ tỷ lệ macro mục tiêu ngày.
- Lưu snapshot nguồn và dinh dưỡng cùng dòng. Khi catalog thay đổi, mở lại bữa vẫn dùng snapshot đã ghi; chọn một thực phẩm mới dùng dữ liệu catalog hiện tại.
- Bản ghi một thực phẩm cũ có `basis` được mở thành một dòng. Bản ghi thủ công không có `basis/items` vẫn sửa theo tổng từ nhãn.
- Tổng ngày chỉ cộng tổng của mỗi bữa một lần; không cộng thêm lần nữa các dòng thành phần.
- Lưu bữa và toàn bộ thành phần trong cùng một document. Khi lỗi ghi, form giữ dữ liệu và báo lỗi; không lưu riêng lẻ từng dòng.

## Phạm vi kho dữ liệu

Theo sheet phân công:

- **P1-05**: xây dựng/chuẩn hóa kho thực phẩm: kcal, protein, carb, fat trên 100 g; khẩu phần; trạng thái sống/chín; nguồn. Hạn 14/12/2026.
- **P1-06**: tính dinh dưỡng theo lượng ăn, dùng kho P1-05.
- **AI-01**: bổ sung dữ liệu món/thực đơn, giá, nguyên liệu, dị ứng và ngày cập nhật. Hạn 15/12/2026.

Kho [AI-01 v11](AI-01.7.md) có 203 nguyên liệu và 148 món trong `src/data/foods.json`. Nút **Tra cứu thực phẩm** mở kho đầy đủ; chọn một mục sẽ thêm vào danh sách đang nhập. Hai mục gạo/cơm USDA cũ vẫn dùng được để tương thích nhật ký. Nguồn, trạng thái và định lượng mỗi phần được lưu cùng bữa. Dữ liệu món ước tính và giá ước tính cần đọc đúng nhãn nguồn; đây chưa phải chức năng nhận diện món bằng ảnh hay model AI đã huấn luyện.

## Kiểm thử và triển khai

```text
npm run test:core
npm run typecheck
npm run test:rules
npm run export:web
```

`test:rules` yêu cầu Java 21+ và Firebase CLI, chỉ dùng project demo-ecofit trên emulator.

File `firestore.rules` đã được cập nhật cho schema `items`; cần Publish phiên bản mới này vào Firebase thật trước khi lưu bữa nhiều thực phẩm. Phiên bản Rules cũ chưa cho phép trường này.

Kiểm thử thiết bị: thêm hai thực phẩm → đổi gram/phần → bỏ một dòng → lưu → mở lại → sửa → kiểm tra tổng ngày. Thử lượng rỗng/0/sai định dạng và không có kết quả tìm kiếm. Chưa coi kiểm thử tự động là nghiệm thu đầy đủ trên điện thoại.

## Kết quả kiểm tra 14/12/2026

- Bộ tích hợp đầy đủ: 233/233 pass, gồm 18 ca nhiều thực phẩm, 2 ca hồi quy giá cá nhân và kiểm thử Firestore Rules trên project demo.
- Kiểm tra sáu món chế biến có snapshot gram/phần, lưu/đọc/sửa/xóa, giữ ngày tạo, chặn tổng giả và hơn sáu thành phần.
- `npm run typecheck`, `npm run validate:design`, `npm run export:web`, `git diff --check`: pass.
- Kiểm thử tự động component dùng native host giả lập; cần nghiệm thu bản hợp nhất trên điện thoại.
- Firestore chỉ lưu `items` cho bữa tự tính; service tính lại tổng khi đọc. Bản ghi thủ công cũ vẫn giữ tổng ở cấp bữa.
- Publish `firestore.rules` mới để hỗ trợ đầy đủ trạng thái và gram/phần của catalog. Kiểm thử trên emulator không thay đổi Rules production.
