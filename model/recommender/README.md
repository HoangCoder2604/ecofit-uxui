# MODEL-01 — Model xếp hạng món ăn

Trạng thái: **TẠM DỪNG tự train từ 17/12/2026 theo quyết định của nhóm; chưa train, chưa tích hợp vào ứng dụng**. Giữ mẫu CSV và pipeline để có thể tiếp tục sau; không cần chấm nhãn cho buổi báo cáo 18/12. UI hiện vẫn dùng thuật toán baseline-2. Không có điểm đánh giá tự sinh. Hồ sơ tình huống là giả lập, không phải lịch sử người dùng thật.

## Hợp đồng model

- Đầu vào: 9 đặc trưng theo thứ tự `featureNames` trong candidates.json: tỷ lệ kcal/P/C/F của một suất so với mục tiêu bữa, tỷ lệ giá so với ngân sách bữa, ưu tiên tiết kiệm, chỉ mua ngoài, bữa sáng, bữa trưa. Bữa tối có hai cờ bữa bằng 0.
- Mục tiêu bữa tạm phân bổ 25% sáng, 37,5% trưa, 37,5% tối. Đây là giả định thử nghiệm, cần ghi trong báo cáo. Mục tiêu macro lấy từ bộ tính chung của EcoFit.
- Đầu ra: điểm phù hợp 0–4 để xếp hạng món; không phải xác suất, không tự suy ra gram, không thay công thức macro.
- RandomForestRegressor học từ nhãn người chấm. Khi tích hợp, chỉ xếp hạng các ứng viên đã qua lọc; mọi thực đơn phải kiểm tra lại bằng validatePlan trước khi hiển thị/lưu. Cần so sánh thực đơn cuối với baseline hiện tại trước khi bật.
- Chưa có đặc trưng sở thích món cụ thể/lịch sử, không tuyên bố cá nhân hóa theo hành vi. Bài toán hiện chỉ dùng dinh dưỡng, ngân sách, loại bữa và hai chế độ ưu tiên có sẵn.

## Dữ liệu và chấm nhãn

`data/candidates.json` đóng băng catalog v11, hash catalog, 36 hồ sơ giả lập, 108 tình huống bữa và 648 cặp tình huống–món. Mỗi tình huống có 6 ứng viên; một suất mỗi ứng viên. Chỉ lấy món qua bộ lọc hiện tại, ngày tham chiếu bằng ngày catalog, không khẳng định giá còn đúng ngày báo cáo. Nhãn không xác minh dị ứng hay nguồn giá.

Chia theo toàn bộ hồ sơ: 24 train / 6 validation / 6 test; ba bữa của cùng hồ sơ luôn cùng tập. Không được di chuyển dòng giữa các tập. Đây chỉ là giữ riêng tình huống, không phải đánh giá trên món chưa từng xuất hiện.

Mở CSV bằng Excel: Data → From Text/CSV → UTF-8 → delimiter comma. Chỉ sửa năm cột cuối: `rating_0_4`, `reviewer`, `reviewed_at` (YYYY-MM-DD), `label_source` (điền human), `note`. Không thay ID hoặc thông tin món; sai dữ liệu thì báo để version lại dataset trước khi chấm.

| Điểm | Ý nghĩa khi chấm một suất theo tình huống |
|---|---|
| 4 | Rất phù hợp: cân đối kcal/macro với mục tiêu bữa, giá phù hợp ưu tiên |
| 3 | Phù hợp, có một hạn chế nhỏ về dinh dưỡng hoặc giá |
| 2 | Chấp nhận được, có đánh đổi đáng kể; ghi lý do |
| 1 | Ít phù hợp, lệch nhiều hoặc chiếm ngân sách không hợp lý |
| 0 | Không nên gợi ý cho tình huống; ghi lý do cụ thể |

Đọc target/budget của bữa cùng số kcal/P/C/F và giá. Ưu tiên economy chú trọng tiết kiệm; balanced chú trọng dinh dưỡng. Mốc khẩu phần và giá là tham chiếu, không bắt buộc chấm bằng một công thức. Không chấm món theo sở thích riêng không có trong tình huống. Không cho điểm vì tên món hấp dẫn. Có thể nhiều món cùng điểm; không ép thứ hạng 0–4 đủ mọi mức trong từng nhóm.

Trước khi chia nhau: hai người chấm độc lập 3 tình huống train (18 dòng) trên bản sao, thống nhất các trường hợp chênh hơn 1 điểm rồi dùng cùng quy tắc. Giữ tên viết tắt người chấm và lý do cho các ca khó. Một người chấm train (432 dòng); người còn lại chấm validation/test (108+108 dòng). Có thể chia train theo scenario nếu cần. Người chỉnh model không dùng nhãn test để điều chỉnh; chỉ xem test ở lần nghiệm thu cuối. Nhãn là đánh giá của nhóm, không phải chuyên gia dinh dưỡng hoặc bằng chứng tương tác thật.

Không đưa điểm/giải thích baseline vào CSV chấm để hạn chế sao chép công thức. Lưu bản CSV gốc, không thay bằng nhãn tự sinh để đủ số lượng.

## Chạy

Từ thư mục gốc repo:

```powershell
# Đã có dataset: không chạy lại lệnh này vì script chủ động từ chối ghi đè.
node scripts/prepare-recommender.cjs

# Hiện sẽ trả status blocked, exit 2 vì chưa có nhãn.
python model/recommender/train.py --validate-only

# Sau khi đã chấm đầy đủ:
python -m venv model/recommender/.venv
model/recommender/.venv/Scripts/python -m pip install -r model/recommender/requirements.txt
model/recommender/.venv/Scripts/python model/recommender/train.py
```

Script kiểm tra dòng trùng/thiếu, ID, chia tập, reviewer, ngày và nguồn human. `--validate-only` không cần scikit-learn. Huấn luyện dùng seed 42, 48 cây, depth 6. Không tìm hyperparameter trên test. Kết quả: `artifacts/model.json` (cây đã học để triển khai offline) và `artifacts/evaluation.json` (hash đầu vào, phiên bản, MAE, NDCG@5 validation/test, baseline proxy và kiểm tra parity JSON). Baseline proxy là chấm từng món, không phải kết quả so sánh với cả ngày thực đơn production. Trạng thái sau train vẫn experimental-not-accepted; phải rà kết quả và nghiệm thu tích hợp.

## Trình tự còn lại

1. Chấm và rà nhãn; giữ riêng test, khóa hash bộ dữ liệu đã chấm.
2. Train, so sánh validation với baseline; ghi trung thực cả kết quả model kém hơn. Chỉ chạy test cuối khi đã khóa cấu hình.
3. Tích hợp suy luận cây JSON trong TypeScript, kiểm tra parity với Python; giữ baseline khi model thiếu/sai schema/catalog hoặc feature ngoài miền đã kiểm chứng.
4. Dùng model chọn ứng viên món, ghép đủ ba bữa; kiểm tra lại ngân sách, hạn chế và macro bằng code hiện có. So sánh cả ngày với baseline và chạy toàn bộ kiểm thử.
5. Lưu artifact, dữ liệu/nhãn, code train, môi trường và báo cáo. Chưa được đánh dấu MODEL hoàn tất ở bước tạo CSV.

## Kiểm thử chuẩn bị MODEL — 16/12/2026

- Test ứng dụng với Firestore Emulator: 396/396 đạt, 0 lỗi, 0 bỏ qua.
- Test pipeline Python: 7/7 đạt, gồm train/export trên fixture tạm và kiểm tra parity. Không phải kết quả train hoặc độ chính xác của model đồ án.
- Dataset thật: validator trả blocked (exit 2), đúng dự kiến vì toàn bộ nhãn đang trống.
- Model thật và tích hợp app vẫn chờ nhóm chấm nhãn.
