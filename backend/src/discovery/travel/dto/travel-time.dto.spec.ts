import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { MAX_TRAVEL_DESTINATIONS, TravelTimesRequestDto } from './travel-time.dto';

/** Cùng tuỳ chọn với ValidationPipe toàn cục trong main.ts. */
function check(body: unknown) {
  const dto = plainToInstance(TravelTimesRequestDto, body, { enableImplicitConversion: true });
  const errors = validateSync(dto, { whitelist: true, forbidNonWhitelisted: true });
  return { dto, errors };
}

/** Gom đường dẫn các trường lỗi, VD "destinations.0.lat". */
function failedPaths(errors: ReturnType<typeof validateSync>, prefix = ''): string[] {
  return errors.flatMap((error) => {
    const path = prefix ? `${prefix}.${error.property}` : error.property;
    return error.children?.length ? failedPaths(error.children, path) : [path];
  });
}

const valid = {
  origin: { lat: 10.7725, lng: 106.698 },
  destinations: [
    { id: 'listing-1', lat: 10.8015, lng: 106.6558 },
    { id: 'landmark:ben-thanh', lat: 10.7725, lng: 106.698 },
  ],
};

describe('TravelTimesRequestDto', () => {
  it('nhận yêu cầu hợp lệ', () => {
    const { dto, errors } = check(valid);
    expect(errors).toEqual([]);
    expect(dto.destinations[1].id).toBe('landmark:ben-thanh');
  });

  it('nhận danh sách rỗng và đúng 200 điểm', () => {
    expect(check({ ...valid, destinations: [] }).errors).toEqual([]);
    const max = Array.from({ length: MAX_TRAVEL_DESTINATIONS }, (_, i) => ({ id: `l${i}`, lat: 10.8, lng: 106.7 }));
    expect(check({ ...valid, destinations: max }).errors).toEqual([]);
  });

  it('từ chối quá 200 điểm đến', () => {
    const tooMany = Array.from({ length: MAX_TRAVEL_DESTINATIONS + 1 }, (_, i) => ({ id: `l${i}`, lat: 10.8, lng: 106.7 }));
    expect(failedPaths(check({ ...valid, destinations: tooMany }).errors)).toEqual(['destinations']);
  });

  it('bắt buộc có điểm xuất phát và danh sách điểm đến', () => {
    expect(failedPaths(check({ destinations: [] }).errors)).toEqual(['origin']);
    expect(failedPaths(check({ origin: valid.origin }).errors)).toEqual(['destinations']);
    expect(failedPaths(check({ ...valid, destinations: 'all' }).errors)).toEqual(['destinations']);
  });

  it('từ chối vĩ độ, kinh độ ngoài phạm vi hoặc không phải số', () => {
    expect(failedPaths(check({ ...valid, origin: { lat: 91, lng: 106 } }).errors)).toEqual(['origin.lat']);
    expect(failedPaths(check({ ...valid, origin: { lat: 10, lng: -181 } }).errors)).toEqual(['origin.lng']);
    expect(failedPaths(check({ ...valid, origin: { lat: 'abc', lng: 106 } }).errors)).toEqual(['origin.lat']);
    expect(failedPaths(check({ ...valid, origin: { lng: 106 } }).errors)).toEqual(['origin.lat']);
    const bad = [{ id: 'x', lat: 10.8, lng: Number.POSITIVE_INFINITY }];
    expect(failedPaths(check({ ...valid, destinations: bad }).errors)).toEqual(['destinations.0.lng']);
  });

  it('toạ độ ngoài Việt Nam vẫn hợp lệ (máy chủ trả ước tính, không làm hỏng cả danh sách)', () => {
    const abroad = [{ id: 'bangkok', lat: 13.7563, lng: 100.5018 }];
    expect(check({ ...valid, destinations: abroad }).errors).toEqual([]);
  });

  it('mã điểm đến bắt buộc, là chuỗi không rỗng, tối đa 64 ký tự', () => {
    expect(failedPaths(check({ ...valid, destinations: [{ lat: 10.8, lng: 106.7 }] }).errors)).toEqual(['destinations.0.id']);
    expect(failedPaths(check({ ...valid, destinations: [{ id: '', lat: 10.8, lng: 106.7 }] }).errors)).toEqual(['destinations.0.id']);
    expect(failedPaths(check({ ...valid, destinations: [{ id: 'x'.repeat(65), lat: 10.8, lng: 106.7 }] }).errors)).toEqual([
      'destinations.0.id',
    ]);
  });

  it('từ chối trường lạ', () => {
    expect(failedPaths(check({ ...valid, profile: 'car' }).errors)).toEqual(['profile']);
    const extra = [{ id: 'x', lat: 10.8, lng: 106.7, name: 'Phòng A' }];
    expect(failedPaths(check({ ...valid, destinations: extra }).errors)).toEqual(['destinations.0.name']);
  });
});
