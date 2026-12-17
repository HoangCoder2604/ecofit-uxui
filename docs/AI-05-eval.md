# AI-05 — Đánh giá chức năng, dinh dưỡng và hiệu năng

Cập nhật 17/12/2026 trên catalog v11, hash `57ba2f0cd1af797d937c3bc4d26891ac9928d6d4c935b201a8b0fbff667c4162`. Nền PR #8 là main fe02a16; ngày tham chiếu tình huống 2026-12-17. Biên bản teammate ngày 15–16 được giữ ở QA_Device; số liệu dưới đây được đo lại bằng script, không chép số từ mô tả PR cũ.

## 1. Một bộ tình huống chuẩn, ba mẫu số khác nhau

Nguồn chuẩn: [ai05-scenarios.json](fixtures/ai05-scenarios.json), dùng chung cho test-ai-05, evaluate-ai05 và bench-ai-05. Các số tỷ lệ là sai lệch so với mục tiêu, không phải accuracy của mô hình học máy.

| Phạm vi | Mẫu số | Lệch kcal TB | Lệch macro TB | Diễn giải |
|---|---:|---:|---:|---|
| SC-01..SC-17 | 17 tình huống; 11 có thực đơn | 10.78% | 18.99% | 6 ca bị chặn không được đưa vào trung bình chất lượng |
| Benchmark thời gian | 7 ca xác định trong fixture | 7.68% | Không dùng để thay số macro toàn bộ | 7,68% chỉ áp dụng nhóm này |
| Bộ planner-cases riêng | 17 ca; 6 có thực đơn | 22.64% | 29.18% | 4/6 ca có lệch kcal ≤20%; hard gates đạt, không phải toàn bộ soft metric đạt |

Trên 11 ca SC có kết quả: sai lệch protein TB **32.56%**, carb **12.12%**, fat **12.30%**. Macro TB là trung bình các sai lệch tương đối P/C/F. Protein còn lệch đáng kể; không tuyên bố mọi thực đơn đáp ứng dinh dưỡng.

Hard gates: 17/17 trạng thái SC đúng; validator không phát hiện sai tổng/giá/khẩu phần trong phương án đã kiểm tra. Bộ planner-cases có 0 vi phạm ngân sách/hạn chế/tính toán/tính xác định, 12/12 đề xuất bị sửa sai bị từ chối. FIX-01..12 nằm trong test-ai-05; số tình huống không đồng nghĩa số test mà Node in ra. Dị ứng chỉ được kiểm tra theo cơ chế chặn gợi ý khi chưa xác minh, không chứng minh món an toàn dị ứng ngoài thực tế.

## 2. So sánh cùng 11 tình huống có kết quả

| Cách chọn | Lệch kcal TB | Lệch macro TB | Chi phí TB |
|---|---:|---:|---:|
| EcoFit balanced | 10.78% | 18.99% | 67,136đ |
| Rẻ nhất | 34.96% | 38.61% | 39,818đ |
| Ngẫu nhiên có ràng buộc | 25.94% | 30.77% | 70,914đ |

Rẻ nhất: sáng một suất món rẻ nhất, trưa/tối hai món chính khác ID rẻ nhất. Ngẫu nhiên: 10 lượt khả thi mỗi tình huống, seed 42, sáng một suất, trưa/tối một hoặc hai; tối đa 1.000 lần thử rồi dùng rẻ nhất nếu không có lượt hợp lệ. Cùng catalog/giá/bộ lọc/validator; đây là baseline đơn giản trên tình huống định sẵn, không thay đánh giá người dùng hoặc chứng minh trọng số tối ưu. EcoFit đổi một phần chi phí lấy độ khớp dinh dưỡng; không phải lúc nào cũng rẻ nhất hay sát kcal nhất.

## 3. Vì sao có ca lệch nhiều?

SC-05: mua ngoài 50.000đ, mục tiêu 1.800 kcal, chỉ có 5 tổ hợp hợp lệ từ 50 món đủ điều kiện (17 món sáng/33 món chính khác). Duyệt độc lập toàn bộ tổ hợp và lựa chọn suất cho thấy mức cao nhất cũng chỉ **944,29 kcal**, thiếu 855,71 kcal (**47,54%**). Không có phương án đủ kcal bị bỏ sót trong miền hiện tại.

| Chế độ, trần ngân sách | Số tổ hợp hợp lệ | Kcal app chọn | Kcal cao nhất có thể trong miền |
|---|---:|---:|---:|
| Mua ngoài 50.000đ | 5 | 944,29 | 944,29 |
| Mua ngoài 55.000đ | 13 | 944,29 | 1.024,61 |
| Mua ngoài 60.000đ | 62 | 1.087,70 | 1.093,78 |
| Mua ngoài 70.000đ | 213 | 1.240,36 | 1.320,68 |
| Cho phép tự nấu 50.000đ | 789 | 1.689,69 (43.000đ) | 2.447,39 |

Kcal cao nhất không phải phương án nên chọn nếu vượt mục tiêu. Trong chế độ tự nấu có phương án 1.801,15 kcal/37.500đ; balanced chọn phương án khác vì đồng thời xét macro/chi phí/đa dạng. Ở mua ngoài 55.000đ và 70.000đ, app cũng không chọn phương án nhiều kcal nhất vì đây là tối ưu đa tiêu chí.

Trong catalog và quy tắc hiện tại, chi phí tối thiểu để có *một phương án* mua ngoài lệch kcal ≤20% là 76.000đ; ≤5% là 94.000đ. Đây không phải mức chi tiêu tối thiểu ngoài thực tế hoặc bảo đảm phương án top-1 khi tăng ngân sách. Ràng buộc: ba món khác nhau, sáng một suất, trưa/tối một hoặc hai suất, chưa thêm cơm/trứng/món phụ linh hoạt. Database có 351 mục nhưng nhiều mục là nguyên liệu/món thêm/đồ uống, không phải 351 món mua ngoài có thể ghép.

Không sửa calo/giá hoặc thêm dữ liệu chưa có nguồn để hạ sai lệch. Hướng tiếp theo: xác minh thêm món/khẩu phần tiết kiệm, hỗ trợ món bổ sung và nới cấu trúc bữa có kiểm soát. Cảnh báo lệch dinh dưỡng phải được giữ.

## 4. Hiệu năng: chỉ dùng một lần đo có log

Nguồn [ai05-benchmark.json](reports/ai05-benchmark.json): đo 2026-12-17T06:32:50.474Z, Node v24.9.0, win32/x64, CPU 11th Gen Intel(R) Core(TM) i5-11320H @ 3.20GHz, warm-up 1 lần, 3 lượt × 7 ca = 21 mẫu; không chạy đồng thời bộ test/export trong lượt đo này.

- TB **296.81 ms**, p95 **452.50 ms**, max **484.97 ms**.
- Mục tiêu tham khảo <250 ms **chưa đạt trong lần đo này**. Đây là thời gian Node, không phải số đo UI điện thoại hay cam kết SLA.
- Các số cũ 79,24/121,57 hoặc 157,51/218,05 ms thuộc lần đo/môi trường khác, không dùng làm kết quả hiện hành. Không khẳng định hồi quy chỉ từ số đo khác máy/Node.

## 5. Chạy lại và kiểm tra

```powershell
npm run evaluate:ai05
npm run analyze:planner
npm run bench:ai-05
npm run test:core
npm run test:all
```

Nguồn thô: [ai05-evaluation.json](reports/ai05-evaluation.json), [planner-feasibility.json](reports/planner-feasibility.json). Không chạy benchmark trong lúc chạy test để tránh nhiễu. Test toàn bộ phải dùng Firestore Emulator/Java 21+, không dùng database thật. Số test release cuối được ghi sau khi kiểm thử bản ghép, không tái dùng 282/282 của baseline cũ.

## 6. Danh sách tình huống SC

| Mã | Tình huống | Trạng thái kỳ vọng và đã đo |
|---|---|---|
| SC-01 | Sinh viên tiết kiệm (tự nấu, 35k, 1700 kcal) | ready |
| SC-02 | Sinh viên mức tối thiểu tự nấu (34k, 1600 kcal) | ready |
| SC-03 | Sinh viên dưới ngưỡng tự nấu (33.999đ) | insufficient-budget |
| SC-04 | Chỉ mua ngoài dưới ngưỡng (49.999đ -> thiếu 1đ) | insufficient-budget |
| SC-05 | Chỉ mua ngoài mức tối thiểu (50k, 1800 kcal) | ready |
| SC-06 | Giảm cân nữ văn phòng (tự nấu, 55k, 1400 kcal) | ready |
| SC-07 | Giảm cân chỉ mua ngoài (65k, 1450 kcal) | ready |
| SC-08 | Duy trì cân nặng chuẩn (tự nấu, 60k, 1850 kcal) | ready |
| SC-09 | Duy trì cân nặng mua ngoài (75k, 1900 kcal) | ready |
| SC-10 | Tăng cân/tập gym (tự nấu, 85k, 2300 kcal, thêm phần) | ready |
| SC-11 | Tăng cân mua ngoài (110k, 2400 kcal, thêm phần) | ready |
| SC-12 | Ngân sách thoải mái (150k, 2000 kcal) -> tối đa 20 phương án | ready |
| SC-13 | Chưa xác nhận target kcal (target = 0, 60k) -> missing-target trên UI | missing-target |
| SC-14 | Dị ứng đậu phộng (fail-safe chặn gợi ý) | restrictions-unverified |
| SC-15 | Dị ứng sữa (fail-safe chặn gợi ý) | restrictions-unverified |
| SC-16 | Chưa xác nhận hạn chế ăn uống (unspecified) | restrictions-unverified |
| SC-17 | Ngân sách biên tối đa hợp lệ (99.999.999đ) | ready |

## 7. Các ca sửa sai & phục hồi


- **`FIX-01`**: Chuyển từ *Chỉ mua ngoài* (`49.999đ`, thiếu ngân sách) sang *Tự nấu* (`49.999đ`) → ghép thành công thực đơn 3 bữa.
- **`FIX-02`**: Tăng ngân sách *Chỉ mua ngoài* từ `49.999đ` lên mức tối thiểu `50.000đ` → ghép thành công phương án `50.000đ`.
- **`FIX-03`**: Chuyển trạng thái dị ứng từ `unspecified` sang xác nhận không dị ứng (`unrestricted: true`) → mở khóa gợi ý thực đơn.
- **`FIX-04`**: Từ chối ngân sách âm, `0`, `NaN`, hoặc vượt trần `99.999.999đ` (`invalid-input`) và phục hồi khi nhập lại hợp lệ.
- **`FIX-05`**: Từ chối ngày dữ liệu sai định dạng / không tồn tại (`2026-02-30`, `15/12/2026`, rỗng) và phục hồi khi truyền ngày hợp lệ.
- **`FIX-06`**: Loại bỏ các món có giá quá hạn (`> 90` ngày) hoặc ngày cập nhật ở tương lai khỏi phương án gợi ý.
- **`FIX-07`**: Chặn toàn bộ danh mục (`invalid-catalog`) khi `catalog.updatedAt > today`.
- **`FIX-08`**: Tự động nhân `2x` khẩu phần bữa trưa/tối khi mục tiêu năng lượng cao (`2.400 kcal`), giữ nguyên bữa sáng `1x`.
- **`FIX-09`**: Kiểm tra trực tiếp điểm phạt đa dạng (`components.variety = 1`) khi trưa và tối trùng nguyên liệu chính `>= 40g`, làm điểm `score` kém ưu tiên hơn thực đơn đa dạng (`variety = 0`).
- **`FIX-10`**: Bảo vệ an toàn sức khỏe: từ chối mục tiêu *Giảm cân* (`calculateHealth` trả `null`) khi `BMI < 18.5` hoặc mức thâm hụt chạm dưới sàn calo tối thiểu, cho phép chuyển sang *Duy trì cân nặng*.
- **`FIX-11`**: Xác thực công thức BMI và chặn đầu vào chiều cao/cân nặng không hợp lệ.
- **`FIX-12`**: Kiểm tra `restrictionStatus` với nhãn UTF-8 tiếng Việt (`đậu phộng`, `sữa`) trả về `'excluded'` cho món chứa dị nguyên và `'unverified'` cho món chưa có bằng chứng thành phần.
