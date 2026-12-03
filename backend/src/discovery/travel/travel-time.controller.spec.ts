import { INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { IS_PUBLIC_KEY } from '../../auth/decorators/public.decorator';
import { TravelTimeController } from './travel-time.controller';
import { TravelTimeService } from './travel-time.service';

/** Ứng dụng Nest trong tiến trình (cổng ngẫu nhiên), dịch vụ giả: chỉ kiểm tra định tuyến và kiểm tra dữ liệu vào. */
describe('TravelTimeController', () => {
  let app: INestApplication;
  const travel = {
    travelTimes: vi.fn(),
    health: vi.fn(),
  };

  beforeAll(async () => {
    @Module({
      controllers: [TravelTimeController],
      providers: [{ provide: TravelTimeService, useValue: travel }],
    })
    class TravelTestModule {}

    app = await NestFactory.create(TravelTestModule, { logger: false });
    // Cùng cấu hình với main.ts
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true, transformOptions: { enableImplicitConversion: true } }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    travel.travelTimes.mockReset();
    travel.health.mockReset();
  });

  it('cả hai điểm cuối đều công khai (khách chưa đăng nhập dùng được)', () => {
    const reflector = new Reflector();
    expect(reflector.get(IS_PUBLIC_KEY, TravelTimeController.prototype.travelTimes)).toBe(true);
    expect(reflector.get(IS_PUBLIC_KEY, TravelTimeController.prototype.health)).toBe(true);
  });

  it('POST /discovery/travel-times trả 200 và chuyển điểm gốc, điểm đến cho dịch vụ', async () => {
    const result = { source: 'OSRM', counts: { osrm: 1, estimate: 0 }, items: [{ id: 'a', minutes: 9, km: 3.1, mode: 'motorbike', source: 'OSRM' }] };
    travel.travelTimes.mockResolvedValue(result);

    const response = await request(app.getHttpServer())
      .post('/discovery/travel-times')
      .send({ origin: { lat: 10.7725, lng: 106.698 }, destinations: [{ id: 'a', lat: 10.8015, lng: 106.6558 }] })
      .expect(200);

    expect(response.body).toEqual(result);
    expect(travel.travelTimes).toHaveBeenCalledWith({ lat: 10.7725, lng: 106.698 }, [{ id: 'a', lat: 10.8015, lng: 106.6558 }]);
  });

  it('dữ liệu vào sai: 400, không gọi dịch vụ', async () => {
    const server = app.getHttpServer();
    await request(server).post('/discovery/travel-times').send({ destinations: [] }).expect(400);
    await request(server)
      .post('/discovery/travel-times')
      .send({ origin: { lat: 10.77, lng: 106.69 }, destinations: [{ id: 'a', lat: 120, lng: 106.6 }] })
      .expect(400);
    const tooMany = Array.from({ length: 201 }, (_, i) => ({ id: `l${i}`, lat: 10.8, lng: 106.7 }));
    await request(server).post('/discovery/travel-times').send({ origin: { lat: 10.77, lng: 106.69 }, destinations: tooMany }).expect(400);
    expect(travel.travelTimes).not.toHaveBeenCalled();
  });

  it('GET /discovery/travel-times/health trả tình trạng OSRM', async () => {
    travel.health.mockResolvedValue({ osrm: 'down', url: 'http://localhost:5005', breaker: 'CLOSED' });
    const response = await request(app.getHttpServer()).get('/discovery/travel-times/health').expect(200);
    expect(response.body).toEqual({ osrm: 'down', url: 'http://localhost:5005', breaker: 'CLOSED' });
  });
});
