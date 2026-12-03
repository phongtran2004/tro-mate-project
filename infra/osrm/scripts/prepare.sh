#!/usr/bin/env bash
# Chuẩn bị dữ liệu OSRM (hồ sơ xe máy) cho Việt Nam.
#
#   1. Tải bản đồ OpenStreetMap Việt Nam từ Geofabrik vào infra/osrm/data/
#      (tải tiếp được nếu bị ngắt giữa chừng, kiểm tra md5, bỏ qua nếu file đã
#      có và đúng md5).
#   2. Chọn vùng: cả nước (REGION=full) hoặc chỉ các đô thị chính trong
#      regions/cities.geojson (REGION=cities, cắt bằng osmium-tool), vì tiền xử lý
#      cả nước cần khoảng 10-12 GB RAM cho Docker.
#   3. Chạy osrm-extract -> osrm-partition -> osrm-customize (thuật toán MLD)
#      bằng image osrm-backend đã ghim phiên bản (bỏ qua nếu dữ liệu, vùng,
#      profile và image không đổi so với lần chạy trước).
#   Kết quả luôn là data/vietnam-latest.osrm.* (tên mà docker-compose.yml dùng).
#
# Cách dùng (từ thư mục gốc repo, Git Bash / Linux / macOS):
#   bash infra/osrm/scripts/prepare.sh            # chạy bình thường, idempotent
#   UPDATE=1 bash infra/osrm/scripts/prepare.sh   # tải bản đồ mới nhất nếu có
#   FORCE=1 bash infra/osrm/scripts/prepare.sh    # xử lý lại dù không có gì đổi
#   REGION=full bash infra/osrm/scripts/prepare.sh  # ép xử lý cả nước
#
# Biến môi trường tuỳ chọn:
#   REGION      auto (mặc định) | full | cities. auto chọn full nếu Docker có từ
#               12 GB RAM trở lên, ngược lại chọn cities.
#   OSRM_IMAGE  image osrm-backend (mặc định ghcr.io/project-osrm/osrm-backend:v5.27.1)
#   PBF_URL     nguồn dữ liệu .osm.pbf (mặc định bản Việt Nam mới nhất của Geofabrik)
#   THREADS     số luồng cho osrm-extract (mặc định: tất cả CPU Docker có)
#   PARALLEL    số kết nối tải song song, 1-16 (mặc định 1). Đặt 6-8 khi tải từ
#               Việt Nam sang châu Âu quá chậm, vd. PARALLEL=8 bash .../prepare.sh
#
# Dữ liệu tải về là dữ liệu bên ngoài: chỉ được đọc bởi các công cụ OSRM trong
# container, script này không bao giờ thực thi bất cứ thứ gì từ data/.
# File giữ xuống dòng LF (xem infra/osrm/.gitattributes).

set -euo pipefail

OSRM_IMAGE="${OSRM_IMAGE:-ghcr.io/project-osrm/osrm-backend:v5.27.1}"
# Geofabrik đã chuyển Việt Nam vào thư mục riêng: asia/vietnam-latest.osm.pbf
# trả 301 sang địa chỉ dưới đây, địa chỉ này lại trả 307 sang file có ngày
# (vd. asia/vietnam/vietnam-261201.osm.pbf, 200 OK).
PBF_URL="${PBF_URL:-https://download.geofabrik.de/asia/vietnam/vietnam-latest.osm.pbf}"
PROFILE="motorbike.lua"
NAME="vietnam-latest"
REGION="${REGION:-auto}"
# Cắt bản đồ bằng osmium-tool (gói Debian 12, build cục bộ từ osmium/Dockerfile)
OSMIUM_IMAGE="tro-mate-osmium:1.15.0"
# Docker có ít RAM hơn mức này thì REGION=auto chọn cities (đo thực tế: tiền xử lý
# cả nước vượt 8 GB, làm Docker Desktop dừng hẳn).
FULL_MIN_MEM=$(( 12 * 1024 * 1024 * 1024 ))

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OSRM_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DATA_DIR="$OSRM_DIR/data"
PROFILES_DIR="$OSRM_DIR/profiles"
PBF="$DATA_DIR/$NAME.osm.pbf"
PART="$PBF.part"
PART_SRC="$PART.src"        # URL mà file .part đang tải dở thuộc về
PLAN="$PART.plan"           # kế hoạch chia đoạn khi tải song song
REGIONS_DIR="$OSRM_DIR/regions"
CLIP_DIR="$DATA_DIR/cities"     # thư mục tạm khi REGION=cities
STAMP="$DATA_DIR/$NAME.stamp"
PARALLEL="${PARALLEL:-1}"

log() { printf '[osrm-prepare %s] %s\n' "$(date +%H:%M:%S)" "$*"; }
die() { log "LỖI: $*" >&2; exit 1; }

command -v docker >/dev/null 2>&1 || die "không tìm thấy docker"
command -v curl >/dev/null 2>&1 || die "không tìm thấy curl"
docker info >/dev/null 2>&1 || die "Docker chưa chạy"
[ -f "$PROFILES_DIR/$PROFILE" ] || die "không thấy profile $PROFILES_DIR/$PROFILE"
[[ "$PARALLEL" =~ ^[0-9]+$ ]] && [ "$PARALLEL" -ge 1 ] && [ "$PARALLEL" -le 16 ] \
  || die "PARALLEL phải là số từ 1 đến 16"
case "$REGION" in
  auto|full|cities) ;;
  *) die "REGION phải là auto, full hoặc cities" ;;
esac

if command -v md5sum >/dev/null 2>&1; then
  md5_of() { md5sum "$1" | cut -d' ' -f1; }
else
  md5_of() { md5 -q "$1"; }   # macOS
fi

# Kích thước file (byte), chạy được cả GNU (Git Bash, Linux) lẫn BSD (macOS).
size_of() { if [ -f "$1" ]; then wc -c < "$1" | tr -d ' '; else echo 0; fi; }

# Đường dẫn host cho docker -v: Git Bash cần dạng F:/... (pwd -W), Linux/macOS giữ nguyên.
host_path() { (cd "$1" && (pwd -W 2>/dev/null || pwd)); }

mkdir -p "$DATA_DIR"
HOST_DATA="$(host_path "$DATA_DIR")"
HOST_PROFILES="$(host_path "$PROFILES_DIR")"

# Trên Linux, chạy container với uid/gid hiện tại để file sinh ra không thuộc root.
USER_ARGS=()
if [ "$(uname -s)" = "Linux" ]; then
  USER_ARGS=(--user "$(id -u):$(id -g)")
fi

osrm() {
  # Git Bash trên Windows tự đổi đường dẫn kiểu /data thành C:/...; tắt đi
  # (chỉ cho lệnh docker, curl.exe vẫn cần /dev/null được đổi thành NUL).
  MSYS_NO_PATHCONV=1 docker run --rm ${USER_ARGS[@]+"${USER_ARGS[@]}"} \
    -v "$HOST_DATA:/data" \
    -v "$HOST_PROFILES:/profiles:ro" \
    "$OSRM_IMAGE" "$@"
}

# ---------------------------------------------------------------------------
# 1. Tải dữ liệu (tải tiếp được, kiểm tra md5, idempotent)
# ---------------------------------------------------------------------------
# Tải .pbf và .md5 chỉ dùng https, kể cả khi bị chuyển hướng.
CURL_HTTPS=(--proto '=https' --proto-redir '=https' --connect-timeout 30)

# Tên máy chủ trong URL (https://a.b/c -> a.b).
host_of() { local u="${1#*://}"; printf '%s' "${u%%/*}"; }

# Bản đồ đã tải trước đó còn nguyên vẹn: có file .md5 ghi lúc tải và md5 khớp.
local_pbf_ok() {
  local want
  [ -f "$PBF" ] && [ -f "$PBF.md5" ] || return 1
  want="$(cut -d' ' -f1 < "$PBF.md5")"
  [[ "$want" =~ ^[0-9a-f]{32}$ ]] && [ "$(md5_of "$PBF")" = "$want" ]
}

# Lấy URL file có ngày một lần rồi tải cả .pbf lẫn .md5 từ cùng URL đó, để không
# bị lệch khi Geofabrik cập nhật bản mới giữa hai lần tải.
# Đặt RESOLVED_URL, EXPECTED_MD5, EXPECTED_SIZE; trả 1 nếu không truy cập được.
resolve_latest() {
  log "Kiểm tra bản mới nhất: $PBF_URL"
  RESOLVED_URL="$(curl -fsSIL --max-redirs 5 --connect-timeout 30 -o /dev/null \
    -w '%{url_effective}' "$PBF_URL")" || { log "Không truy cập được $PBF_URL"; return 1; }
  # Geofabrik chuyển hướng sang http://; luôn tải bằng https để dữ liệu và md5
  # không đi qua kênh không mã hoá.
  case "$RESOLVED_URL" in
    http://*) RESOLVED_URL="https://${RESOLVED_URL#http://}" ;;
  esac
  if [ "$(host_of "$RESOLVED_URL")" != "$(host_of "$PBF_URL")" ]; then
    log "Bị chuyển hướng sang máy chủ lạ ($RESOLVED_URL), không tải."
    return 1
  fi
  log "Bản hiện tại: $RESOLVED_URL"

  EXPECTED_MD5="$(curl -fsSL "${CURL_HTTPS[@]}" "$RESOLVED_URL.md5" | cut -d' ' -f1)" \
    || { log "Không tải được $RESOLVED_URL.md5"; return 1; }
  if ! [[ "$EXPECTED_MD5" =~ ^[0-9a-f]{32}$ ]]; then
    log "md5 không hợp lệ từ $RESOLVED_URL.md5"
    return 1
  fi
  EXPECTED_SIZE="$(curl -fsSI "${CURL_HTTPS[@]}" "$RESOLVED_URL" | tr -d '\r' \
    | awk 'tolower($1) == "content-length:" { n = $2 } END { print n + 0 }')" || EXPECTED_SIZE=0
  log "md5 mong đợi $EXPECTED_MD5, kích thước $EXPECTED_SIZE byte"
}

# Tải song song (PARALLEL > 1): chia phần còn thiếu thành nhiều đoạn (HTTP Range),
# mỗi đoạn một kết nối, ghi vào $PART.segK rồi nối đúng thứ tự vào $PART. Dùng khi
# đường truyền quốc tế (Việt Nam -> máy chủ Geofabrik ở châu Âu) chỉ được vài chục
# KB/s mỗi kết nối. Kế hoạch chia đoạn lưu trong $PLAN nên bị ngắt thì chạy lại là
# tải tiếp từng đoạn. Toàn bộ file vẫn được kiểm tra md5 sau khi ghép.
clear_segments() { rm -f "$PLAN" "$PART".seg*; }

# $1 = file đoạn, $2 = byte đầu, $3 = byte cuối (tính cả hai đầu)
fetch_segment() {
  local seg="$1" start="$2" end="$3" tmp="$1.tmp" want got code attempt
  want=$(( end - start + 1 ))
  for (( attempt = 1; attempt <= 30; attempt++ )); do
    got="$(size_of "$seg")"
    if [ "$got" -gt "$want" ]; then rm -f "$seg"; got=0; fi
    if [ "$got" -eq "$want" ]; then break; fi
    code="$(curl -sS "${CURL_HTTPS[@]}" -r "$(( start + got ))-$end" \
      --speed-limit 1024 --speed-time 60 -o "$tmp" -w '%{http_code}' "$RESOLVED_URL")" || true
    # Chỉ nhận phản hồi 206 (đúng đoạn đã xin); phần nhận được trước khi rớt mạng vẫn dùng được.
    if [ "$code" = 206 ] && [ -f "$tmp" ]; then cat "$tmp" >> "$seg"; else sleep 5; fi
    rm -f "$tmp"
  done
  [ "$(size_of "$seg")" -eq "$want" ]
}

download_parallel() {
  local n="$1" have k start end chunk pid alive failed=0 got f
  local -a pids=()
  have="$(size_of "$PART")"
  if [ ! -f "$PLAN" ] || [ "$(head -n 1 "$PLAN")" != "base=$have size=$EXPECTED_SIZE url=$RESOLVED_URL" ]; then
    clear_segments
    chunk=$(( (EXPECTED_SIZE - have + n - 1) / n ))
    printf 'base=%s size=%s url=%s\n' "$have" "$EXPECTED_SIZE" "$RESOLVED_URL" > "$PLAN"
    for (( k = 0; k < n; k++ )); do
      start=$(( have + k * chunk ))
      end=$(( start + chunk - 1 ))
      if [ "$end" -ge "$EXPECTED_SIZE" ]; then end=$(( EXPECTED_SIZE - 1 )); fi
      if [ "$start" -le "$end" ]; then printf '%s %s %s\n' "$k" "$start" "$end" >> "$PLAN"; fi
    done
  fi
  log "Tải song song $(( $(wc -l < "$PLAN") - 1 )) đoạn, còn $(( (EXPECTED_SIZE - have) / 1048576 )) MB..."
  while read -r k start end; do
    fetch_segment "$PART.seg$k" "$start" "$end" < /dev/null &
    pids+=("$!")
  done < <(tail -n +2 "$PLAN")

  # Báo tiến độ mỗi 30 giây cho tới khi mọi đoạn xong.
  while :; do
    alive=0
    for pid in "${pids[@]}"; do
      if kill -0 "$pid" 2>/dev/null; then alive=1; fi
    done
    if [ "$alive" = 0 ]; then break; fi
    sleep 30
    got="$have"
    for f in "$PART".seg*; do
      if [ -f "$f" ]; then got=$(( got + $(size_of "$f") )); fi
    done
    log "Đã tải $(( got / 1048576 )) / $(( EXPECTED_SIZE / 1048576 )) MB"
  done
  for pid in "${pids[@]}"; do
    wait "$pid" || failed=1
  done
  if [ "$failed" != 0 ]; then return 1; fi

  while read -r k start end; do
    cat "$PART.seg$k" >> "$PART"
    rm -f "$PART.seg$k"
  done < <(tail -n +2 "$PLAN")
  rm -f "$PLAN"
}

# Tải (tiếp) vào $PART bằng curl -C -, thử lại tối đa 5 lần nếu mạng bị ngắt.
download_part() {
  # .part của bản Geofabrik khác (đã có bản mới) thì không tải tiếp được.
  if [ -f "$PART" ] && [ -f "$PART_SRC" ] && [ "$(cat "$PART_SRC")" != "$RESOLVED_URL" ]; then
    log "File tải dở thuộc bản cũ ($(cat "$PART_SRC")), xoá để tải lại."
    rm -f "$PART"
    clear_segments
  fi
  printf '%s\n' "$RESOLVED_URL" > "$PART_SRC"

  # Còn kế hoạch tải song song dở dang thì làm tiếp dù lần này không đặt PARALLEL.
  if [ "$EXPECTED_SIZE" -gt 0 ] && { [ "$PARALLEL" -gt 1 ] || [ -f "$PLAN" ]; }; then
    if [ "$(size_of "$PART")" -lt "$EXPECTED_SIZE" ]; then
      download_parallel "$PARALLEL" || return 1
    fi
  else
    clear_segments
  fi

  local have attempt rc progress=(-sS)
  [ -t 2 ] && progress=(--progress-bar)
  for attempt in 1 2 3 4 5; do
    have="$(size_of "$PART")"
    if [ "$EXPECTED_SIZE" -gt 0 ] && [ "$have" -gt "$EXPECTED_SIZE" ]; then
      log "File tải dở lớn hơn file gốc ($have > $EXPECTED_SIZE byte), xoá để tải lại."
      rm -f "$PART"
      have=0
    fi
    if [ "$EXPECTED_SIZE" -gt 0 ] && [ "$have" -eq "$EXPECTED_SIZE" ]; then
      return 0
    fi
    if [ "$have" -gt 0 ]; then
      log "Tải tiếp từ byte $have / $EXPECTED_SIZE (lần $attempt)..."
    else
      log "Tải $RESOLVED_URL (khoảng $(( EXPECTED_SIZE / 1048576 )) MB, lần $attempt)..."
    fi
    # --speed-limit/--speed-time: ngắt kết nối bị treo (< 10 KB/s trong 60 giây)
    # để vòng lặp tải tiếp thay vì chờ mãi.
    rc=0
    curl -fL "${CURL_HTTPS[@]}" "${progress[@]}" -C - \
      --speed-limit 10240 --speed-time 60 \
      -o "$PART" "$RESOLVED_URL" || rc=$?
    [ "$rc" -eq 0 ] && return 0
    log "Tải bị ngắt (mã curl $rc), thử lại sau 5 giây..."
    sleep 5
  done
  return 1
}

# Mặc định: đã có bản đồ nguyên vẹn thì dùng luôn, không cần mạng và không tải lại
# chỉ vì Geofabrik vừa ra bản mới (bản Việt Nam được cập nhật hằng ngày).
# UPDATE=1: kiểm tra Geofabrik, có bản mới thì tải về và tiền xử lý lại.
if [ "${UPDATE:-0}" != "1" ] && local_pbf_ok; then
  EXPECTED_MD5="$(cut -d' ' -f1 < "$PBF.md5")"
  log "Dùng bản đồ đã tải ($(cat "$DATA_DIR/$NAME.source" 2>/dev/null || echo "$NAME.osm.pbf"), md5 $EXPECTED_MD5)."
  log "Đặt UPDATE=1 để tải bản mới nhất từ Geofabrik."
  [ -f "$PART" ] || rm -f "$PART_SRC"
elif ! resolve_latest; then
  local_pbf_ok || die "không lấy được thông tin bản đồ từ $PBF_URL và chưa có bản nào tải sẵn."
  EXPECTED_MD5="$(cut -d' ' -f1 < "$PBF.md5")"
  log "CẢNH BÁO: không kiểm tra được bản mới, tiếp tục với bản đồ đã tải (md5 $EXPECTED_MD5)."
elif [ -f "$PBF" ] && [ "$(md5_of "$PBF")" = "$EXPECTED_MD5" ]; then
  log "Đã có $NAME.osm.pbf đúng md5 $EXPECTED_MD5, bỏ qua tải về."
  rm -f "$PART" "$PART_SRC"
  clear_segments
  printf '%s  %s.osm.pbf\n' "$EXPECTED_MD5" "$NAME" > "$PBF.md5"
  printf '%s\n' "$RESOLVED_URL" > "$DATA_DIR/$NAME.source"
else
  # Tối đa 2 vòng: vòng 1 tải tiếp file dở; nếu sai md5 thì xoá và tải lại từ đầu.
  for round in 1 2; do
    download_part || die "tải không thành công sau nhiều lần thử. Chạy lại script để tải tiếp."
    ACTUAL_MD5="$(md5_of "$PART")"
    if [ "$ACTUAL_MD5" = "$EXPECTED_MD5" ]; then
      break
    fi
    rm -f "$PART"
    clear_segments
    [ "$round" = 2 ] && die "sai md5 (mong đợi $EXPECTED_MD5, nhận $ACTUAL_MD5) sau khi tải lại từ đầu."
    log "Sai md5 (mong đợi $EXPECTED_MD5, nhận $ACTUAL_MD5), tải lại từ đầu..."
  done
  mv -f "$PART" "$PBF"
  rm -f "$PART_SRC"
  printf '%s  %s.osm.pbf\n' "$EXPECTED_MD5" "$NAME" > "$PBF.md5"
  printf '%s\n' "$RESOLVED_URL" > "$DATA_DIR/$NAME.source"
  log "Tải xong, md5 khớp."
fi

# ---------------------------------------------------------------------------
# 2. Chọn vùng xử lý
# ---------------------------------------------------------------------------
# Tiền xử lý cả nước với hồ sơ xe máy (gồm cả hẻm, đường đất) cần hơn 8 GB RAM:
# đo trên Docker Desktop 8 GB, osrm-extract dùng hết RAM, máy ảo WSL2 phải dùng
# swap rồi Docker Desktop dừng hẳn. Máy ít RAM thì chỉ giữ các đô thị chính.
if [ "$REGION" = auto ]; then
  DOCKER_MEM="$(docker info --format '{{.MemTotal}}' 2>/dev/null || echo 0)"
  [[ "$DOCKER_MEM" =~ ^[0-9]+$ ]] || DOCKER_MEM=0
  if [ "$DOCKER_MEM" -ge "$FULL_MIN_MEM" ]; then REGION=full; else REGION=cities; fi
  log "REGION=auto: Docker có $(( DOCKER_MEM / 1048576 )) MB RAM -> REGION=$REGION" \
    "(cả nước cần từ $(( FULL_MIN_MEM / 1073741824 )) GB; ép bằng REGION=full)."
fi

STAMP_VALUE="pbf=$EXPECTED_MD5 region=$REGION profile=$(md5_of "$PROFILES_DIR/$PROFILE") image=$OSRM_IMAGE"
if [ "$REGION" = cities ]; then
  [ -f "$REGIONS_DIR/cities.geojson" ] || die "không thấy $REGIONS_DIR/cities.geojson"
  STAMP_VALUE="$STAMP_VALUE polygon=$(md5_of "$REGIONS_DIR/cities.geojson")"
  STAMP_VALUE="$STAMP_VALUE osmium=$OSMIUM_IMAGE/$(md5_of "$OSRM_DIR/osmium/Dockerfile")"
fi

# ---------------------------------------------------------------------------
# 3. Tiền xử lý OSRM (MLD), bỏ qua nếu không có gì thay đổi
# ---------------------------------------------------------------------------
if [ "${FORCE:-0}" != "1" ] && [ -f "$STAMP" ] && [ "$(cat "$STAMP")" = "$STAMP_VALUE" ] \
   && [ -f "$DATA_DIR/$NAME.osrm.mldgr" ]; then
  log "Dữ liệu OSRM đã khớp với bản đồ, vùng, profile và image hiện tại, bỏ qua tiền xử lý."
  exit 0
fi

rm -f "$STAMP"
rm -rf "$CLIP_DIR"
START=$(date +%s)

THREAD_ARGS=()
if [ -n "${THREADS:-}" ]; then
  THREAD_ARGS=(--threads "$THREADS")
fi

osmium_run() {
  MSYS_NO_PATHCONV=1 docker run --rm ${USER_ARGS[@]+"${USER_ARGS[@]}"} \
    -v "$HOST_DATA:/data" \
    -v "$(host_path "$REGIONS_DIR"):/regions:ro" \
    "$OSMIUM_IMAGE" "$@"
}

# step <tên bước> <hàm chạy container> <lệnh...>
step() {
  local name="$1" runner="$2" t0 rc=0
  shift 2
  t0=$(date +%s)
  log "$name..."
  "$runner" "$@" || rc=$?
  if [ "$rc" -eq 137 ]; then
    die "$name bị dừng vì thiếu RAM (mã 137): tăng bộ nhớ cho Docker hoặc dùng REGION=cities (xem README)."
  elif [ "$rc" -ne 0 ]; then
    die "$name thất bại (mã $rc, xem log phía trên; Docker Desktop dừng giữa chừng thường do thiếu RAM hoặc ổ C: hết chỗ cho swap)."
  fi
  log "$name xong sau $(( $(date +%s) - t0 )) giây."
}

if [ "$REGION" = cities ]; then
  # Cắt bản đồ theo regions/cities.geojson; complete_ways giữ trọn những con
  # đường cắt ngang biên để không bị đứt ở rìa vùng.
  log "Build image $OSMIUM_IMAGE (chỉ lần đầu, sau đó dùng cache)..."
  MSYS_NO_PATHCONV=1 docker build -q -t "$OSMIUM_IMAGE" "$(host_path "$OSRM_DIR/osmium")" >/dev/null \
    || die "không build được $OSMIUM_IMAGE (cần mạng để tải gói Debian lần đầu)"
  mkdir -p "$CLIP_DIR"
  step "osmium extract (regions/cities.geojson)" osmium_run \
    extract --strategy complete_ways --polygon /regions/cities.geojson --overwrite \
    --output "/data/cities/$NAME.osm.pbf" "/data/$NAME.osm.pbf"
  log "Bản đồ sau khi cắt: $(( $(size_of "$CLIP_DIR/$NAME.osm.pbf") / 1048576 )) MB."
  WORK="/data/cities"
else
  WORK="/data"
fi

step "osrm-extract (profile $PROFILE, image $OSRM_IMAGE)" osrm \
  osrm-extract ${THREAD_ARGS[@]+"${THREAD_ARGS[@]}"} -p "/profiles/$PROFILE" "$WORK/$NAME.osm.pbf"
step "osrm-partition" osrm osrm-partition "$WORK/$NAME.osrm"
step "osrm-customize" osrm osrm-customize "$WORK/$NAME.osrm"

if [ "$REGION" = cities ]; then
  # osrm-extract đặt kết quả cạnh file đầu vào; chuyển về data/vietnam-latest.osrm.*
  # để docker-compose.yml luôn dùng một đường dẫn. Các file .osrm.* không ghi
  # đường dẫn bên trong nên đổi chỗ được.
  rm -f "$DATA_DIR/$NAME.osrm".*
  mv -f "$CLIP_DIR/$NAME.osrm".* "$DATA_DIR/"
  rm -rf "$CLIP_DIR"
fi

printf '%s\n' "$STAMP_VALUE" > "$STAMP"
log "Xong sau $(( $(date +%s) - START )) giây (REGION=$REGION). Dung lượng data/: $(du -sh "$DATA_DIR" | cut -f1)"
log "Khởi động (hoặc khởi động lại để nạp dữ liệu mới):"
log "  docker compose --profile osrm up -d osrm"
log "  docker compose --profile osrm restart osrm"
