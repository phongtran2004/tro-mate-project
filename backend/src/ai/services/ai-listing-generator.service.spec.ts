import { describe, expect, it, vi } from 'vitest';
import { MockLlmProvider } from '../core/providers/mock.provider';
import { GenerateListingContentDto } from '../dto/generate-listing-content.dto';
import {
  AiListingGeneratorService,
  buildFallbackListing,
  findUngroundedClaims,
  groundListingText,
} from './ai-listing-generator.service';

const dto = (data: Partial<GenerateListingContentDto> = {}): GenerateListingContentDto => ({
  address: '12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh',
  area: 25,
  price: '3,5 triệu/tháng',
  roomType: 'Phòng trọ',
  amenities: ['Điều hòa / Máy lạnh', 'Wifi tốc độ cao'],
  ...data,
});

/** Những câu chữ mẫu cũ từng viết sẵn mà chủ trọ không hề khai. */
const HARD_CODED_FACTS = /vân tay|chung chủ|24\/7|24\/24|camera|đồng hồ|chợ|siêu thị|ưu đãi|giờ giấc|đại học|trường/i;

describe('findUngroundedClaims', () => {
  it('flags amenities, house rules, nearby places and promotions that were not in the input', () => {
    const claims = findUngroundedClaims('Phòng có khóa vân tay, giờ giấc tự do, gần chợ, nhận ưu đãi cọc.', dto());
    expect(claims).toEqual(expect.arrayContaining(['Khóa vân tay / Thẻ từ', 'giờ giấc tự do', 'gan cho', 'uu dai']));
  });

  it('accepts declared amenities, even when named loosely, and negated mentions', () => {
    expect(findUngroundedClaims('Phòng có máy lạnh và wifi mạnh.', dto())).toEqual([]);
    expect(findUngroundedClaims('Có máy lạnh.', dto({ amenities: ['máy lạnh'] }))).toEqual([]);
    expect(findUngroundedClaims('Phòng không có thang máy.', dto())).toEqual([]);
  });

  it('accepts a place that is part of the address itself', () => {
    expect(findUngroundedClaims('Phòng gần chợ Bà Chiểu.', dto({ address: 'Hẻm 12 gần chợ Bà Chiểu, Bình Thạnh' }))).toEqual([]);
  });
});

describe('groundListingText', () => {
  const fallback = buildFallbackListing(dto(), 'professional');

  it('drops only the sentences that invent facts and reports what was removed', () => {
    const generated = {
      title: 'Cho thuê phòng trọ 25 m² tại Gò Vấp',
      description:
        'Phòng trọ 25 m² tại Gò Vấp, giá 3,5 triệu/tháng. Có máy lạnh và wifi.\nKhóa vân tay, camera 24/7.\nGần trường đại học, tự do giờ giấc. Liên hệ xem phòng ngay.',
    };
    const { content, removed } = groundListingText(generated, dto(), fallback);
    expect(content.title).toBe(generated.title);
    expect(content.description).toContain('Có máy lạnh và wifi.');
    expect(content.description).toContain('Liên hệ xem phòng ngay.');
    expect(content.description).not.toMatch(/vân tay|camera|đại học|giờ giấc/);
    expect(removed).toEqual(expect.arrayContaining(['Khóa vân tay / Thẻ từ', 'Camera an ninh 24/7', 'giờ giấc tự do']));
  });

  it('replaces a title that invents facts and falls back when too little text survives', () => {
    const { content } = groundListingText(
      { title: 'Phòng full nội thất, không chung chủ', description: 'Khóa vân tay an toàn, camera 24/24, gần siêu thị và chợ đêm sầm uất.' },
      dto(),
      fallback,
    );
    expect(content).toEqual(fallback);
  });

  it('leaves grounded text untouched', () => {
    const generated = { title: 'Phòng 25 m² Gò Vấp', description: 'Phòng 25 m², có máy lạnh, wifi. Giá 3,5 triệu/tháng.' };
    expect(groundListingText(generated, dto(), fallback)).toEqual({ content: generated, removed: [] });
  });
});

describe('buildFallbackListing', () => {
  it('uses only the input fields and states no extra facts', () => {
    for (const style of ['professional', 'youthful'] as const) {
      const listing = buildFallbackListing(dto(), style);
      const text = `${listing.title}\n${listing.description}`;
      expect(text).not.toMatch(HARD_CODED_FACTS);
      expect(text).toContain('25 m²');
      expect(text).toContain('3,5 triệu/tháng');
      expect(text).toContain('Điều hòa / Máy lạnh');
      expect(findUngroundedClaims(text, dto())).toEqual([]);
      expect(listing.title.length).toBeLessThanOrEqual(90);
    }
  });

  it('omits facts that were not provided instead of inventing defaults', () => {
    const listing = buildFallbackListing(dto({ area: undefined, price: undefined, amenities: [] }), 'professional');
    expect(listing.description).not.toMatch(/m²|Giá thuê|Tiện ích|tiện nghi/);
  });
});

describe('AiListingGeneratorService', () => {
  const runWith = (provider: { name: string; generateJson: (...args: unknown[]) => Promise<unknown> }) => {
    const circuitBreaker = { executeWithFallback: vi.fn((primary: (p: unknown) => unknown) => primary(provider)) };
    return new AiListingGeneratorService(circuitBreaker as never);
  };

  it('asks the model to stay grounded and strips what it still invents', async () => {
    const generateJson = vi.fn().mockResolvedValue({
      professional: { title: 'Phòng trọ 25 m² Gò Vấp', description: 'Phòng 25 m² tại Gò Vấp, giá 3,5 triệu/tháng, có máy lạnh và wifi tốc độ cao. Có thang máy và bảo vệ 24/24.' },
      youthful: { title: 'Phòng xinh Gò Vấp, giờ giấc tự do', description: 'Phòng có wifi nè.' },
    });
    const result = await runWith({ name: 'Test', generateJson }).generateContent(dto({ style: 'all' }));

    const [prompt, , options] = generateJson.mock.calls[0] as [string, unknown, { systemInstruction: string }];
    expect(options.systemInstruction).toContain('QUY TẮC TRUNG THỰC');
    expect(options.systemInstruction).not.toMatch(/tự do giờ giấc, gần trường/);
    expect(prompt).toContain('Điều hòa / Máy lạnh, Wifi tốc độ cao');
    expect(result.variations?.professional.description).toBe('Phòng 25 m² tại Gò Vấp, giá 3,5 triệu/tháng, có máy lạnh và wifi tốc độ cao.');
    expect(result.variations?.youthful.title).toBe(buildFallbackListing(dto(), 'youthful').title);
  });

  it('tells the model which facts are missing instead of filling them in', async () => {
    const generateJson = vi.fn().mockResolvedValue({ title: 'Phòng Gò Vấp', description: 'Phòng ở Gò Vấp, liên hệ xem phòng.' });
    await runWith({ name: 'Test', generateJson }).generateContent(dto({ style: 'professional', area: undefined, price: undefined, amenities: [] }));
    const prompt = generateJson.mock.calls[0][0] as string;
    expect(prompt).toContain('Diện tích: chưa cung cấp');
    expect(prompt).toContain('Giá thuê: chưa cung cấp');
    expect(prompt).toContain('chưa khai báo');
    expect(prompt).not.toContain('Cơ bản đầy đủ');
  });

  it('the mock provider canned listing states no facts about the room', async () => {
    const mock = new MockLlmProvider();
    const result = await runWith(mock as never).generateContent(dto({ style: 'professional' }));
    expect(`${result.title}\n${result.description}`).not.toMatch(HARD_CODED_FACTS);
  });
});
