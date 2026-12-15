# Thời gian di chuyển từ phòng trọ: công thức ước tính, OSRM và hiệu chỉnh

- **Ngày đo:** 03/12/2026, trên máy phát triển (Windows 11, Docker Desktop, 8 GB RAM).
- **Mã nguồn:** nhánh `dev`, commit `1a55d61` **cộng thêm các thay đổi chưa commit** (toàn bộ `backend/src/discovery/travel/`, `infra/osrm/`, bộ đánh giá `backend/scripts/travel-eval/` và hằng số mới trong `frontend/src/lib/geo.ts`). Muốn tái lập đúng con số thì phải chạy trên cùng trạng thái mã nguồn và cùng bản dữ liệu bản đồ.
- **Kết quả gốc:** `backend/scripts/travel-eval/results/travel-time-eval-2026-12-03.json` (mọi chỉ số và từng cặp điểm) và `travel-time-eval-2026-12-03.md` (báo cáo đầy đủ).
- **Chạy lại:** bật OSRM (`docker compose --profile osrm up -d osrm`), rồi trong `backend/`: `npx ts-node -r tsconfig-paths/register --transpile-only scripts/travel-eval/travel-time-eval.ts`. Bộ đánh giá chỉ đọc CSDL và chỉ gọi OSRM tự cài, không gọi dịch vụ bên ngoài.

---

## 1. Bài toán

Người thuê trọ, nhất là sinh viên và người đi làm, quan tâm "từ phòng này tới trường mất bao lâu" hơn là "cách bao nhiêu km đường chim bay". Hai phòng cùng cách trường 3 km có thể chênh nhau gấp đôi thời gian nếu một phòng phải vòng qua sông, qua đường một chiều hoặc đi vào hẻm sâu.

Trọ Mate hiển thị thời gian di chuyển ở bốn chỗ: thẻ phòng trên danh sách, bản đồ số (`/ban-do`), khung bản đồ trong trang chi tiết tin, và câu trả lời của trợ lý AI khi người dùng hỏi "phòng gần IUH". Vì vậy lời giải phải:

1. **Nhanh:** một màn hình bản đồ có thể có hàng trăm phòng, thời gian phải hiện gần như ngay.
2. **Không tốn phí theo lượt:** đồ án không có ngân sách trả tiền theo từng cặp điểm.
3. **Không đưa vị trí người dùng ra bên thứ ba.**
4. **Luôn có kết quả:** dịch vụ chỉ đường hỏng thì giao diện vẫn phải hiển thị được.
5. **Trung thực:** ghi rõ con số là ước tính hay tính theo đường thật.

Trước đợt này, hệ thống chỉ dùng một công thức: quãng đường ≈ đường chim bay × 1,3, xe máy 22 km/h, đi bộ 4,5 km/h khi chim bay không quá 1,2 km. Hai hằng số 1,3 và 22 **chưa từng được đo**.

## 2. Ba hướng tiếp cận

| Tiêu chí | Công thức ước tính (chim bay × hệ số ÷ tốc độ) | OSRM tự cài trên dữ liệu OpenStreetMap | API thương mại (Google Distance Matrix / Routes, Mapbox Matrix, Goong, Vietmap) |
|---|---|---|---|
| Biết đường thật (sông, đường một chiều, cầu, hẻm cụt) | Không, chỉ nhân một hệ số trung bình | Có, theo mạng đường OSM | Có, theo bản đồ của nhà cung cấp |
| Kẹt xe theo giờ | Không | Không (tốc độ trung bình theo loại đường) | Có ở các gói có dữ liệu giao thông (ví dụ hồ sơ `driving-traffic` của Mapbox, thời gian theo giao thông của Google) |
| Hồ sơ xe máy | Tự đặt tốc độ | Tự viết hồ sơ (đã làm, mục 4) | Tuỳ nhà cung cấp: các nhà cung cấp Việt Nam (Goong, Vietmap) có tuỳ chọn xe máy; Mapbox không có; Google có chế độ xe hai bánh ở một số quốc gia. Cần kiểm tra tài liệu hiện hành trước khi trích dẫn |
| Chi phí | 0 | 0 tiền bản quyền, tốn RAM/ổ đĩa máy chủ | Tính phí theo từng phần tử (cặp điểm), thường có hạn mức miễn phí; một màn hình 200 phòng là 200 phần tử |
| Phụ thuộc bên ngoài | Không | Không khi chạy; chỉ tải bản đồ khi cập nhật | Có: khoá API, hạn mức, thay đổi giá và điều khoản |
| Quyền riêng tư | Tính tại chỗ | Toạ độ chỉ đi tới máy chủ của mình | Toạ độ người dùng gửi sang nhà cung cấp |
| Lưu đệm kết quả | Tự do | Tự do (dữ liệu ODbL, ghi nguồn OpenStreetMap) | Điều khoản thường hạn chế lưu lâu dài |
| Độ trễ | Gần 0 | Mạng nội bộ: 1 điểm → 200 điểm 0,10–0,14 s | Gọi qua Internet, có giới hạn số điểm mỗi lần |
| Độ phủ | Mọi nơi | Vùng có dữ liệu đã xử lý (hiện 3 vùng đô thị, mục 3.3) | Toàn quốc |

Kết luận lựa chọn: **OSRM tự cài làm nguồn chính, công thức ước tính làm dự phòng**. OSRM giải quyết được phần sai lớn nhất của công thức (không biết đường thật) mà không tốn phí, không phụ thuộc và không lộ vị trí. API thương mại chỉ hơn ở dữ liệu kẹt xe; phần này để làm hướng phát triển bằng cách lấy một mẫu nhỏ để hiệu chỉnh hệ số theo giờ (mục 8), không gọi cho từng lượt xem.

## 3. Kiến trúc đã chọn

### 3.1. Luồng xử lý

```
Trình duyệt (bản đồ, thẻ phòng, trang chi tiết)
  │  1. Hiện NGAY con số ước tính tại chỗ "~12 phút xe máy" (công thức, nhãn "ước tính")
  │  2. Gửi POST /discovery/travel-times { origin, destinations (tối đa 200) }, chờ 400 ms sau lần di chuyển bản đồ cuối
  ▼
TravelTimeService (backend)
  ├─ Toạ độ hỏng hoặc chim bay > 80 km  → minutes = null (không hiển thị thời gian)
  ├─ Ngoài khung Việt Nam                → công thức ước tính
  ├─ Bộ nhớ đệm LRU: 5.000 cặp, 24 giờ, khoá = toạ độ làm tròn 5 chữ số (~1 m)
  ├─ Bộ ngắt mạch: 3 lỗi liên tiếp → bỏ qua OSRM 60 giây → cho thử lại 1 lần
  ├─ OsrmClient: /table, tối đa 100 điểm đến mỗi lần, chờ tối đa 1,5 s;
  │              điểm cách đường gần nhất > 1 km → coi như không có kết quả
  └─ Cặp nào thiếu kết quả → công thức ước tính (cùng công thức với giao diện)
  ▼
Phản hồi: mỗi phòng { minutes, km, straightKm, mode: walk|motorbike, source: OSRM|ESTIMATE }
  ▼
Giao diện thay con số ước tính bằng con số OSRM (không có dấu "~", ghi nguồn OpenStreetMap)
```

Quy tắc chọn phương tiện: khi có OSRM, đường bộ không quá 1,2 km thì hiển thị đi bộ (quãng đường bộ ÷ 4,5 km/h), xa hơn thì dùng thời gian xe máy của OSRM. Khi dùng công thức, chọn đi bộ khi chim bay không quá 1,2 km.

Hai điểm thiết kế đáng nói khi bảo vệ:

- **Hỏng không lan ra giao diện.** Giao diện luôn có con số ước tính trước, OSRM chỉ làm con số chính xác hơn. OSRM chậm hoặc chết thì bộ ngắt mạch ngừng gọi trong 60 giây, nên mỗi yêu cầu không phải chờ hết 1,5 s. OSRM từ chối một truy vấn (ví dụ điểm nằm ngoài vùng dữ liệu) không bị tính là OSRM hỏng.
- **Mỗi con số ghi rõ nguồn.** Phản hồi có `source` cho từng phòng và `counts` cho cả lượt, nên giao diện không bao giờ trình bày con số ước tính như con số theo đường thật.

### 3.2. Điểm cuối API

- `POST /discovery/travel-times`: công khai, giới hạn 60 lượt/phút, tối đa 200 điểm đến mỗi lượt.
- `GET /discovery/travel-times/health`: `{ osrm: up|down, url, breaker }`, giới hạn 30 lượt/phút. `url` chỉ có giao thức, máy và cổng.
- Cấu hình: `OSRM_URL` (mặc định `http://localhost:5005`, để trống thì tắt OSRM), `OSRM_TIMEOUT_MS` (mặc định 1.500).

### 3.3. Hạ tầng OSRM

- Ảnh Docker `ghcr.io/project-osrm/osrm-backend:v5.27.1` (ghim phiên bản), service `osrm` trong `docker-compose.yml` thuộc profile `osrm`: `docker compose up` không có profile vẫn chỉ chạy PostgreSQL. Cổng máy là 5005.
- Dữ liệu: bản Việt Nam của Geofabrik `vietnam-261201.osm.pbf` (334.910.473 byte, có kiểm tra md5). Thuật toán MLD: `osrm-extract` → `osrm-partition` → `osrm-customize`. Kịch bản `infra/osrm/scripts/prepare.sh` chạy lại không làm lại gì nếu dữ liệu và hồ sơ không đổi.
- **Chỉ xử lý được ba vùng đô thị trên máy 8 GB:** xử lý cả nước làm máy ảo WSL2 của Docker hết bộ nhớ ở khoảng 70% bước dựng cạnh rẽ (đồ thị 10,8 triệu nút, 30 triệu đoạn) và làm đầy ổ C. Chế độ `REGION=cities` cắt bản đồ theo ba khung (TP.HCM + Bình Dương và lân cận, Hà Nội, Đà Nẵng; `infra/osrm/regions/cities.geojson`) rồi mới xử lý: tổng 74 giây, đỉnh RAM 1,8 GB, đồ thị 2,69 triệu nút. Xử lý cả nước cần cấp khoảng 12 GB RAM cho Docker.
- Khi chạy: `osrm-routed` khởi động khoảng 3 giây, chiếm khoảng 650 MiB RAM; một tuyến 7 ms; bảng 1 điểm → 200 điểm 0,10–0,14 s.

## 4. Hồ sơ xe máy (`infra/osrm/profiles/motorbike.lua`)

OSRM tính thời gian theo một "hồ sơ" viết bằng Lua. Hồ sơ ô tô mặc định (`car.lua`) dùng tốc độ đường châu Âu (đường trục 85 km/h, đường chính 65 km/h) và cấm hẻm hẹp, không hợp với xe máy ở Việt Nam. Hồ sơ của Trọ Mate lấy `car.lua` của đúng phiên bản 5.27.1 làm gốc; mọi chỗ sửa đều có chú thích `[XE MÁY]`:

| Lựa chọn | Giá trị | Lý do |
|---|---|---|
| Tốc độ theo loại đường (km/h) | trunk 40, primary 40, secondary 35, tertiary 30, unclassified 25, residential 22, service 20, living_street 15, track 15; đường nhánh (`_link`) thấp hơn | Tốc độ trung bình xe máy trong đô thị, xe chạy chung làn, nhiều giao lộ |
| Trần tốc độ | 50 km/h; biển `maxspeed` chỉ được làm chậm hơn tốc độ theo loại đường | `car.lua` lấy maxspeed × 0,8: quốc lộ biển 80 sẽ thành 64 km/h, quá nhanh với xe máy trong phố |
| Đường cao tốc | Cấm `motorway`, `motorway_link`, trừ đoạn gắn rõ `motorcycle=yes/designated/permissive` | Xe máy không được đi cao tốc. Kiểm tra: Thủ Đức → Long Thành đi QL51 (37,8 km, 61 phút), không đi cao tốc |
| Thứ tự thẻ quyền đi | `motorcycle` → `motor_vehicle` → `vehicle` → `access` | Đường gắn `motorcycle=no` bị cấm, `motorcycle=yes` được đi dù `access=no` |
| Hẻm hẹp | Chỉ ưu tiên thấp đường hẹp hơn 1,5 m (`car.lua`: 3 m); kích thước xe 0,8 × 2,0 m | Hẻm 2–3 m là đường bình thường của xe máy |
| Cọc chắn, khối bê tông đầu hẻm | Cho đi qua | Chặn ô tô nhưng xe máy vẫn qua được |
| Đèn tín hiệu | Phạt 10 giây mỗi đèn (`car.lua`: 2 giây) | Chu kỳ đèn đô thị Việt Nam dài; 10 giây là thời gian chờ trung bình ước lượng |
| Quay đầu, rẽ | Giữ như `car.lua` (quay đầu 20 giây, phạt rẽ theo góc) | |

Hồ sơ này **không** mô phỏng kẹt xe: tốc độ là tốc độ trung bình theo loại đường, không đổi theo giờ.

## 5. Phương pháp đánh giá và hiệu chỉnh

Câu hỏi: công thức dự phòng lệch bao nhiêu so với nguồn chính OSRM, và nên đặt lại hằng số thế nào để hai nguồn cho cùng một con số với cùng một chuyến đi.

1. **Dữ liệu (chỉ đọc):** toạ độ khu trọ của mọi tin đang hiển thị: 369 tin thuộc 211 khu trọ. Các phòng cùng khu trùng toạ độ nên gộp theo khu trọ. Chỉ giữ khu trọ mà OSRM bắt được vào đường trong vòng 1 km (giống backend): **98/211 khu trọ, 191/369 tin (51,8%)**. Phần còn lại nằm ngoài ba vùng dữ liệu OSRM.
2. **Cặp điểm (300 cặp):**
   - 150 cặp địa danh → khu trọ: mỗi khu trọ ghép với 1–2 địa danh gần nhất (32 trường đại học, sân bay, chợ trong `backend/src/ai/copilot/landmarks.ts`) trong vòng 15 km. Địa danh là điểm xuất phát, đúng như khi người dùng tìm "gần IUH".
   - 150 cặp khu trọ ↔ khu trọ cùng tỉnh, cách nhau 0,2–15 km, rút ngẫu nhiên từ 991 cặp đủ điều kiện, chiều đi ngẫu nhiên.
   - OSRM trả lời đủ 300/300 cặp qua 94 lần gọi `/table`. Khoảng cách từ điểm tới đường gần nhất: trung vị 12 m, p90 47 m, lớn nhất 824 m.
3. **Chia huấn luyện/kiểm tra theo khu trọ**, phân tầng theo tỉnh, hạt giống cố định 20261203: 15/80 khu trọ vào tập kiểm tra. Cặp chỉ chứa khu trọ huấn luyện thì vào tập huấn luyện; cặp có ít nhất một khu trọ kiểm tra thì vào tập kiểm tra. Nhờ vậy tham số không bao giờ thấy khu trọ dùng để kiểm tra. Kết quả: **221 cặp huấn luyện, 79 cặp kiểm tra** (60 cặp kiểm tra thuộc miền xe máy).
4. **Hiệu chỉnh trên tập huấn luyện, chỉ hai tham số,** trên miền công thức thật sự dùng xe máy (chim bay > 1,2 km, 169 cặp):
   - Hệ số đường vòng = **trung vị** (km đường bộ OSRM ÷ km chim bay).
   - Tốc độ hiệu dụng = **bình phương tối thiểu** của phút OSRM theo quãng đường ước tính (phút ≈ quãng đường ước tính × 60 ÷ v, không hệ số chặn).
   - Không hiệu chỉnh đi bộ: quãng đường của hồ sơ xe máy không phải quãng đường đi bộ (người đi bộ không bị đường một chiều ràng buộc).
5. **Độ đo:** MAE (phút), sai lệch trung bình có dấu, RMSE, MAPE, trung vị APE, tỉ lệ cặp lệch không quá ±20%. Mốc so sánh là số phút OSRM như backend hiển thị. Thêm **bootstrap ghép cặp** 2.000 lần trên tập kiểm tra để có khoảng tin cậy 95% của mức cải thiện.
6. **Quy tắc quyết định, đặt trước khi chạy:** chỉ đổi hằng số khi trên tập kiểm tra công thức hiệu chỉnh có cả MAE và MAPE thấp hơn công thức cũ.

## 6. Kết quả (số đo thật)

### 6.1. Hệ số đường vòng

| Khoảng chim bay | Số cặp | Hệ số đường vòng (trung vị) | Tốc độ OSRM trên đường thật (trung vị) | Phút OSRM (trung vị) | Sai lệch TB công thức cũ | Sai lệch TB công thức mới |
|---|---:|---:|---:|---:|---:|---:|
| ≤ 1,2 km | 71 | 1,76 | 22,7 km/h | 2,5 | (đi bộ) | (đi bộ) |
| 1,2–3 km | 60 | 1,44 | 28,6 km/h | 5,9 | +0,7 phút | −1,7 phút |
| 3–6 km | 69 | 1,36 | 30,6 km/h | 13,0 | +3,5 phút | −1,9 phút |
| 6–10 km | 56 | 1,28 | 32,6 km/h | 17,3 | +8,5 phút | −0,6 phút |
| 10–15 km | 44 | 1,23 | 33,1 km/h | 26,3 | +15,6 phút | +1,3 phút |

- Trên 229 cặp chim bay > 1,2 km: trung vị **1,31**, IQR 1,21–1,46, p10–p90 1,16–1,72. **Giả định cũ 1,3 là đúng** với dữ liệu thật.
- Cặp càng ngắn hệ số càng lớn: đường một chiều, hẻm cụt và cầu làm quãng đường xe máy dài ra nhiều so với khoảng cách rất ngắn.
- Phần sai của công thức cũ nằm ở **tốc độ**: 22 km/h chậm hơn nhiều so với tốc độ OSRM trên đường thật (28,6–33,1 km/h), nên công thức cũ cho số phút lớn hơn OSRM, và càng xa càng lệch (+15,6 phút ở 10–15 km).

### 6.2. Tham số hiệu chỉnh

- Hệ số đường vòng: 1,320 → dùng **1,32** (nếu tính cả cặp ngắn thì 1,373; không dùng vì lý do ở mục 5).
- Tốc độ hiệu dụng: 33,51 km/h → dùng **34 km/h** (trung vị tốc độ từng cặp: 31,7 km/h).
- Gộp lại: công thức cũ là 3,55 phút cho mỗi km chim bay, công thức mới là 2,33 phút/km.
- "Tốc độ hiệu dụng" tính trên quãng đường **ước tính** nên không phải tốc độ xe trên đường. Tốc độ OSRM trên đường thật là 28,6–33,1 km/h (bảng 6.1).

### 6.3. Trên tập kiểm tra (khu trọ chưa dùng để hiệu chỉnh)

**Thời gian xe máy** (60 cặp chim bay > 1,2 km, so với phút OSRM):

| Công thức | MAE | Sai lệch TB | RMSE | MAPE | Trung vị APE | Trong ±20% |
|---|---:|---:|---:|---:|---:|---:|
| Cũ (× 1,30; 22 km/h) | 7,0 phút | +6,7 phút | 9,1 phút | 40,9% | 40,8% | 21,7% |
| **Đã hiệu chỉnh (× 1,32; 34 km/h)** | **2,3 phút** | −1,0 phút | 3,1 phút | **16,2%** | 12,9% | **75,0%** |
| Chỉ sửa hệ số đường vòng (× 1,32; 22 km/h) | 7,2 phút | +6,9 phút | 9,5 phút | 41,7% | 41,4% | 21,7% |
| Thử, chưa áp dụng: phút = 2,76 + 2,02 × km chim bay | 1,9 phút | −0,1 phút | 2,5 phút | 13,6% | 12,5% | 75,0% |

- Bootstrap ghép cặp (2.000 lần): MAE giảm **4,68 phút, khoảng tin cậy 95% từ 3,08 đến 6,33 phút**; MAPE giảm 24,5 điểm phần trăm (KTC 95%: 16,1 đến 32,9). Công thức mới thắng ở 100% số lần lấy mẫu lại.
- Trên tập huấn luyện, MAE 6,5 → 1,8 phút, gần với tập kiểm tra, nên không có dấu hiệu quá khớp (mô hình chỉ có hai tham số).

**Thời gian hiển thị** (cả 79 cặp kiểm tra, gồm cả cặp đi bộ, so với con số backend hiển thị khi có OSRM): MAE 6,9 → 3,4 phút, trong ±20% từ 19,0% lên 59,5%. Hai cách chọn phương tiện trùng nhau ở 86,1% số cặp. Chỗ lệch lớn nhất là cặp chim bay ≤ 1,2 km nhưng đường xe máy > 1,2 km (21/69 cặp ngắn): công thức hiển thị đi bộ, OSRM hiển thị xe máy. Thử chọn đi bộ theo quãng đường ước tính (chim bay ≤ 0,91 km) thì MAE còn 2,9 phút và trùng phương tiện 89,9%; chưa áp dụng (mục 8).

**Quãng đường** (60 cặp chim bay > 1,2 km): MAE 0,89 km với hệ số 1,30 và 0,93 km với 1,32; MAPE 11,8% và 12,1%. Hai hệ số gần như ngang nhau, đúng với nhận xét ở mục 6.1.

### 6.4. Theo vùng

| Vùng | Cặp xe máy kiểm tra | MAE cũ → mới | MAPE cũ → mới | Trong ±20% cũ → mới | Nếu hiệu chỉnh riêng vùng |
|---|---:|---:|---:|---:|---:|
| TP.HCM và lân cận | 40 | 8,6 → 1,9 phút | 46,3% → 12,6% | 10,0% → 87,5% | × 1,29; 33,4 km/h |
| Hà Nội | 18 | 4,2 → 3,5 phút | 31,4% → 24,1% | 38,9% → 44,4% | × 1,38; 32,4 km/h |
| Đà Nẵng (ít mẫu) | 2 | 1,5 → 1,5 phút | 18,3% → 18,3% | 100% → 100% | × 1,44; 36,4 km/h |

Hà Nội cải thiện ít hơn: đường vòng nhiều hơn (trung vị 1,38), nên một chuyến đi ở Hà Nội mất khoảng 10% thời gian hơn TP.HCM với cùng khoảng cách chim bay. Đà Nẵng chỉ có 2 cặp kiểm tra (18 cặp tổng), chưa đủ để kết luận riêng. Tính trên mọi cặp xe máy của từng vùng (gồm cả huấn luyện), MAE cũ → mới: TP.HCM 7,8 → 2,0 phút (148 cặp), Hà Nội 4,8 → 2,0 phút (69 cặp), Đà Nẵng 3,8 → 1,3 phút (12 cặp).

### 6.5. Ví dụ minh hoạ (toạ độ địa danh trong `landmarks.ts`)

| Chuyến đi | Chim bay | Công thức cũ | Công thức mới | OSRM |
|---|---:|---:|---:|---:|
| ĐH Công nghiệp TP.HCM (IUH) → Chợ Bến Thành | 5,7 km | 20 phút | 13 phút | 7,3 km, 15 phút |
| ĐH Bách khoa Hà Nội → ĐH Quốc gia Hà Nội | 7,3 km | 26 phút | 17 phút | 8,7 km, 16 phút |
| ĐH Bách khoa Đà Nẵng → ĐH Duy Tân | 6,6 km | 23 phút | 15 phút | 9,3 km, 16,5 phút |
| ĐH Văn Lang → ĐH Tôn Đức Thắng | 10,5 km | 37 phút | 24 phút | 13,2 km, 24 phút |

### 6.6. Quyết định

Công thức hiệu chỉnh thoả quy tắc ở mục 5 (cả MAE và MAPE đều thấp hơn, khoảng tin cậy của mức giảm MAE không chứa 0), nên hằng số đã được đổi ở **cả hai nơi**, kèm chú thích dẫn tệp kết quả và ngày đo:

- `backend/src/discovery/travel/travel-time.ts`, đối tượng `TRAVEL_TIME_PARAMS`: `ROAD_DETOUR_FACTOR` 1,3 → 1,32; `MOTORBIKE_KMH` 22 → 34.
- `frontend/src/lib/geo.ts`: `ROAD_DETOUR_FACTOR` 1,3 → 1,32; `MOTORBIKE_KMH` 22 → 34.

Đi bộ (4,5 km/h), ngưỡng đi bộ (1,2 km) và giới hạn 80 km giữ nguyên. Lý do đổi: cùng một chuyến đi, người dùng không nên thấy "~20 phút" khi OSRM không trả lời và "15 phút" khi OSRM trả lời. Công thức là nguồn dự phòng, nên mục tiêu của nó là khớp với nguồn chính.

## 7. Hạn chế

1. **Không có kẹt xe thời gian thực.** Cả OSRM lẫn công thức mới đều cho thời gian khi đường thông thoáng theo tốc độ trung bình loại đường. Giờ cao điểm ở TP.HCM và Hà Nội chắc chắn chậm hơn, nhưng chưa đo được chậm hơn bao nhiêu. Hiệu chỉnh này làm công thức **khớp với OSRM**, không chứng minh khớp với thực tế. Giao diện ghi rõ "chưa tính kẹt xe giờ cao điểm" trong chú thích của cả hai nguồn. Lưu ý thêm: công thức cũ (22 km/h) cho số phút lớn hơn. Đó là một giả định chưa kiểm chứng, không phải số đo, nên không thể nói công thức cũ "đúng với giờ cao điểm hơn".
2. **Toạ độ là dữ liệu mẫu.** Toạ độ khu trọ trong CSDL là dữ liệu seed hoặc demo, không phải toạ độ do chủ trọ xác nhận tại chỗ. Khoảng cách tới đường gần nhất có trung vị 12 m nhưng lớn nhất 824 m: vài điểm có thể nằm giữa ruộng hoặc trong khối nhà.
3. **Tốc độ trong hồ sơ là giả định.** Bảng tốc độ ở mục 4 dựa trên hiểu biết về giao thông đô thị, chưa đối chiếu bằng dữ liệu GPS thực địa. Mọi con số OSRM, và vì vậy cả công thức đã hiệu chỉnh theo OSRM, kế thừa giả định này.
4. **Độ phủ OSRM mới khoảng một nửa.** 191/369 tin (51,8%) nằm trong ba vùng dữ liệu. Phần còn lại dùng công thức, mà công thức được hiệu chỉnh trên dữ liệu đô thị lớn. Ở tỉnh lẻ, đường thưa hơn và xe chạy nhanh hơn, nên áp công thức này là ngoại suy.
5. **Đi bộ chưa được kiểm định.** OSRM chạy hồ sơ xe máy, nên quãng đường "đi bộ" của các cặp ngắn bị đường một chiều kéo dài (hệ số 1,76 ở nhóm ≤ 1,2 km). Tốc độ đi bộ 4,5 km/h là giả định.
6. **Mẫu kiểm tra nhỏ.** Có 79 cặp kiểm tra (60 cặp xe máy). Đà Nẵng chỉ có 2 cặp kiểm tra. Hà Nội còn MAPE 24,1%.
7. **Một hằng số cho mọi khoảng cách.** Công thức mới cho số phút ngắn hơn OSRM khoảng 1,7–1,9 phút ở chuyến 1,2–6 km và dài hơn 1,3 phút ở chuyến 10–15 km (bảng 6.1). Thêm hệ số chặn sẽ giảm MAE còn 1,9 phút, nhưng chưa áp dụng để giữ công thức đơn giản và giống nhau ở hai phía.
8. **Bản đồ OpenStreetMap có thể thiếu hẻm** hoặc gắn sai đường một chiều ở một số khu. Dữ liệu là bản chụp ngày 01/12/2026, cần cập nhật định kỳ (`UPDATE=1` trong `prepare.sh`).

## 8. Hướng phát triển

1. **Hệ số theo giờ trong ngày, kiểm chứng bằng một mẫu nhỏ.** Lấy khoảng 50–100 cặp trong tập đánh giá này. Hỏi một API có dữ liệu giao thông và có chế độ xe máy hoặc xe hai bánh (Goong, Vietmap hoặc Google) ở ba khung giờ: 7–9 giờ, 11–13 giờ và 17–19 giờ. Tính tỉ số thời gian thương mại ÷ thời gian OSRM theo khung giờ và vùng. Áp **cùng một hệ số** cho cả hai nguồn: `OSRM_DURATION_FACTOR` cho OSRM, và chia `MOTORBIKE_KMH` cho cùng hệ số ở công thức, để hai nguồn vẫn khớp nhau. Đây là lấy mẫu một lần để hiệu chỉnh, tuân theo điều khoản của nhà cung cấp, không gọi API cho từng lượt xem.
2. **Vùng đi được trong X phút (isochrone):** "phòng trong vòng 15 phút xe máy tới trường". OSRM không có sẵn isochrone. Có thể dùng `/table` từ trường tới mọi phòng ứng viên rồi lọc theo số phút (đã làm được với điểm cuối hiện tại), hoặc dựng vùng từ lưới điểm, hoặc dùng bộ chỉ đường có isochrone như Valhalla.
3. **Mở rộng dữ liệu ra cả nước:** xử lý trên máy có từ 12 GB RAM cho Docker (máy chủ hoặc CI) rồi chép thư mục `data/` sang máy chạy.
4. **Chọn đi bộ theo quãng đường ước tính** (chim bay ≤ 1,2 ÷ 1,32 ≈ 0,91 km) để trùng quy tắc khi có OSRM: đã thử, MAE hiển thị 3,4 → 2,9 phút, trùng phương tiện 86,1% → 89,9%. Cần sửa đồng thời giao diện và backend.
5. **Hồ sơ đi bộ riêng** (`foot.lua`) cho các cặp ngắn. **Hệ số riêng từng thành phố** khi đủ mẫu, nhất là Hà Nội. **Mô hình có hệ số chặn** (MAE 2,3 → 1,9 phút).
6. **Theo dõi vận hành:** tỉ lệ OSRM/ESTIMATE trong `counts`, số lần bộ ngắt mạch mở, tỉ lệ trúng bộ nhớ đệm.

## 9. Câu hỏi bảo vệ dự kiến

**Vì sao không dùng Google Maps cho chính xác?**
Google tính phí theo từng cặp điểm. Một màn hình bản đồ 200 phòng là 200 phần tử, nhân với số lượt xem. Điều khoản hạn chế lưu đệm kết quả, vị trí người dùng phải gửi sang bên thứ ba, và ứng dụng sẽ phụ thuộc khoá API, hạn mức. OSRM cho phần chính xác quan trọng nhất là đường đi thật, không tốn phí và chạy nội bộ. Phần mà API thương mại hơn hẳn là dữ liệu kẹt xe; nhóm dự định chỉ lấy một mẫu nhỏ để hiệu chỉnh hệ số theo giờ (mục 8), không gọi cho từng lượt.

**OSRM có tính kẹt xe không? Con số "15 phút" có đúng giờ tan tầm không?**
Không. OSRM tính theo tốc độ trung bình từng loại đường, nên con số gần với lúc đường thông thoáng. Giờ tan tầm sẽ lâu hơn. Giao diện ghi rõ "chưa tính kẹt xe giờ cao điểm", và hệ số theo giờ là hướng phát triển có phương pháp cụ thể.

**34 km/h có quá nhanh cho xe máy trong phố không?**
34 km/h là tốc độ **hiệu dụng** trên quãng đường ước tính, không phải tốc độ xe chạy. Gộp lại, công thức là 2,33 phút cho mỗi km chim bay. Tốc độ OSRM trên đường thật là 28,6–33,1 km/h tuỳ khoảng cách (chuyến dài đi đường lớn nên nhanh hơn), tức là tốc độ khi không kẹt xe. Con số này được chọn để công thức dự phòng khớp với OSRM, không nhằm mô tả giờ cao điểm.

**Tại sao hiệu chỉnh theo OSRM chứ không theo thực tế?**
Nhóm không có dữ liệu thời gian thực tế miễn phí và đủ lớn để làm mốc. Vai trò của công thức là dự phòng cho OSRM, nên yêu cầu đúng nhất có thể kiểm chứng được là "khớp với nguồn chính". Nhờ đó cùng một chuyến đi không hiện hai con số khác nhau tuỳ OSRM có trả lời hay không. Hiệu chỉnh theo thực tế cần dữ liệu giao thông, và khi có thì áp một hệ số chung cho cả hai nguồn.

**Đánh giá có bị rò rỉ dữ liệu hoặc quá khớp không?**
Dữ liệu được chia theo khu trọ, không theo cặp, phân tầng theo tỉnh và có hạt giống cố định. Tập huấn luyện không chứa bất kỳ khu trọ kiểm tra nào. Mô hình chỉ có hai tham số. MAE trên huấn luyện (1,8 phút) và kiểm tra (2,3 phút) gần nhau. Khoảng tin cậy bootstrap 95% của mức giảm MAE là 3,08–6,33 phút, không chứa 0.

**Vì sao hệ số đường vòng gần như không đổi mà kết quả lại tốt lên nhiều?**
Số đo xác nhận giả định 1,3 (trung vị 1,31 trên cặp > 1,2 km). Phần sai của công thức cũ là tốc độ 22 km/h, thấp hơn hẳn tốc độ OSRM. Dòng "chỉ sửa hệ số đường vòng" trong bảng 6.3 cho thấy điều đó: MAE vẫn 7,2 phút.

**Nếu OSRM sập giữa buổi bảo vệ?**
Giao diện luôn hiện con số ước tính trước. Backend chờ OSRM tối đa 1,5 s. Sau 3 lỗi liên tiếp, bộ ngắt mạch bỏ qua OSRM 60 giây rồi thử lại. Mỗi con số mang nhãn nguồn, nên người dùng vẫn thấy thời gian ước tính và biết đó là ước tính.

**Vì sao chưa xử lý cả nước?**
Máy phát triển 8 GB RAM không đủ: lần chạy cả nước làm Docker hết bộ nhớ ở khoảng 70% bước dựng đồ thị. Chế độ ba vùng đô thị chạy trong 74 giây với đỉnh 1,8 GB RAM. Máy chủ cấp từ 12 GB RAM cho Docker sẽ xử lý được cả nước bằng cùng kịch bản (`REGION=full`).

**Vì sao làm hồ sơ xe máy riêng mà không dùng hồ sơ ô tô?**
Đa số người thuê trọ đi xe máy. Hồ sơ ô tô dùng tốc độ đường châu Âu (đường chính 65 km/h), tránh hẻm dưới 3 m và cho đi cao tốc. Hồ sơ xe máy hạ tốc độ, cho đi hẻm, cấm cao tốc và cho qua cọc chắn đầu hẻm (mục 4).

**Độ chính xác cuối cùng là bao nhiêu?**
So với OSRM trên tập kiểm tra: sai trung bình 2,3 phút, 75% số chuyến lệch không quá ±20%. So với thời gian thực tế giờ cao điểm thì **chưa đo**, và tài liệu này nói rõ điều đó (mục 7).

**Toạ độ người dùng có bị gửi ra ngoài không?**
Không. Toạ độ được làm tròn rồi chỉ gửi tới OSRM chạy trong hạ tầng của hệ thống. Điểm cuối có giới hạn 60 lượt/phút và tối đa 200 điểm mỗi lượt.
