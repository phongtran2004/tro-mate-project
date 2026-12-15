# Đánh giá công thức ước tính thời gian di chuyển so với OSRM (2026-12-03)

- **Thời điểm chạy:** 2026-12-03T15:39:22.336Z · mã nguồn 1a55d61 (+ thay đổi chưa commit)
- **OSRM:** http://localhost:5005, hồ sơ xe máy (infra/osrm/profiles/motorbike.lua), dữ liệu OpenStreetMap Geofabrik vietnam-261201, vùng cities (TP.HCM + Bình Dương, Hà Nội, Đà Nẵng)
- **Hạt giống ngẫu nhiên:** 20261203 · số cặp mục tiêu 300 · tỉ lệ kiểm tra 20% theo khu trọ
- **Chỉ đọc CSDL** (một truy vấn SELECT tin PUBLISHED), không gọi dịch vụ bên ngoài.
- **Mốc so sánh:** thời gian và quãng đường OSRM trên mạng đường OpenStreetMap. Đây là thời gian khi đường thông thoáng theo tốc độ trung bình từng loại đường, KHÔNG phải thời gian thực tế giờ cao điểm.

## 1. Dữ liệu và độ phủ

- Tin PUBLISHED: 369, thuộc 211 khu trọ (toạ độ khu trọ, các phòng cùng khu trùng toạ độ).
- Khu trọ OSRM bắt được vào đường trong vòng 1000 m: **98/211** (191/369 tin, 51,8%). Phần còn lại nằm ngoài vùng dữ liệu OSRM hiện có (chỉ TP.HCM + Bình Dương, Hà Nội, Đà Nẵng) nên vẫn dùng công thức ước tính.
- Địa danh dùng được: 32/32.
- Cặp điểm: 150 cặp địa danh → khu trọ, 150 cặp khu trọ ↔ khu trọ (rút ngẫu nhiên từ 991 cặp cùng tỉnh cách nhau 0,2–15 km). OSRM trả lời 300/300 cặp (không có đường: 0, bắt đường quá xa: 0) qua 94 lần gọi /table.
- Chia theo khu trọ: 15 khu trọ kiểm tra / 80 khu trọ có mặt trong cặp → **221 cặp huấn luyện, 79 cặp kiểm tra**.
- Khoảng cách bắt đường (điểm → đường gần nhất): trung vị 12 m, p90 47 m, lớn nhất 824 m.

| Vùng OSRM | Tỉnh của khu trọ (số cặp) | Số cặp | Kiểm tra | Kiểm tra (xe máy) |
|---|---|---:|---:|---:|
| TP.HCM và lân cận | Đồng Nai 4, TP. Hồ Chí Minh 177, Bình Dương 10, Bà Rịa - Vũng Tàu 1 | 192 | 53 | 40 |
| Hà Nội | Hà Nội 90 | 90 | 23 | 18 |
| Đà Nẵng | Đà Nẵng 18 | 18 | 3 | 2 |

## 2. Hệ số đường vòng thực tế (km đường bộ / km chim bay)

- Cặp chim bay > 1,2 km (229 cặp, miền công thức dùng xe máy): trung vị **1,31**, IQR 1,21–1,46 (độ rộng 0,25), p10–p90 1,16–1,72, trung bình 1,39.
- Mọi 300 cặp (kể cả cặp ngắn): trung vị 1,37, IQR 1,24–1,64, p10–p90 1,16–2,07.
- Công thức cũ giả định 1,30. Cặp càng ngắn hệ số càng lớn (bảng dưới): đường một chiều và hẻm cụt kéo dài quãng đường xe máy; với cặp ≤ 1,2 km con số này KHÔNG phải quãng đường đi bộ (người đi bộ không bị đường một chiều ràng buộc).

| Khoảng chim bay | n | Hệ số đường vòng (trung vị) | Tốc độ OSRM (km/h, trung vị) | Phút OSRM (trung vị) | Sai lệch TB công thức cũ (phút) | Sai lệch TB đã hiệu chỉnh (phút) |
|---|---:|---:|---:|---:|---:|---:|
| ≤ 1,2 km (đi bộ) | 71 | 1,76 | 22,7 | 2,5 | – | – |
| 1,2–3 km | 60 | 1,44 | 28,6 | 5,9 | +0,7 | -1,7 |
| 3–6 km | 69 | 1,36 | 30,6 | 13,0 | +3,5 | -1,9 |
| 6–10 km | 56 | 1,28 | 32,6 | 17,3 | +8,5 | -0,6 |
| 10–15 km | 44 | 1,23 | 33,1 | 26,3 | +15,6 | +1,3 |

Sai lệch dương: công thức cho số phút LỚN hơn OSRM. Dòng "≤ 1,2 km" không có sai lệch xe máy vì công thức chọn đi bộ.

## 3. Hiệu chỉnh trên tập huấn luyện

- Hệ số đường vòng = trung vị tỉ số trên 169 cặp huấn luyện chim bay > 1,2 km: 1,320 → dùng **1,32** (trên mọi 221 cặp huấn luyện kể cả cặp ngắn là 1,373; không dùng vì lý do ở mục 2).
- Tốc độ hiệu dụng = bình phương tối thiểu (phút OSRM ≈ quãng đường ước tính × 60 / v, không hệ số chặn) trên 169 cặp huấn luyện mà công thức chọn xe máy: 33,51 km/h → dùng **34 km/h**. Đối chiếu: trung vị tốc độ từng cặp 31,7 km/h.
- Gộp lại, công thức xe máy là phút ≈ k × km chim bay: công thức cũ k = 3,55 phút/km, đã hiệu chỉnh k = 2,33 phút/km. "Tốc độ hiệu dụng" tính trên quãng đường ƯỚC TÍNH nên không phải tốc độ trung bình trên đường thật (tốc độ OSRM trên đường thật xem bảng mục 2).
- Không đổi: đi bộ 4,5 km/h, ngưỡng đi bộ 1,2 km chim bay, không tính quá 80 km.

## 4. Kết quả trên tập KIỂM TRA (79 cặp, khu trọ chưa dùng để hiệu chỉnh)

**(a) Thời gian xe máy: các cặp công thức chọn xe máy (chim bay > 1,2 km), so với phút OSRM**

| Công thức | n | MAE (phút) | Sai lệch TB (phút) | RMSE (phút) | MAPE | Trung vị APE | Trong ±20% |
|---|---:|---:|---:|---:|---:|---:|---:|
| Công thức cũ (×1,30; 22 km/h) | 60 | 7,0 | +6,7 | 9,1 | 40,9% | 40,8% | 21,7% |
| Đã hiệu chỉnh (×1,32; 34 km/h) | 60 | 2,3 | -1,0 | 3,1 | 16,2% | 12,9% | 75,0% |
| Chỉ sửa hệ số đường vòng (×1,32; 22 km/h) | 60 | 7,2 | +6,9 | 9,5 | 41,7% | 41,4% | 21,7% |
| Thử: phút = 2,76 + 2,02 × km chim bay (có hệ số chặn), chưa áp dụng | 60 | 1,9 | -0,1 | 2,5 | 13,6% | 12,5% | 75,0% |

**(b) Thời gian hiển thị: mọi cặp, so với số phút backend hiển thị khi có OSRM (đi bộ nếu đường bộ ≤ 1,2 km)**

| Công thức | n | MAE (phút) | Sai lệch TB (phút) | RMSE (phút) | MAPE | Trung vị APE | Trong ±20% |
|---|---:|---:|---:|---:|---:|---:|---:|
| Công thức cũ (×1,30; 22 km/h) | 79 | 6,9 | +6,0 | 9,0 | 67,0% | 43,8% | 19,0% |
| Đã hiệu chỉnh (×1,32; 34 km/h) | 79 | 3,4 | +0,2 | 5,0 | 48,5% | 17,4% | 59,5% |
| Chỉ sửa hệ số đường vòng (×1,32; 22 km/h) | 79 | 7,1 | +6,2 | 9,2 | 67,9% | 44,4% | 19,0% |
| Thử: hiệu chỉnh + chọn đi bộ khi quãng đường ước tính ≤ 1,2 km (chim bay ≤ 0,91 km), chưa áp dụng | 79 | 2,9 | -0,4 | 4,0 | 34,9% | 16,7% | 60,8% |

Tỉ lệ chọn cùng phương tiện (đi bộ/xe máy) với backend khi có OSRM: Công thức cũ 86,1%; Đã hiệu chỉnh 86,1%; Chỉ sửa hệ số đường vòng 86,1%; Thử ngưỡng đi bộ theo quãng đường ước tính 89,9%. Chỗ lệch lớn nhất của (b) là các cặp chim bay ≤ 1,2 km nhưng đường xe máy > 1,2 km: công thức hiển thị đi bộ, backend có OSRM hiển thị xe máy.

**(c) Quãng đường: chim bay × hệ số, so với km đường bộ OSRM (cặp chim bay > 1,2 km)**

| Công thức | n | MAE (km) | Sai lệch TB (km) | RMSE (km) | MAPE | Trung vị APE | Trong ±20% |
|---|---:|---:|---:|---:|---:|---:|---:|
| Công thức cũ (×1,30; 22 km/h) | 60 | 0,89 | -0,13 | 1,14 | 11,8% | 9,4% | 78,3% |
| Đã hiệu chỉnh (×1,32; 34 km/h) | 60 | 0,93 | 0,00 | 1,17 | 12,1% | 10,1% | 78,3% |
| Chỉ sửa hệ số đường vòng (×1,32; 22 km/h) | 60 | 0,93 | 0,00 | 1,17 | 12,1% | 10,1% | 78,3% |

**Bootstrap ghép cặp** (2000 lần, 60 cặp xe máy kiểm tra): MAE giảm 4,68 phút (KTC 95%: 3,08 đến 6,33); MAPE giảm 24,5% (KTC 95%: 16,1% đến 32,9%); công thức hiệu chỉnh thắng ở 100,0% số lần lấy mẫu lại.

Đối chiếu trên tập huấn luyện (thời gian xe máy):

**Huấn luyện**

| Công thức | n | MAE (phút) | Sai lệch TB (phút) | RMSE (phút) | MAPE | Trung vị APE | Trong ±20% |
|---|---:|---:|---:|---:|---:|---:|---:|
| Công thức cũ (×1,30; 22 km/h) | 169 | 6,5 | +6,2 | 8,6 | 39,8% | 42,9% | 26,6% |
| Đã hiệu chỉnh (×1,32; 34 km/h) | 169 | 1,8 | -0,9 | 2,5 | 14,6% | 12,5% | 76,3% |

## 5. Theo vùng (thời gian xe máy)

| Vùng | Cặp kiểm tra (xe máy) | MAE cũ → mới (phút) | MAPE cũ → mới | Trong ±20% cũ → mới | Hệ số đường vòng >1,2 km (trung vị, IQR) | Tốc độ OSRM trên đường thật (trung vị) | Nếu hiệu chỉnh riêng vùng |
|---|---:|---:|---:|---:|---:|---:|---:|
| TP.HCM và lân cận | 40 | 8,6 → 1,9 | 46,3% → 12,6% | 10,0% → 87,5% | 1,29 (1,21–1,42) | 30,4 km/h | ×1,29; 33,4 km/h |
| Hà Nội | 18 | 4,2 → 3,5 | 31,4% → 24,1% | 38,9% → 44,4% | 1,38 (1,24–1,51) | 30,8 km/h | ×1,38; 32,4 km/h |
| Đà Nẵng (ít mẫu) | 2 | 1,5 → 1,5 | 18,3% → 18,3% | 100,0% → 100,0% | 1,44 (1,26–1,64) | 31,6 km/h | ×1,44; 36,4 km/h |

"Ít mẫu": dưới 15 cặp xe máy kiểm tra, chỉ để tham khảo. Cột cuối hiệu chỉnh trên MỌI cặp của vùng (mô tả, không dùng để chọn tham số). Toàn bộ cặp xe máy của vùng (gồm cả huấn luyện), MAE cũ → mới: TP.HCM và lân cận 7,8 → 2,0 phút (n = 148); Hà Nội 4,8 → 2,0 phút (n = 69); Đà Nẵng 3,8 → 1,3 phút (n = 12).

## 6. Kết luận

- Công thức hiệu chỉnh (×1,32; 34 km/h) TỐT HƠN công thức cũ trên tập kiểm tra: MAE 7,02 → 2,33 phút, MAPE 40,9% → 16,2%, trong ±20% 21,7% → 75,0% (KTC 95% của mức giảm MAE không chứa 0). Hằng số trong mã (TRAVEL_TIME_PARAMS) đã trùng bộ tham số hiệu chỉnh.
- Quy tắc: Đổi hằng số khi trên tập kiểm tra công thức hiệu chỉnh có MAE VÀ MAPE (thời gian xe máy) đều thấp hơn công thức cũ; báo thêm khoảng tin cậy bootstrap của mức giảm MAE.
- Lưu ý: OSRM không có dữ liệu kẹt xe thời gian thực; hiệu chỉnh này làm công thức dự phòng KHỚP với nguồn chính (OSRM), không chứng minh khớp thời gian thực tế giờ cao điểm. Hệ số theo giờ trong ngày là hướng phát triển (xem docs/thoi-gian-di-chuyen.md).
