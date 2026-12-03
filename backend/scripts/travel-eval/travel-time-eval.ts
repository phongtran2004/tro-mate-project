/**
 * Đánh giá và hiệu chỉnh công thức ước tính thời gian di chuyển bằng bộ chỉ đường OSRM tự cài
 * (chỉ ĐỌC cơ sở dữ liệu, không ghi gì; chỉ gọi OSRM, không gọi dịch vụ bên ngoài).
 *
 *   cd backend
 *   npx ts-node -r tsconfig-paths/register --transpile-only scripts/travel-eval/travel-time-eval.ts
 *
 * Biến môi trường (đều tuỳ chọn): OSRM_URL (mặc định http://localhost:5005), TRAVEL_EVAL_PAIRS
 * (số cặp mục tiêu, mặc định 300), TRAVEL_EVAL_SEED (hạt giống ngẫu nhiên, mặc định 20261203).
 *
 * Phương pháp
 *  1. Lấy toạ độ khu trọ (Property) của mọi tin PUBLISHED, gộp theo khu trọ (các phòng cùng khu trùng
 *     toạ độ). Chỉ giữ điểm OSRM "bắt" được vào đường trong vòng OSRM_MAX_SNAP_M (giống backend):
 *     dữ liệu OSRM hiện chỉ có TP.HCM + Bình Dương, Hà Nội và Đà Nẵng.
 *  2. Tạo cặp điểm: (a) mỗi khu trọ với 1–2 địa danh gần nhất (landmarks.ts) trong vòng 15 km,
 *     địa danh là điểm xuất phát như khi người dùng tìm "gần IUH"; (b) cặp khu trọ ↔ khu trọ ngẫu
 *     nhiên cùng tỉnh, cách nhau 0,2–15 km, cho đủ số cặp mục tiêu.
 *  3. Hỏi OSRM (/table, hồ sơ xe máy) thời gian và quãng đường đường bộ cho từng cặp.
 *  4. Chia 80/20 THEO KHU TRỌ (phân tầng theo tỉnh, hạt giống cố định): cặp chỉ chứa khu trọ thuộc
 *     tập huấn luyện → huấn luyện; cặp có ít nhất một khu trọ thuộc tập kiểm tra → kiểm tra. Nhờ vậy
 *     tham số không bao giờ "nhìn thấy" khu trọ dùng để kiểm tra.
 *  5. Hiệu chỉnh trên tập huấn luyện: hệ số đường vòng = trung vị (km đường bộ / km chim bay); tốc độ
 *     hiệu dụng = bình phương tối thiểu của phút OSRM theo quãng đường ước tính, trên các cặp mà công
 *     thức chọn xe máy (đường chim bay > WALK_MAX_KM).
 *  6. So sánh công thức cũ (×1,3; 22 km/h) với công thức đã hiệu chỉnh trên tập kiểm tra. Mốc so sánh là
 *     thời gian OSRM (đường thông thoáng theo tốc độ trung bình từng loại đường, KHÔNG có kẹt xe thời
 *     gian thực): mục tiêu là để công thức dự phòng cho ra số gần với nguồn chính OSRM.
 */
import { ListingStatus, PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { LANDMARKS } from '../../src/ai/copilot/landmarks';
import { haversineKm } from '../../src/ai/copilot/text';
import { OSRM_MAX_SNAP_M, OSRM_TABLE_CHUNK } from '../../src/discovery/travel/osrm-client';
import {
  chunk,
  estimateTravel,
  fromOsrmLeg,
  isInVietnam,
  LatLng,
  straightLineKm,
  TRAVEL_TIME_PARAMS,
  TravelTimeParams,
} from '../../src/discovery/travel/travel-time';

const OSRM_URL = (process.env.OSRM_URL || 'http://localhost:5005').replace(/\/+$/, '');
const TARGET_PAIRS = Number(process.env.TRAVEL_EVAL_PAIRS) || 300;
const SEED = Number(process.env.TRAVEL_EVAL_SEED) || 20261203;
const MAX_PAIR_KM = 15;
const MIN_LANDMARK_PAIR_KM = 0.05;
const MIN_LISTING_PAIR_KM = 0.2;
const LANDMARKS_PER_PROPERTY = 2;
const TEST_SHARE = 0.2;
const BOOTSTRAP_ROUNDS = 2000;
const WITHIN_SHARE = 0.2;
const REQUEST_TIMEOUT_MS = 10_000;
/** Thành phố có ít cặp kiểm tra hơn mức này: chỉ số chỉ để tham khảo. */
const MIN_CITY_TEST_PAIRS = 15;

/**
 * Công thức TRƯỚC hiệu chỉnh, cố định tại đây để chạy lại sau khi đã cập nhật hằng số trong mã vẫn so
 * được với mốc cũ (TRAVEL_TIME_PARAMS có thể đã mang giá trị mới).
 */
const BASELINE: TravelTimeParams = {
  ROAD_DETOUR_FACTOR: 1.3,
  MOTORBIKE_KMH: 22,
  WALK_KMH: 4.5,
  WALK_MAX_KM: 1.2,
  TRAVEL_MAX_KM: 80,
  OSRM_DURATION_FACTOR: 1,
};

// ---------------------------------------------------------------------------------------------------
// Tiện ích chung
// ---------------------------------------------------------------------------------------------------

/** Bộ sinh số giả ngẫu nhiên mulberry32: cùng hạt giống → cùng chuỗi số, kết quả tái lập được. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function quantile(values: readonly number[], q: number): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

const mean = (values: readonly number[]): number =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : Number.NaN;
const round = (value: number, digits: number): number => {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};
/** Số kiểu Việt Nam: dấu phẩy thập phân. */
const vn = (value: number, digits = 1): string => (Number.isFinite(value) ? value.toFixed(digits).replace('.', ',') : '–');
const pct = (value: number, digits = 1): string => (Number.isFinite(value) ? `${vn(value * 100, digits)}%` : '–');
const signed = (value: number, digits = 1): string => (Number.isFinite(value) ? `${value > 0 ? '+' : ''}${vn(value, digits)}` : '–');

function distribution(values: readonly number[]) {
  return {
    n: values.length,
    mean: round(mean(values), 3),
    p10: round(quantile(values, 0.1), 3),
    p25: round(quantile(values, 0.25), 3),
    median: round(quantile(values, 0.5), 3),
    p75: round(quantile(values, 0.75), 3),
    p90: round(quantile(values, 0.9), 3),
    iqr: round(quantile(values, 0.75) - quantile(values, 0.25), 3),
    min: round(Math.min(...values), 3),
    max: round(Math.max(...values), 3),
  };
}

function gitRevision(): string {
  try {
    const commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
    const dirty = execSync('git status --porcelain', { encoding: 'utf8' }).trim() !== '';
    return dirty ? `${commit} (+ thay đổi chưa commit)` : commit;
  } catch {
    return 'không rõ';
  }
}

function localDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// ---------------------------------------------------------------------------------------------------
// OSRM
// ---------------------------------------------------------------------------------------------------

interface OsrmBody {
  code?: string;
  message?: string;
  waypoints?: { distance?: number }[];
  durations?: (number | null)[][];
  distances?: (number | null)[][];
  sources?: { distance?: number }[];
  destinations?: { distance?: number }[];
}

const formatCoord = (point: LatLng): string => `${point.lng.toFixed(5)},${point.lat.toFixed(5)}`;

async function osrmGet(path: string): Promise<OsrmBody> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${OSRM_URL}${path}`, { signal: controller.signal, headers: { Accept: 'application/json' } });
    return (await response.json()) as OsrmBody;
  } finally {
    clearTimeout(timer);
  }
}

/** Khoảng cách (m) từ điểm tới đoạn đường gần nhất OSRM tìm được; Infinity khi OSRM từ chối. */
async function snapDistanceM(point: LatLng): Promise<number> {
  if (!isInVietnam(point)) return Number.POSITIVE_INFINITY;
  const body = await osrmGet(`/nearest/v1/driving/${formatCoord(point)}?number=1`);
  const distance = body.waypoints?.[0]?.distance;
  return body.code === 'Ok' && typeof distance === 'number' ? distance : Number.POSITIVE_INFINITY;
}

// ---------------------------------------------------------------------------------------------------
// Dữ liệu
// ---------------------------------------------------------------------------------------------------

interface Place extends LatLng {
  key: string;
  kind: 'property' | 'landmark';
  id: string;
  name: string;
  province: string;
  listings: number;
  snapM: number;
}

type PairStatus = 'ok' | 'no-route' | 'snap-too-far';

interface Pair {
  id: string;
  kind: 'landmark' | 'listing';
  origin: Place;
  destination: Place;
  province: string;
  propertyIds: string[];
  /** Đường chim bay chưa làm tròn (dùng cho tỉ số đường vòng). */
  straightExactKm: number;
  /** Đường chim bay làm tròn 0,1 km, đúng đầu vào của công thức ở giao diện. */
  straightKm: number;
  status?: PairStatus;
  durationS?: number;
  distanceM?: number;
  originSnapM?: number;
  destinationSnapM?: number;
  split?: 'train' | 'test';
}

interface OkPair extends Pair {
  status: 'ok';
  durationS: number;
  distanceM: number;
  split: 'train' | 'test';
}

async function loadProperties(prisma: PrismaClient): Promise<{ places: Place[]; listingCount: number }> {
  const rows = await prisma.listing.findMany({
    where: { status: ListingStatus.PUBLISHED },
    select: {
      id: true,
      room: {
        select: {
          property: { select: { id: true, name: true, province: true, latitude: true, longitude: true } },
        },
      },
    },
  });
  const byProperty = new Map<string, Place>();
  for (const row of rows) {
    const property = row.room.property;
    const existing = byProperty.get(property.id);
    if (existing) {
      existing.listings += 1;
      continue;
    }
    byProperty.set(property.id, {
      key: `p:${property.id}`,
      kind: 'property',
      id: property.id,
      name: property.name,
      province: property.province,
      lat: property.latitude,
      lng: property.longitude,
      listings: 1,
      snapM: Number.POSITIVE_INFINITY,
    });
  }
  const places = [...byProperty.values()].sort((a, b) => a.id.localeCompare(b.id));
  return { places, listingCount: rows.length };
}

function landmarkPlaces(): Place[] {
  return LANDMARKS.map((landmark, index) => ({
    key: `l:${index}`,
    kind: 'landmark' as const,
    id: `landmark-${index}`,
    name: landmark.name,
    province: landmark.province,
    lat: landmark.latitude,
    lng: landmark.longitude,
    listings: 0,
    snapM: Number.POSITIVE_INFINITY,
  }));
}

async function attachSnapDistances(places: Place[]): Promise<void> {
  for (const group of chunk(places, 8)) {
    const distances = await Promise.all(group.map((place) => snapDistanceM(place)));
    group.forEach((place, i) => (place.snapM = distances[i]));
  }
}

function makePair(kind: Pair['kind'], origin: Place, destination: Place, province: string): Pair {
  const straightExactKm = haversineKm(origin.lat, origin.lng, destination.lat, destination.lng);
  return {
    id: `${origin.key}>${destination.key}`,
    kind,
    origin,
    destination,
    province,
    propertyIds: [origin, destination].filter((place) => place.kind === 'property').map((place) => place.id),
    straightExactKm,
    straightKm: straightLineKm(origin, destination) ?? Number.NaN,
  };
}

function buildPairs(properties: Place[], landmarks: Place[]): { landmarkPairs: Pair[]; listingPairs: Pair[]; listingCandidates: number } {
  const landmarkPairs: Pair[] = [];
  for (const property of properties) {
    const nearest = landmarks
      .map((landmark) => ({ landmark, km: haversineKm(landmark.lat, landmark.lng, property.lat, property.lng) }))
      .filter(({ km }) => km >= MIN_LANDMARK_PAIR_KM && km <= MAX_PAIR_KM)
      .sort((a, b) => a.km - b.km)
      .slice(0, LANDMARKS_PER_PROPERTY);
    for (const { landmark } of nearest) landmarkPairs.push(makePair('landmark', landmark, property, property.province));
  }

  const candidates: [Place, Place][] = [];
  for (let i = 0; i < properties.length; i++) {
    for (let j = i + 1; j < properties.length; j++) {
      const a = properties[i];
      const b = properties[j];
      if (a.province !== b.province) continue;
      const km = haversineKm(a.lat, a.lng, b.lat, b.lng);
      if (km >= MIN_LISTING_PAIR_KM && km <= MAX_PAIR_KM) candidates.push([a, b]);
    }
  }
  const pickRand = mulberry32(SEED + 1);
  const directionRand = mulberry32(SEED + 2);
  const needed = Math.max(0, TARGET_PAIRS - landmarkPairs.length);
  const listingPairs = shuffle(candidates, pickRand)
    .slice(0, needed)
    .map(([a, b]) => (directionRand() < 0.5 ? makePair('listing', a, b, a.province) : makePair('listing', b, a, a.province)));
  return { landmarkPairs, listingPairs, listingCandidates: candidates.length };
}

/** Gọi /table theo từng điểm xuất phát (tối đa OSRM_TABLE_CHUNK điểm đến mỗi lần), ghi kết quả vào cặp. */
async function queryOsrm(pairs: Pair[]): Promise<number> {
  const byOrigin = new Map<string, Pair[]>();
  for (const pair of pairs) {
    const group = byOrigin.get(pair.origin.key) ?? [];
    group.push(pair);
    byOrigin.set(pair.origin.key, group);
  }
  let requests = 0;
  for (const group of byOrigin.values()) {
    for (const batch of chunk(group, OSRM_TABLE_CHUNK)) {
      const coordinates = [batch[0].origin, ...batch.map((pair) => pair.destination)].map(formatCoord).join(';');
      const destinationIndexes = batch.map((_, i) => i + 1).join(';');
      const body = await osrmGet(`/table/v1/driving/${coordinates}?sources=0&destinations=${destinationIndexes}&annotations=duration,distance`);
      requests += 1;
      if (body.code !== 'Ok') throw new Error(`OSRM /table trả về ${body.code}: ${body.message ?? ''}`);
      const originSnapM = body.sources?.[0]?.distance ?? 0;
      batch.forEach((pair, i) => {
        const durationS = body.durations?.[0]?.[i];
        const distanceM = body.distances?.[0]?.[i];
        const destinationSnapM = body.destinations?.[i]?.distance ?? 0;
        pair.originSnapM = originSnapM;
        pair.destinationSnapM = destinationSnapM;
        if (typeof durationS !== 'number' || typeof distanceM !== 'number') {
          pair.status = 'no-route';
        } else if (originSnapM > OSRM_MAX_SNAP_M || destinationSnapM > OSRM_MAX_SNAP_M) {
          pair.status = 'snap-too-far';
        } else {
          pair.status = 'ok';
          pair.durationS = durationS;
          pair.distanceM = distanceM;
        }
      });
    }
  }
  return requests;
}

/** Chia 80/20 theo khu trọ, phân tầng theo tỉnh để thành phố nào cũng có khu trọ kiểm tra. */
function splitByProperty(pairs: OkPair[], properties: Place[]): Set<string> {
  const used = new Set(pairs.flatMap((pair) => pair.propertyIds));
  const byProvince = new Map<string, string[]>();
  for (const property of properties) {
    if (!used.has(property.id)) continue;
    const list = byProvince.get(property.province) ?? [];
    list.push(property.id);
    byProvince.set(property.province, list);
  }
  const rand = mulberry32(SEED + 3);
  const testIds = new Set<string>();
  for (const province of [...byProvince.keys()].sort()) {
    const ids = byProvince.get(province)!.sort();
    const testCount = ids.length >= 3 ? Math.max(1, Math.round(ids.length * TEST_SHARE)) : 0;
    shuffle(ids, rand).slice(0, testCount).forEach((id) => testIds.add(id));
  }
  for (const pair of pairs) pair.split = pair.propertyIds.some((id) => testIds.has(id)) ? 'test' : 'train';
  return testIds;
}

// ---------------------------------------------------------------------------------------------------
// Mô hình và chỉ số
// ---------------------------------------------------------------------------------------------------

const osrmMinutes = (pair: OkPair): number => pair.durationS / 60;
const roadKm = (pair: OkPair): number => pair.distanceM / 1000;
const detourRatio = (pair: OkPair): number => roadKm(pair) / pair.straightExactKm;
/** Công thức chọn xe máy khi đường chim bay (đã làm tròn) vượt WALK_MAX_KM. */
const isMotorbikePair = (pair: OkPair): boolean => pair.straightKm > BASELINE.WALK_MAX_KM;
/** Số phút OSRM như giao diện hiển thị (làm tròn, tối thiểu 1). */
const osrmDisplayedMinutes = (pair: OkPair): number => Math.max(1, Math.round(osrmMinutes(pair)));

/**
 * Hiệu chỉnh trên đúng miền công thức dùng quãng đường × tốc độ xe máy: các cặp chim bay > WALK_MAX_KM.
 * Cặp ngắn hơn không dùng để tính hệ số đường vòng vì quãng đường OSRM (hồ sơ xe máy) bị đường một
 * chiều kéo dài, không đại diện quãng đường đi bộ; con số trên mọi cặp vẫn được báo để đối chiếu.
 */
function fitParams(train: OkPair[]) {
  const motorbike = train.filter(isMotorbikePair);
  const detourRaw = quantile(motorbike.map(detourRatio), 0.5);
  const detourAllPairs = quantile(train.map(detourRatio), 0.5);
  // phút ≈ k × quãng đường ước tính, k = 60 / tốc độ; bình phương tối thiểu không hệ số chặn
  const estimatedKm = motorbike.map((pair) => pair.straightKm * detourRaw);
  const minutes = motorbike.map(osrmMinutes);
  const k = estimatedKm.reduce((sum, km, i) => sum + km * minutes[i], 0) / estimatedKm.reduce((sum, km) => sum + km * km, 0);
  const speedRaw = 60 / k;
  // Tốc độ trung vị (để đối chiếu, ít nhạy với cặp ngoại lai hơn bình phương tối thiểu)
  const speedMedian = quantile(
    motorbike.map((pair) => (pair.straightKm * detourRaw) / (osrmMinutes(pair) / 60)),
    0.5,
  );
  return {
    detourRaw,
    detourAllPairs,
    speedRaw,
    speedMedian,
    nAllPairs: train.length,
    nSpeed: motorbike.length,
    adopted: { ...BASELINE, ROAD_DETOUR_FACTOR: round(detourRaw, 2), MOTORBIKE_KMH: Math.round(speedRaw) },
  };
}

interface ErrorRow {
  predicted: number;
  reference: number;
}

function errorMetrics(rows: readonly ErrorRow[]) {
  const errors = rows.map(({ predicted, reference }) => predicted - reference);
  const ape = rows.map(({ predicted, reference }) => Math.abs(predicted - reference) / reference);
  return {
    n: rows.length,
    mae: round(mean(errors.map(Math.abs)), 3),
    bias: round(mean(errors), 3),
    rmse: round(Math.sqrt(mean(errors.map((error) => error * error))), 3),
    mape: round(mean(ape), 4),
    medianApe: round(quantile(ape, 0.5), 4),
    within20: round(ape.filter((value) => value <= WITHIN_SHARE + 1e-9).length / Math.max(1, ape.length), 4),
  };
}

type Metrics = ReturnType<typeof errorMetrics>;

function motorbikeRows(pairs: readonly OkPair[], params: TravelTimeParams): ErrorRow[] {
  return pairs.filter(isMotorbikePair).map((pair) => ({
    predicted: estimateTravel(pair.origin, pair.destination, params).minutes ?? Number.NaN,
    reference: osrmDisplayedMinutes(pair),
  }));
}

function evaluate(pairs: readonly OkPair[], params: TravelTimeParams) {
  const displayed = pairs.map((pair) => {
    const predicted = estimateTravel(pair.origin, pair.destination, params);
    const reference = fromOsrmLeg({ durationS: pair.durationS, distanceM: pair.distanceM }, pair.straightKm, BASELINE);
    return { predicted: predicted.minutes ?? Number.NaN, reference: reference.minutes ?? Number.NaN, sameMode: predicted.mode === reference.mode };
  });
  return {
    motorbikeTime: errorMetrics(motorbikeRows(pairs, params)),
    displayedTime: {
      ...errorMetrics(displayed),
      modeAgreement: round(displayed.filter((row) => row.sameMode).length / Math.max(1, displayed.length), 4),
    },
    // Quãng đường chỉ so trên miền xe máy: với cặp ngắn, quãng đường OSRM hồ sơ xe máy không phải quãng đường đi bộ
    distance: errorMetrics(
      pairs.filter(isMotorbikePair).map((pair) => ({ predicted: pair.straightKm * params.ROAD_DETOUR_FACTOR, reference: roadKm(pair) })),
    ),
  };
}

/**
 * Thử nghiệm (không áp dụng): phút = a + b × km chim bay, bình phương tối thiểu có hệ số chặn trên các
 * cặp xe máy huấn luyện. Để trả lời "mô hình phức tạp hơn có đáng không".
 */
function linearVariant(train: readonly OkPair[], test: readonly OkPair[]) {
  const fitPairs = train.filter(isMotorbikePair);
  const xs = fitPairs.map((pair) => pair.straightKm);
  const ys = fitPairs.map(osrmMinutes);
  const meanX = mean(xs);
  const meanY = mean(ys);
  const slope =
    xs.reduce((sum, x, i) => sum + (x - meanX) * (ys[i] - meanY), 0) / xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0);
  const intercept = meanY - slope * meanX;
  const rows = test.filter(isMotorbikePair).map((pair) => ({
    predicted: Math.max(1, Math.round(intercept + slope * pair.straightKm)),
    reference: osrmDisplayedMinutes(pair),
  }));
  return { intercept: round(intercept, 3), slope: round(slope, 4), test: errorMetrics(rows) };
}

/** Bootstrap ghép cặp trên tập kiểm tra: khoảng tin cậy 95% của (chỉ số cũ − chỉ số mới). */
function pairedBootstrap(pairs: readonly OkPair[], baseline: TravelTimeParams, calibrated: TravelTimeParams) {
  const motorbike = pairs.filter(isMotorbikePair);
  const base = motorbikeRows(motorbike, baseline);
  const next = motorbikeRows(motorbike, calibrated);
  const absError = (row: ErrorRow) => Math.abs(row.predicted - row.reference);
  const ape = (row: ErrorRow) => absError(row) / row.reference;
  const rand = mulberry32(SEED + 4);
  const maeDiff: number[] = [];
  const mapeDiff: number[] = [];
  let calibratedWins = 0;
  for (let iteration = 0; iteration < BOOTSTRAP_ROUNDS; iteration++) {
    let maeBase = 0;
    let maeNext = 0;
    let apeBase = 0;
    let apeNext = 0;
    for (let i = 0; i < motorbike.length; i++) {
      const pick = Math.floor(rand() * motorbike.length);
      maeBase += absError(base[pick]);
      maeNext += absError(next[pick]);
      apeBase += ape(base[pick]);
      apeNext += ape(next[pick]);
    }
    maeDiff.push((maeBase - maeNext) / motorbike.length);
    mapeDiff.push((apeBase - apeNext) / motorbike.length);
    if (maeNext < maeBase) calibratedWins += 1;
  }
  return {
    rounds: BOOTSTRAP_ROUNDS,
    n: motorbike.length,
    maeImprovementMin: { median: round(quantile(maeDiff, 0.5), 3), lo95: round(quantile(maeDiff, 0.025), 3), hi95: round(quantile(maeDiff, 0.975), 3) },
    mapeImprovement: { median: round(quantile(mapeDiff, 0.5), 4), lo95: round(quantile(mapeDiff, 0.025), 4), hi95: round(quantile(mapeDiff, 0.975), 4) },
    shareCalibratedBetter: round(calibratedWins / BOOTSTRAP_ROUNDS, 4),
  };
}

const DISTANCE_BANDS: [number, number, string][] = [
  [0, 1.2, '≤ 1,2 km (đi bộ)'],
  [1.2, 3, '1,2–3 km'],
  [3, 6, '3–6 km'],
  [6, 10, '6–10 km'],
  [10, MAX_PAIR_KM + 0.1, '10–15 km'],
];

function bandBreakdown(pairs: readonly OkPair[], baseline: TravelTimeParams, calibrated: TravelTimeParams) {
  return DISTANCE_BANDS.map(([lo, hi, label]) => {
    const inBand = pairs.filter((pair) => pair.straightKm > lo && pair.straightKm <= hi);
    const signedError = (params: TravelTimeParams) =>
      round(mean(motorbikeRows(inBand, params).map((row) => row.predicted - row.reference)), 2);
    return {
      band: label,
      n: inBand.length,
      detourMedian: round(quantile(inBand.map(detourRatio), 0.5), 3),
      osrmKmhMedian: round(quantile(inBand.map((pair) => roadKm(pair) / (pair.durationS / 3600)), 0.5), 1),
      osrmMinutesMedian: round(quantile(inBand.map(osrmMinutes), 0.5), 1),
      baselineBiasMin: inBand.some(isMotorbikePair) ? signedError(baseline) : null,
      calibratedBiasMin: inBand.some(isMotorbikePair) ? signedError(calibrated) : null,
    };
  });
}

/** Vùng dữ liệu OSRM (khung cắt trong infra/osrm/regions/cities.geojson) chứa điểm xuất phát. */
function regionOf(point: LatLng): string {
  if (point.lat > 20) return 'Hà Nội';
  if (point.lat > 15) return 'Đà Nẵng';
  return 'TP.HCM và lân cận';
}

function perRegion(pairs: readonly OkPair[], baseline: TravelTimeParams, calibrated: TravelTimeParams) {
  const regions = [...new Set(pairs.map((pair) => regionOf(pair.origin)))];
  return regions
    .map((region) => {
      const all = pairs.filter((pair) => regionOf(pair.origin) === region);
      const test = all.filter((pair) => pair.split === 'test');
      const own = fitParams(all);
      return {
        region,
        provinces: Object.fromEntries(
          [...new Set(all.map((pair) => pair.province))].map((province) => [province, all.filter((pair) => pair.province === province).length]),
        ),
        nPairs: all.length,
        nTest: test.length,
        nTestMotorbike: test.filter(isMotorbikePair).length,
        enoughTestPairs: test.filter(isMotorbikePair).length >= MIN_CITY_TEST_PAIRS,
        detour: distribution(all.filter(isMotorbikePair).map(detourRatio)),
        osrmKmhMedian: round(quantile(all.map((pair) => roadKm(pair) / (pair.durationS / 3600)), 0.5), 1),
        /** Tham số nếu hiệu chỉnh riêng cho vùng này (mô tả, dùng mọi cặp của vùng). */
        ownFit: { detour: round(own.detourRaw, 3), speedKmh: round(own.speedRaw, 1) },
        testBaseline: errorMetrics(motorbikeRows(test, baseline)),
        testCalibrated: errorMetrics(motorbikeRows(test, calibrated)),
        allBaseline: errorMetrics(motorbikeRows(all, baseline)),
        allCalibrated: errorMetrics(motorbikeRows(all, calibrated)),
      };
    })
    .sort((a, b) => b.nPairs - a.nPairs);
}

// ---------------------------------------------------------------------------------------------------
// Báo cáo
// ---------------------------------------------------------------------------------------------------

const paramLabel = (params: TravelTimeParams): string => `×${vn(params.ROAD_DETOUR_FACTOR, 2)}; ${vn(params.MOTORBIKE_KMH, 0)} km/h`;

function metricRow(label: string, metrics: Metrics, unit: 'phút' | 'km'): string {
  const digits = unit === 'km' ? 2 : 1;
  return `| ${label} | ${metrics.n} | ${vn(metrics.mae, digits)} | ${signed(metrics.bias, digits)} | ${vn(metrics.rmse, digits)} | ${pct(metrics.mape)} | ${pct(metrics.medianApe)} | ${pct(metrics.within20)} |`;
}

function metricTable(title: string, unit: 'phút' | 'km', rows: [string, Metrics][]): string[] {
  return [
    `**${title}**`,
    '',
    `| Công thức | n | MAE (${unit}) | Sai lệch TB (${unit}) | RMSE (${unit}) | MAPE | Trung vị APE | Trong ±20% |`,
    '|---|---:|---:|---:|---:|---:|---:|---:|',
    ...rows.map(([label, metrics]) => metricRow(label, metrics, unit)),
    '',
  ];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildMarkdown(report: any): string {
  const { meta, coverage, pairs, fit, models, metrics, bootstrap, bands, regions, decision, detour, detourMotorbike, snap } = report;
  const lines: string[] = [];
  const base = models.baseline as TravelTimeParams;
  const cal = models.calibrated as TravelTimeParams;
  const detourOnly = models.detourOnly as TravelTimeParams;
  const labels: [string, string][] = [
    ['baseline', `Công thức cũ (${paramLabel(base)})`],
    ['calibrated', `Đã hiệu chỉnh (${paramLabel(cal)})`],
    ['detourOnly', `Chỉ sửa hệ số đường vòng (${paramLabel(detourOnly)})`],
  ];
  if (models.inCode) labels.push(['inCode', `Đang dùng trong mã (${paramLabel(models.inCode)})`]);
  const minutesPerKm = (params: TravelTimeParams) => (params.ROAD_DETOUR_FACTOR * 60) / params.MOTORBIKE_KMH;

  lines.push(`# Đánh giá công thức ước tính thời gian di chuyển so với OSRM (${meta.date})`, '');
  lines.push(`- **Thời điểm chạy:** ${meta.generatedAt} · mã nguồn ${meta.revision}`);
  lines.push(`- **OSRM:** ${meta.osrmUrl}, hồ sơ xe máy (infra/osrm/profiles/motorbike.lua), dữ liệu OpenStreetMap ${meta.osmSource ?? ''}`.trimEnd());
  lines.push(`- **Hạt giống ngẫu nhiên:** ${meta.seed} · số cặp mục tiêu ${meta.targetPairs} · tỉ lệ kiểm tra ${pct(TEST_SHARE, 0)} theo khu trọ`);
  lines.push('- **Chỉ đọc CSDL** (một truy vấn SELECT tin PUBLISHED), không gọi dịch vụ bên ngoài.');
  lines.push('- **Mốc so sánh:** thời gian và quãng đường OSRM trên mạng đường OpenStreetMap. Đây là thời gian khi đường thông thoáng theo tốc độ trung bình từng loại đường, KHÔNG phải thời gian thực tế giờ cao điểm.', '');

  lines.push('## 1. Dữ liệu và độ phủ', '');
  lines.push(`- Tin PUBLISHED: ${coverage.listings}, thuộc ${coverage.properties} khu trọ (toạ độ khu trọ, các phòng cùng khu trùng toạ độ).`);
  lines.push(`- Khu trọ OSRM bắt được vào đường trong vòng ${OSRM_MAX_SNAP_M} m: **${coverage.coveredProperties}/${coverage.properties}** (${coverage.coveredListings}/${coverage.listings} tin, ${pct(coverage.coveredListings / coverage.listings)}). Phần còn lại nằm ngoài vùng dữ liệu OSRM hiện có (chỉ TP.HCM + Bình Dương, Hà Nội, Đà Nẵng) nên vẫn dùng công thức ước tính.`);
  lines.push(`- Địa danh dùng được: ${coverage.coveredLandmarks}/${coverage.landmarks}.`);
  lines.push(`- Cặp điểm: ${pairs.landmark} cặp địa danh → khu trọ, ${pairs.listing} cặp khu trọ ↔ khu trọ (rút ngẫu nhiên từ ${pairs.listingCandidates} cặp cùng tỉnh cách nhau 0,2–15 km). OSRM trả lời ${pairs.ok}/${pairs.total} cặp (không có đường: ${pairs.noRoute}, bắt đường quá xa: ${pairs.snapTooFar}) qua ${pairs.osrmRequests} lần gọi /table.`);
  lines.push(`- Chia theo khu trọ: ${pairs.testProperties} khu trọ kiểm tra / ${pairs.usedProperties} khu trọ có mặt trong cặp → **${pairs.train} cặp huấn luyện, ${pairs.test} cặp kiểm tra**.`);
  lines.push(`- Khoảng cách bắt đường (điểm → đường gần nhất): trung vị ${vn(snap.median, 0)} m, p90 ${vn(snap.p90, 0)} m, lớn nhất ${vn(snap.max, 0)} m.`, '');
  lines.push('| Vùng OSRM | Tỉnh của khu trọ (số cặp) | Số cặp | Kiểm tra | Kiểm tra (xe máy) |', '|---|---|---:|---:|---:|');
  for (const region of regions) {
    const provinces = Object.entries(region.provinces as Record<string, number>).map(([name, n]) => `${name} ${n}`).join(', ');
    lines.push(`| ${region.region} | ${provinces} | ${region.nPairs} | ${region.nTest} | ${region.nTestMotorbike} |`);
  }
  lines.push('');

  lines.push('## 2. Hệ số đường vòng thực tế (km đường bộ / km chim bay)', '');
  lines.push(`- Cặp chim bay > 1,2 km (${detourMotorbike.n} cặp, miền công thức dùng xe máy): trung vị **${vn(detourMotorbike.median, 2)}**, IQR ${vn(detourMotorbike.p25, 2)}–${vn(detourMotorbike.p75, 2)} (độ rộng ${vn(detourMotorbike.iqr, 2)}), p10–p90 ${vn(detourMotorbike.p10, 2)}–${vn(detourMotorbike.p90, 2)}, trung bình ${vn(detourMotorbike.mean, 2)}.`);
  lines.push(`- Mọi ${detour.n} cặp (kể cả cặp ngắn): trung vị ${vn(detour.median, 2)}, IQR ${vn(detour.p25, 2)}–${vn(detour.p75, 2)}, p10–p90 ${vn(detour.p10, 2)}–${vn(detour.p90, 2)}.`);
  lines.push('- Công thức cũ giả định 1,30. Cặp càng ngắn hệ số càng lớn (bảng dưới): đường một chiều và hẻm cụt kéo dài quãng đường xe máy; với cặp ≤ 1,2 km con số này KHÔNG phải quãng đường đi bộ (người đi bộ không bị đường một chiều ràng buộc).', '');
  lines.push('| Khoảng chim bay | n | Hệ số đường vòng (trung vị) | Tốc độ OSRM (km/h, trung vị) | Phút OSRM (trung vị) | Sai lệch TB công thức cũ (phút) | Sai lệch TB đã hiệu chỉnh (phút) |');
  lines.push('|---|---:|---:|---:|---:|---:|---:|');
  for (const band of bands) {
    lines.push(`| ${band.band} | ${band.n} | ${vn(band.detourMedian, 2)} | ${vn(band.osrmKmhMedian, 1)} | ${vn(band.osrmMinutesMedian, 1)} | ${band.baselineBiasMin === null ? '–' : signed(band.baselineBiasMin)} | ${band.calibratedBiasMin === null ? '–' : signed(band.calibratedBiasMin)} |`);
  }
  lines.push('', 'Sai lệch dương: công thức cho số phút LỚN hơn OSRM. Dòng "≤ 1,2 km" không có sai lệch xe máy vì công thức chọn đi bộ.', '');

  lines.push('## 3. Hiệu chỉnh trên tập huấn luyện', '');
  lines.push(`- Hệ số đường vòng = trung vị tỉ số trên ${fit.nSpeed} cặp huấn luyện chim bay > 1,2 km: ${vn(fit.detourRaw, 3)} → dùng **${vn(cal.ROAD_DETOUR_FACTOR, 2)}** (trên mọi ${fit.nAllPairs} cặp huấn luyện kể cả cặp ngắn là ${vn(fit.detourAllPairs, 3)}; không dùng vì lý do ở mục 2).`);
  lines.push(`- Tốc độ hiệu dụng = bình phương tối thiểu (phút OSRM ≈ quãng đường ước tính × 60 / v, không hệ số chặn) trên ${fit.nSpeed} cặp huấn luyện mà công thức chọn xe máy: ${vn(fit.speedRaw, 2)} km/h → dùng **${vn(cal.MOTORBIKE_KMH, 0)} km/h**. Đối chiếu: trung vị tốc độ từng cặp ${vn(fit.speedMedian, 1)} km/h.`);
  lines.push(`- Gộp lại, công thức xe máy là phút ≈ k × km chim bay: công thức cũ k = ${vn(minutesPerKm(base), 2)} phút/km, đã hiệu chỉnh k = ${vn(minutesPerKm(cal), 2)} phút/km. "Tốc độ hiệu dụng" tính trên quãng đường ƯỚC TÍNH nên không phải tốc độ trung bình trên đường thật (tốc độ OSRM trên đường thật xem bảng mục 2).`);
  lines.push(`- Không đổi: đi bộ ${vn(base.WALK_KMH, 1)} km/h, ngưỡng đi bộ ${vn(base.WALK_MAX_KM, 1)} km chim bay, không tính quá ${base.TRAVEL_MAX_KM} km.`, '');

  lines.push(`## 4. Kết quả trên tập KIỂM TRA (${pairs.test} cặp, khu trọ chưa dùng để hiệu chỉnh)`, '');
  const testRows = (key: 'motorbikeTime' | 'displayedTime' | 'distance') =>
    labels.map(([id, label]) => [label, metrics.test[id][key]] as [string, Metrics]);
  const linear = report.linearVariant as { intercept: number; slope: number; test: Metrics };
  lines.push(
    ...metricTable('(a) Thời gian xe máy: các cặp công thức chọn xe máy (chim bay > 1,2 km), so với phút OSRM', 'phút', [
      ...testRows('motorbikeTime'),
      [`Thử: phút = ${vn(linear.intercept, 2)} + ${vn(linear.slope, 2)} × km chim bay (có hệ số chặn), chưa áp dụng`, linear.test],
    ]),
  );
  const walkRoad = models.walkRoad as TravelTimeParams;
  const displayedRows: [string, Metrics][] = [
    ...testRows('displayedTime'),
    [`Thử: hiệu chỉnh + chọn đi bộ khi quãng đường ước tính ≤ 1,2 km (chim bay ≤ ${vn(walkRoad.WALK_MAX_KM, 2)} km), chưa áp dụng`, metrics.test.walkRoad.displayedTime],
  ];
  lines.push(...metricTable('(b) Thời gian hiển thị: mọi cặp, so với số phút backend hiển thị khi có OSRM (đi bộ nếu đường bộ ≤ 1,2 km)', 'phút', displayedRows));
  lines.push(
    'Tỉ lệ chọn cùng phương tiện (đi bộ/xe máy) với backend khi có OSRM: ' +
      [...labels, ['walkRoad', 'Thử ngưỡng đi bộ theo quãng đường ước tính'] as [string, string]]
        .map(([id, label]) => `${label.split(' (')[0]} ${pct(metrics.test[id].displayedTime.modeAgreement)}`)
        .join('; ') +
      '. Chỗ lệch lớn nhất của (b) là các cặp chim bay ≤ 1,2 km nhưng đường xe máy > 1,2 km: công thức hiển thị đi bộ, backend có OSRM hiển thị xe máy.',
    '',
  );
  lines.push(...metricTable('(c) Quãng đường: chim bay × hệ số, so với km đường bộ OSRM (cặp chim bay > 1,2 km)', 'km', testRows('distance')));

  lines.push(`**Bootstrap ghép cặp** (${bootstrap.rounds} lần, ${bootstrap.n} cặp xe máy kiểm tra): MAE giảm ${vn(bootstrap.maeImprovementMin.median, 2)} phút (KTC 95%: ${vn(bootstrap.maeImprovementMin.lo95, 2)} đến ${vn(bootstrap.maeImprovementMin.hi95, 2)}); MAPE giảm ${pct(bootstrap.mapeImprovement.median)} (KTC 95%: ${pct(bootstrap.mapeImprovement.lo95)} đến ${pct(bootstrap.mapeImprovement.hi95)}); công thức hiệu chỉnh thắng ở ${pct(bootstrap.shareCalibratedBetter)} số lần lấy mẫu lại.`, '');

  lines.push('Đối chiếu trên tập huấn luyện (thời gian xe máy):', '');
  lines.push(...metricTable('Huấn luyện', 'phút', labels.slice(0, 2).map(([id, label]) => [label, metrics.train[id].motorbikeTime] as [string, Metrics])));

  lines.push('## 5. Theo vùng (thời gian xe máy)', '');
  lines.push('| Vùng | Cặp kiểm tra (xe máy) | MAE cũ → mới (phút) | MAPE cũ → mới | Trong ±20% cũ → mới | Hệ số đường vòng >1,2 km (trung vị, IQR) | Tốc độ OSRM trên đường thật (trung vị) | Nếu hiệu chỉnh riêng vùng |');
  lines.push('|---|---:|---:|---:|---:|---:|---:|---:|');
  for (const region of regions) {
    const note = region.enoughTestPairs ? '' : ' (ít mẫu)';
    lines.push(`| ${region.region}${note} | ${region.nTestMotorbike} | ${vn(region.testBaseline.mae)} → ${vn(region.testCalibrated.mae)} | ${pct(region.testBaseline.mape)} → ${pct(region.testCalibrated.mape)} | ${pct(region.testBaseline.within20)} → ${pct(region.testCalibrated.within20)} | ${vn(region.detour.median, 2)} (${vn(region.detour.p25, 2)}–${vn(region.detour.p75, 2)}) | ${vn(region.osrmKmhMedian, 1)} km/h | ×${vn(region.ownFit.detour, 2)}; ${vn(region.ownFit.speedKmh, 1)} km/h |`);
  }
  lines.push(
    '',
    `"Ít mẫu": dưới ${MIN_CITY_TEST_PAIRS} cặp xe máy kiểm tra, chỉ để tham khảo. Cột cuối hiệu chỉnh trên MỌI cặp của vùng (mô tả, không dùng để chọn tham số). Toàn bộ cặp xe máy của vùng (gồm cả huấn luyện), MAE cũ → mới: ` +
      regions
        .map((region: { region: string; allBaseline: Metrics; allCalibrated: Metrics }) => `${region.region} ${vn(region.allBaseline.mae)} → ${vn(region.allCalibrated.mae)} phút (n = ${region.allBaseline.n})`)
        .join('; ') +
      '.',
    '',
  );

  lines.push('## 6. Kết luận', '');
  lines.push(`- ${decision.summary}`);
  lines.push(`- Quy tắc: ${decision.rule}`);
  lines.push('- Lưu ý: OSRM không có dữ liệu kẹt xe thời gian thực; hiệu chỉnh này làm công thức dự phòng KHỚP với nguồn chính (OSRM), không chứng minh khớp thời gian thực tế giờ cao điểm. Hệ số theo giờ trong ngày là hướng phát triển (xem docs/thoi-gian-di-chuyen.md).');
  lines.push('');
  return lines.join('\r\n');
}

/**
 * Mô tả bản dữ liệu OSRM đang chạy, đọc từ các tệp văn bản do infra/osrm/scripts/prepare.sh ghi (chỉ
 * đọc như văn bản và chỉ giữ phần khớp mẫu mong đợi, không thực thi gì trong thư mục dữ liệu).
 */
function describeOsmData(): string | undefined {
  const dataDir = join(__dirname, '../../../infra/osrm/data');
  try {
    const source = readFileSync(join(dataDir, 'vietnam-latest.source'), 'utf8');
    const file = /vietnam-(\d{6})\.osm\.pbf/.exec(source)?.[1];
    const stamp = readFileSync(join(dataDir, 'vietnam-latest.stamp'), 'utf8');
    const region = /region=(full|cities)/.exec(stamp)?.[1];
    if (!file) return undefined;
    return `Geofabrik vietnam-${file}${region ? `, vùng ${region === 'cities' ? 'cities (TP.HCM + Bình Dương, Hà Nội, Đà Nẵng)' : 'toàn quốc'}` : ''}`;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------------------------------

async function main() {
  try {
    const probe = await snapDistanceM({ lat: 10.7725, lng: 106.698 });
    if (!Number.isFinite(probe)) throw new Error('OSRM không bắt được điểm thử ở Chợ Bến Thành');
  } catch (error) {
    console.error(`OSRM tại ${OSRM_URL} chưa sẵn sàng: ${(error as Error).message}`);
    console.error('Chạy: docker compose --profile osrm up -d osrm (xem infra/osrm/README.md)');
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const { places: properties, listingCount } = await loadProperties(prisma);
    const landmarks = landmarkPlaces();
    await attachSnapDistances([...properties, ...landmarks]);
    const covered = properties.filter((place) => place.snapM <= OSRM_MAX_SNAP_M);
    const coveredLandmarks = landmarks.filter((place) => place.snapM <= OSRM_MAX_SNAP_M);

    const { landmarkPairs, listingPairs, listingCandidates } = buildPairs(covered, coveredLandmarks);
    const allPairs = [...landmarkPairs, ...listingPairs];
    const osrmRequests = await queryOsrm(allPairs);
    const ok = allPairs.filter((pair): pair is OkPair => pair.status === 'ok') as OkPair[];
    const testIds = splitByProperty(ok, covered);
    const train = ok.filter((pair) => pair.split === 'train');
    const test = ok.filter((pair) => pair.split === 'test');

    const fit = fitParams(train);
    const calibrated = fit.adopted;
    const detourOnly: TravelTimeParams = { ...BASELINE, ROAD_DETOUR_FACTOR: calibrated.ROAD_DETOUR_FACTOR };
    const sameParams = (a: TravelTimeParams, b: TravelTimeParams) =>
      a.ROAD_DETOUR_FACTOR === b.ROAD_DETOUR_FACTOR && a.MOTORBIKE_KMH === b.MOTORBIKE_KMH && a.WALK_KMH === b.WALK_KMH && a.WALK_MAX_KM === b.WALK_MAX_KM;
    const inCode = sameParams(TRAVEL_TIME_PARAMS, BASELINE) || sameParams(TRAVEL_TIME_PARAMS, calibrated) ? null : TRAVEL_TIME_PARAMS;
    // Thử nghiệm (không áp dụng): chọn đi bộ khi quãng đường ước tính ≤ WALK_MAX_KM, giống quy tắc khi có OSRM
    const walkRoad: TravelTimeParams = { ...calibrated, WALK_MAX_KM: round(BASELINE.WALK_MAX_KM / calibrated.ROAD_DETOUR_FACTOR, 3) };
    const models: Record<string, TravelTimeParams> = { baseline: BASELINE, calibrated, detourOnly, walkRoad, ...(inCode ? { inCode } : {}) };

    const evaluateAll = (pairs: OkPair[]) => Object.fromEntries(Object.entries(models).map(([id, params]) => [id, evaluate(pairs, params)]));
    const metrics = { test: evaluateAll(test), train: evaluateAll(train), all: evaluateAll(ok) };
    const bootstrap = pairedBootstrap(test, BASELINE, calibrated);
    const baseTest = metrics.test.baseline.motorbikeTime;
    const calTest = metrics.test.calibrated.motorbikeTime;
    const better = calTest.mae < baseTest.mae && calTest.mape < baseTest.mape;
    const significant = bootstrap.maeImprovementMin.lo95 > 0;
    const inCodeNote = sameParams(TRAVEL_TIME_PARAMS, calibrated)
      ? 'Hằng số trong mã (TRAVEL_TIME_PARAMS) đã trùng bộ tham số hiệu chỉnh.'
      : sameParams(TRAVEL_TIME_PARAMS, BASELINE)
        ? 'Hằng số trong mã vẫn là công thức cũ.'
        : 'Hằng số trong mã khác cả công thức cũ lẫn bộ hiệu chỉnh lần chạy này.';
    const decision = {
      calibratedBetterOnTest: better,
      maeImprovementSignificant: significant,
      rule: 'Đổi hằng số khi trên tập kiểm tra công thức hiệu chỉnh có MAE VÀ MAPE (thời gian xe máy) đều thấp hơn công thức cũ; báo thêm khoảng tin cậy bootstrap của mức giảm MAE.',
      summary: better
        ? `Công thức hiệu chỉnh (${paramLabel(calibrated)}) TỐT HƠN công thức cũ trên tập kiểm tra: MAE ${vn(baseTest.mae, 2)} → ${vn(calTest.mae, 2)} phút, MAPE ${pct(baseTest.mape)} → ${pct(calTest.mape)}, trong ±20% ${pct(baseTest.within20)} → ${pct(calTest.within20)}${significant ? ' (KTC 95% của mức giảm MAE không chứa 0)' : ' (nhưng KTC 95% của mức giảm MAE chứa 0)'}. ${inCodeNote}`
        : `Công thức hiệu chỉnh KHÔNG tốt hơn trên tập kiểm tra (MAE ${vn(baseTest.mae, 2)} → ${vn(calTest.mae, 2)} phút, MAPE ${pct(baseTest.mape)} → ${pct(calTest.mape)}): giữ hằng số cũ. ${inCodeNote}`,
    };

    const osmSource = describeOsmData();

    const now = new Date();
    const snapDistances = ok.flatMap((pair) => [pair.originSnapM ?? 0, pair.destinationSnapM ?? 0]);
    const report = {
      meta: {
        date: localDate(now),
        generatedAt: now.toISOString(),
        revision: gitRevision(),
        osrmUrl: OSRM_URL,
        osmSource,
        seed: SEED,
        targetPairs: TARGET_PAIRS,
        maxPairKm: MAX_PAIR_KM,
        testShare: TEST_SHARE,
        snapLimitM: OSRM_MAX_SNAP_M,
      },
      coverage: {
        listings: listingCount,
        properties: properties.length,
        coveredProperties: covered.length,
        coveredListings: covered.reduce((sum, place) => sum + place.listings, 0),
        landmarks: landmarks.length,
        coveredLandmarks: coveredLandmarks.length,
        coveredByProvince: Object.fromEntries(
          [...new Set(properties.map((place) => place.province))]
            .map((province) => {
              const inProvince = properties.filter((place) => place.province === province);
              return [province, { properties: inProvince.length, covered: inProvince.filter((place) => place.snapM <= OSRM_MAX_SNAP_M).length }] as const;
            })
            .filter(([, value]) => value.covered > 0),
        ),
      },
      pairs: {
        total: allPairs.length,
        landmark: landmarkPairs.length,
        listing: listingPairs.length,
        listingCandidates,
        ok: ok.length,
        noRoute: allPairs.filter((pair) => pair.status === 'no-route').length,
        snapTooFar: allPairs.filter((pair) => pair.status === 'snap-too-far').length,
        osrmRequests,
        usedProperties: new Set(ok.flatMap((pair) => pair.propertyIds)).size,
        testProperties: testIds.size,
        train: train.length,
        test: test.length,
      },
      snap: distribution(snapDistances),
      detour: distribution(ok.map(detourRatio)),
      detourMotorbike: distribution(ok.filter(isMotorbikePair).map(detourRatio)),
      fit: {
        detourRaw: round(fit.detourRaw, 4),
        detourAllPairs: round(fit.detourAllPairs, 4),
        speedRaw: round(fit.speedRaw, 3),
        speedMedian: round(fit.speedMedian, 3),
        nAllPairs: fit.nAllPairs,
        nSpeed: fit.nSpeed,
      },
      models,
      metrics,
      bootstrap,
      linearVariant: linearVariant(train, test),
      bands: bandBreakdown(ok, BASELINE, calibrated),
      regions: perRegion(ok, BASELINE, calibrated),
      decision,
      pairDetails: ok.map((pair) => ({
        kind: pair.kind,
        province: pair.province,
        split: pair.split,
        origin: pair.origin.kind === 'landmark' ? pair.origin.name : `khu trọ ${pair.origin.id.slice(0, 8)}`,
        destination: `khu trọ ${pair.destination.id.slice(0, 8)}`,
        straightKm: round(pair.straightExactKm, 3),
        roadKm: round(roadKm(pair), 3),
        osrmMin: round(osrmMinutes(pair), 2),
        detour: round(detourRatio(pair), 3),
        baselineMin: estimateTravel(pair.origin, pair.destination, BASELINE).minutes,
        calibratedMin: estimateTravel(pair.origin, pair.destination, calibrated).minutes,
        snapM: [round(pair.originSnapM ?? 0, 1), round(pair.destinationSnapM ?? 0, 1)],
      })),
    };

    const outDir = join(__dirname, 'results');
    mkdirSync(outDir, { recursive: true });
    const base = join(outDir, `travel-time-eval-${report.meta.date}`);
    writeFileSync(`${base}.json`, JSON.stringify(report, null, 2).replace(/\n/g, '\r\n') + '\r\n', 'utf8');
    writeFileSync(`${base}.md`, buildMarkdown(report), 'utf8');

    console.log(`Cặp hợp lệ: ${ok.length} (huấn luyện ${train.length}, kiểm tra ${test.length})`);
    console.log(`Hiệu chỉnh: hệ số đường vòng ${fit.detourRaw.toFixed(3)} → ${calibrated.ROAD_DETOUR_FACTOR}, tốc độ ${fit.speedRaw.toFixed(2)} → ${calibrated.MOTORBIKE_KMH} km/h`);
    console.log(`Kiểm tra (thời gian xe máy): MAE ${baseTest.mae} → ${calTest.mae} phút; MAPE ${baseTest.mape} → ${calTest.mape}; ±20% ${baseTest.within20} → ${calTest.within20}`);
    console.log(decision.summary);
    console.log(`Đã ghi ${base}.json và ${base}.md`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
