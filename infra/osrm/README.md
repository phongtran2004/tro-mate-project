# OSRM – thời gian đi xe máy trên bản đồ OpenStreetMap Việt Nam

Thư mục này chứa mọi thứ để tự chạy bộ chỉ đường [OSRM](https://project-osrm.org/)
(Open Source Routing Machine) cho Tro Mate: hồ sơ định tuyến xe máy, script chuẩn bị
dữ liệu và service `osrm` trong `docker-compose.yml`.

Backend (`backend/src/discovery/travel/`) gọi OSRM để hiển thị "~12 phút đi xe máy"
từ phòng trọ tới trường học, chỗ làm, bến xe... Khi OSRM không chạy hoặc không trả lời,
backend tự quay về công thức ước tính (đường chim bay × 1,32, xe máy 34 km/h, hiệu chỉnh theo
OSRM ngày 03/12/2026, xem `docs/thoi-gian-di-chuyen.md`), nên
OSRM là **tuỳ chọn**: không bật thì ứng dụng vẫn chạy bình thường.

```
infra/osrm/
├── profiles/motorbike.lua   hồ sơ xe máy (dẫn xuất từ car.lua của OSRM v5.27.1)
├── scripts/prepare.sh       tải bản đồ + cắt vùng + tiền xử lý (idempotent, tải tiếp được)
├── regions/cities.geojson   các đô thị giữ lại khi REGION=cities (TP.HCM + Bình Dương, Hà Nội, Đà Nẵng)
├── osmium/Dockerfile        công cụ cắt bản đồ osmium-tool 1.15.0 (gói Debian 12, đã ghim)
├── data/                    dữ liệu sinh ra, KHÔNG commit (đã có trong .gitignore)
└── .gitattributes           giữ LF cho .sh/.lua/Dockerfile (chạy trong container Linux)
```

Trong `data/` sau khi chạy: `vietnam-latest.osm.pbf` (bản đồ cả nước tải về, kèm `.md5`
và `.source` ghi URL bản có ngày), `vietnam-latest.osrm.*` (dữ liệu OSRM mà container đọc)
và `vietnam-latest.stamp` (bản đồ, vùng, profile, image đã dùng để tạo dữ liệu).

## Vì sao chọn OSRM

- **Đúng hơn ước tính đường chim bay**: tính theo mạng đường thật (đường một chiều,
  cầu, sông, hẻm cụt), nhất là ở TP.HCM nơi hai điểm gần nhau có thể cách một con sông.
- **Tự cài, miễn phí, không giới hạn lượt gọi**: không phụ thuộc API trả phí
  (Google Distance Matrix...), không cần khoá API, không gửi vị trí người dùng ra bên ngoài.
- **Nhanh và tính theo lô**: một lệnh `/table` trả thời gian từ một điểm tới hàng trăm
  phòng trọ trong vài chục mili giây, hợp với trang bản đồ và danh sách phòng.
- **Hồ sơ phương tiện viết bằng Lua**: tuỳ biến được cho xe máy Việt Nam (cấm cao tốc,
  đi được hẻm nhỏ, tốc độ đô thị) thay vì dùng hồ sơ ô tô châu Âu.
- Thuật toán **MLD** (Multi-Level Dijkstra): tiền xử lý nhanh hơn CH, sau này có thể
  cập nhật tốc độ (vd. giờ cao điểm) bằng `osrm-customize` mà không phải chạy lại từ đầu.

## Giấy phép và ghi nguồn (bắt buộc)

- Dữ liệu bản đồ: **© OpenStreetMap contributors**, cấp phép theo
  [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  Bản trích Việt Nam do [Geofabrik](https://download.geofabrik.de/asia/vietnam/) cung cấp.
- Mọi nơi hiển thị kết quả tính từ dữ liệu này (bản đồ, thời gian di chuyển trên thẻ phòng)
  phải ghi nguồn **"© OpenStreetMap contributors"** kèm liên kết
  <https://www.openstreetmap.org/copyright>.
- File trong `data/` (`.osm.pbf`, `.osrm.*`) là cơ sở dữ liệu dẫn xuất theo ODbL: không
  commit vào repo, không phát tán lại; nếu phát tán thì phải theo đúng điều khoản ODbL
  (chia sẻ cùng giấy phép).
- Phần mềm OSRM và `car.lua` gốc: giấy phép BSD-2-Clause. `profiles/motorbike.lua` là bản
  sửa từ `car.lua`, giữ nguyên giấy phép đó.

## Yêu cầu

| Hạng mục | Cần có |
| --- | --- |
| Docker | Docker Desktop (Windows/macOS) hoặc Docker Engine + Compose v2 (Linux) |
| Shell | Git Bash (Windows), bash trên Linux/macOS; có `curl`, `md5sum` (hoặc `md5`) |
| RAM cho Docker | `REGION=cities`: khoảng 4 GB khi tiền xử lý; `REGION=full` (cả nước): từ 12 GB. Khoảng 0,7 GB khi chạy `osrm-routed` (bản cities) |
| Ổ đĩa | khoảng 1,3 GB trong `data/` với `REGION=cities` (bản đồ 320 MB + dữ liệu OSRM 1 GB); cả nước ước khoảng 4 GB |
| Ổ hệ thống (Windows) | còn trống vài GB trên ổ chứa Docker Desktop và `%TEMP%` (thường là `C:`): khi thiếu RAM, máy ảo WSL2 ghi swap vào `%TEMP%`, ổ đầy thì Docker Desktop dừng hẳn |
| Mạng | tải khoảng 320 MB từ Geofabrik một lần (và mỗi lần cập nhật) |

Số liệu đo thực tế ở mục [Tài nguyên](#tài-nguyên-đo-thực-tế).

## Chuẩn bị dữ liệu

Chạy từ thư mục gốc repo:

```bash
bash infra/osrm/scripts/prepare.sh
```

Script làm ba việc:

1. **Tải bản đồ** `vietnam-latest.osm.pbf` từ Geofabrik vào `data/`:
   - lấy URL của bản có ngày (vd. `vietnam-261201.osm.pbf`) rồi tải cả file lẫn `.md5`
     từ cùng URL đó, luôn qua https;
   - chỉ nhận chuyển hướng trong cùng máy chủ `download.geofabrik.de`;
   - tải vào `vietnam-latest.osm.pbf.part`, bị ngắt thì **chạy lại script là tải tiếp**
     (`curl -C -`), tự thử lại 5 lần nếu mạng chập chờn hoặc kết nối bị treo;
   - chỉ đổi tên thành `.osm.pbf` khi md5 khớp; sai md5 thì xoá và tải lại từ đầu một lần.
2. **Chọn vùng** (`REGION`, mặc định `auto`):
   - `full`: cả nước. Cần từ 12 GB RAM cho Docker (xem [Tài nguyên](#tài-nguyên-đo-thực-tế)).
   - `cities`: chỉ giữ ba vùng trong `regions/cities.geojson` — TP.HCM + Bình Dương (kèm
     Dĩ An, Thuận An, Biên Hoà), Hà Nội, Đà Nẵng — bằng `osmium extract --strategy
     complete_ways` (đường cắt ngang biên được giữ trọn). Image `tro-mate-osmium:1.15.0`
     được build cục bộ từ `osmium/Dockerfile` ở lần đầu.
   - `auto`: chọn `full` nếu Docker có từ 12 GB RAM, ngược lại chọn `cities`.
3. **Tiền xử lý** bằng image `ghcr.io/project-osrm/osrm-backend:v5.27.1`:
   `osrm-extract` (với `profiles/motorbike.lua`) → `osrm-partition` → `osrm-customize`.
   Kết quả luôn là `data/vietnam-latest.osrm.*` (với `cities`, script xử lý trong
   `data/cities/` rồi chuyển kết quả ra), nên `docker-compose.yml` không phải đổi.

Với `REGION=cities`, phòng trọ nằm ngoài ba vùng trên vẫn có thời gian di chuyển nhờ công thức
ước tính: backend bỏ kết quả OSRM khi điểm bị "bắt" vào đường cách xa hơn 1 km
(`OSRM_MAX_SNAP_M`), vì OSRM luôn bắt vào con đường gần nhất có trong dữ liệu dù cách cả
trăm km.

Script **idempotent**: lần chạy sau dùng lại bản đồ đã tải nếu md5 vẫn khớp (không cần mạng,
không tải lại chỉ vì Geofabrik vừa ra bản mới) và bỏ qua tiền xử lý nếu bản đồ, vùng, profile
và image không đổi (ghi trong `data/vietnam-latest.stamp`).

Biến môi trường tuỳ chọn:

| Biến | Ý nghĩa |
| --- | --- |
| `REGION` | `auto` (mặc định), `full` hoặc `cities`, xem trên |
| `UPDATE=1` | kiểm tra Geofabrik, có bản mới thì tải về rồi tiền xử lý lại (mất mạng thì dùng tiếp bản cũ) |
| `FORCE=1` | tiền xử lý lại dù không có gì đổi |
| `PARALLEL=8` | tải bằng nhiều kết nối song song (1-16, mặc định 1) khi đường truyền quốc tế quá chậm |
| `THREADS=4` | giới hạn số luồng cho `osrm-extract` (mặc định dùng hết CPU của Docker) |
| `OSRM_IMAGE` | đổi image (phải là bản osrm-backend tương thích profile) |
| `PBF_URL` | đổi nguồn dữ liệu `.osm.pbf` (mặc định bản Việt Nam của Geofabrik) |

Dữ liệu tải về là dữ liệu bên ngoài: chỉ được đọc bởi các công cụ OSRM trong container,
không có bước nào thực thi nội dung trong `data/`.

## Chạy

```bash
docker compose --profile osrm up -d osrm      # khởi động
docker compose --profile osrm ps              # xem trạng thái (healthy sau khoảng 10-60 giây)
docker compose --profile osrm logs -f osrm    # xem log
docker compose --profile osrm stop osrm       # dừng
```

- Service chỉ chạy khi gọi rõ `--profile osrm`; `docker compose up -d` thường vẫn chỉ bật
  PostgreSQL.
- OSRM nghe ở **cổng 5005** trên máy (cổng 5000 trong container). Không dùng cổng 5000 trên
  máy vì đó là cổng của backend khi phát triển.
- `data/` được gắn chỉ đọc (`:ro`); container tự khởi động lại (`unless-stopped`).
- Healthcheck gửi một truy vấn `/nearest` nhỏ qua `/dev/tcp` của bash (image không có curl).
- Backend đọc `OSRM_URL` (mặc định `http://localhost:5005`) và `OSRM_TIMEOUT_MS`, xem
  `backend/.env.example`. Đặt `OSRM_URL=` (rỗng) để tắt hẳn OSRM.

Kiểm tra nhanh:

```bash
# IUH (Gò Vấp) -> Quận 1
curl "http://localhost:5005/route/v1/driving/106.6868,10.8222;106.7009,10.7769?overview=false"

# Ma trận thời gian (giây) và quãng đường (mét) giữa 3 điểm
curl "http://localhost:5005/table/v1/driving/106.6868,10.8222;106.7009,10.7769;106.6297,10.8231?annotations=duration,distance"
```

Đường dẫn API vẫn là `/driving/` (tên mặc định của OSRM) dù hồ sơ bên trong là xe máy.

## Cập nhật dữ liệu bản đồ

Geofabrik cập nhật bản Việt Nam hằng ngày. Khi cần dữ liệu mới (vd. mỗi tháng):

```bash
UPDATE=1 bash infra/osrm/scripts/prepare.sh   # tải bản mới nếu md5 khác, rồi tiền xử lý lại
docker compose --profile osrm restart osrm     # nạp dữ liệu mới
```

Sửa `profiles/motorbike.lua` hoặc `regions/cities.geojson` thì chỉ cần chạy
`bash infra/osrm/scripts/prepare.sh` (không cần `UPDATE=1`, stamp đổi theo md5 của hai file
này) rồi khởi động lại container như trên. `osrm-routed` nạp toàn bộ dữ liệu vào RAM lúc khởi
động nên container đang chạy không bị ảnh hưởng khi tiền xử lý; máy ít RAM thì nên dừng OSRM
(`docker compose --profile osrm stop osrm`) trước khi chạy lại.

## Tài nguyên (đo thực tế)

Đo ngày 03/12/2026 trên Windows 11, Docker Desktop (WSL2) 8 GB RAM, 12 CPU, bản đồ
`vietnam-261201` (334 910 473 byte), dữ liệu đặt trên ổ F: gắn vào container:

| Bước | `REGION=cities` | `REGION=full` (cả nước) |
| --- | --- | --- |
| Tải bản đồ (320 MB) | tuỳ mạng: Geofabrik có lúc chỉ cho khoảng 10-15 KB/s mỗi kết nối từ Việt Nam; chạy lại script để tải tiếp, hoặc đặt `PARALLEL=8` | như bên trái |
| `osmium extract` | 11 giây, còn 72 MB | không cần |
| `osrm-extract` | 37 giây, RAM đỉnh 1,8 GB (OSRM tự báo; container khoảng 3,5 GB tính cả bộ đệm file) | phân tích bản đồ 42 giây; đồ thị 10,8 triệu nút / 30 triệu đoạn; dùng hết 8 GB RAM ở bước sinh cạnh, WSL2 ghi swap tới khi ổ `C:` đầy rồi **Docker Desktop dừng hẳn** sau khoảng 2,5 phút |
| `osrm-partition` | 18 giây, RAM đỉnh 1,1 GB | chưa chạy được |
| `osrm-customize` | 8 giây, RAM đỉnh 0,9 GB | chưa chạy được |
| Tổng tiền xử lý | 74 giây | — |
| Đồ thị | 2,69 triệu nút, 10,4 triệu cạnh | khoảng gấp 4 lần |
| Dung lượng `data/` | 1,3 GB (gồm bản đồ gốc 320 MB) | ước khoảng 4 GB |
| `osrm-routed` | nạp dữ liệu 3 giây, RAM khoảng 0,65 GB | ước khoảng 2,5 GB |

Thời gian trả lời (máy trên, bản cities): `/route` một cặp điểm khoảng 7 ms, `/table` 1 điểm
tới 200 phòng khoảng 0,1-0,14 giây.

Muốn chạy cả nước: tăng RAM cho máy ảo WSL2 (file `%UserProfile%\.wslconfig`, mục `[wsl2]`,
`memory=12GB`, rồi `wsl --shutdown` và mở lại Docker Desktop), bảo đảm ổ chứa `%TEMP%` còn trống
vài GB, sau đó chạy `REGION=full bash infra/osrm/scripts/prepare.sh`.

## Hồ sơ xe máy (`profiles/motorbike.lua`)

Dẫn xuất từ `/opt/car.lua` trong image đã ghim (dùng lại các thư viện `/opt/lib/*.lua`
của đúng image đó). Mọi chỗ khác `car.lua` đều có chú thích `[XE MÁY]`. Các lựa chọn chính:

- **Cấm đường cao tốc**: `motorway`, `motorway_link` bị loại (Luật Giao thông đường bộ cấm
  xe máy đi cao tốc), trừ đoạn gắn rõ `motorcycle=yes/designated/permissive`.
- **Thẻ quyền đi riêng cho xe máy**: thứ tự `motorcycle` → `motor_vehicle` → `vehicle` →
  `access`. Đường gắn `motorcycle=no` bị cấm; `motorcycle=yes` vẫn đi được dù `access=no`.
  Cấm rẽ và một chiều cũng đọc `restriction:motorcycle`, `oneway:motorcycle`.
- **Tốc độ trung bình đô thị** (km/h), thay cho tốc độ ô tô châu Âu của `car.lua`:

  | Loại đường | Xe máy | car.lua |
  | --- | --- | --- |
  | trunk / primary | 40 | 85 / 65 |
  | secondary | 35 | 55 |
  | tertiary | 30 | 40 |
  | unclassified | 25 | 25 |
  | residential | 22 | 25 |
  | service (hẻm, lối vào) | 20 | 15 |
  | living_street | 15 | 10 |
  | track (đường đất) | 15 | không đi |
  | các nhánh `_link` | 22-30 | 20-45 |

- **Trần tốc độ 50 km/h**: biển `maxspeed` chỉ được làm chậm hơn tốc độ theo loại đường,
  không làm nhanh hơn (quốc lộ gắn `maxspeed=80` vẫn tính 40 km/h trong phố). Mặt đường xấu
  (`surface`, `tracktype`, `smoothness`) tiếp tục giảm tốc như `car.lua`.
- **Đèn tín hiệu**: chờ trung bình 10 giây mỗi đèn (`car.lua`: 2 giây).
- **Hẻm nhỏ**: kích thước xe 0,8 m × 2 m, cao 1,5 m, nặng 250 kg nên hẻm có `maxwidth` 1-2 m
  vẫn đi được; cọc chắn `bollard` và khối bê tông `block` ở đầu hẻm không chặn xe máy.
  Hẻm (`service=alley`) chỉ bị ưu tiên thấp nhẹ (0,9 thay vì 0,5) và chỉ đường hẹp hơn
  1,5 m mới bị ưu tiên thấp khi chọn đường. Các hệ số này chỉ ảnh hưởng việc chọn đường,
  không đổi thời gian.
- **Phà**: 5 km/h như `car.lua`.

Kết quả kiểm tra (bản cities, `vietnam-261201`):

| Tuyến | OSRM xe máy | Ghi chú |
| --- | --- | --- |
| IUH (Gò Vấp) → Quận 1 | 6,7 km, 13,9 phút | công thức ước tính cũ: khoảng 6,9 km, 19 phút |
| Hồ Gươm → ĐH Bách khoa Hà Nội | 3,5 km, 8,6 phút | |
| Cầu Rồng → ĐH Bách khoa Đà Nẵng | 10,8 km, 20,2 phút | |
| Thủ Đức → Long Thành | 37,8 km, 61 phút | đi Xa lộ Hà Nội, QL51 (làn xe máy); không vào cao tốc TP.HCM – Long Thành – Dầu Giây |

Giới hạn: đây là tốc độ trung bình theo loại đường, **chưa tính kẹt xe giờ cao điểm** và
không phải dữ liệu giao thông thời gian thực. Chất lượng phụ thuộc độ đầy đủ của
OpenStreetMap (hẻm chưa được vẽ thì OSRM nối tới đường gần nhất).

## Sự cố thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| Tải rất chậm hoặc bị ngắt | Geofabrik đôi lúc giới hạn tốc độ; chạy lại script để tải tiếp từ file `.part` |
| `osrm-extract` bị dừng (exit 137) | thiếu RAM: dùng `REGION=cities`, hoặc tăng RAM cho WSL2/Docker (xem mục Tài nguyên) |
| Docker Desktop dừng hẳn giữa lúc tiền xử lý (`error waiting for container: unexpected EOF`, mã 125) | máy ảo WSL2 hết RAM, ghi swap vào `%TEMP%` tới khi ổ hệ thống đầy. Giải phóng ổ `C:`, chạy `docker desktop restart` (PostgreSQL tự bật lại nhờ `restart: unless-stopped`), rồi dùng `REGION=cities` |
| Thời gian ở tỉnh khác không đổi sau khi bật OSRM | bình thường với `REGION=cities`: ngoài ba vùng đã cắt, backend dùng công thức ước tính |
| Đường dẫn `/data` bị đổi thành `C:/...` | Git Bash tự đổi đường dẫn; script đã đặt `MSYS_NO_PATHCONV=1` cho lệnh docker, khi gõ tay cũng cần đặt biến này |
| Container `unhealthy` ngay sau khi bật | chờ nạp dữ liệu (tối đa khoảng 60 giây); nếu vẫn lỗi, xem `docker compose --profile osrm logs osrm` (thường do chưa chạy `prepare.sh`) |
| `NoSegment` khi truy vấn | toạ độ ở quá xa đường (biển, rừng) hoặc ngoài Việt Nam |
