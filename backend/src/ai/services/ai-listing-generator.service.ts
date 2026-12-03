import { Injectable, Logger } from '@nestjs/common';
import { suggestFromText } from '../amenity/amenity-suggester';
import { CircuitBreakerService } from '../core/circuit-breaker.service';
import { hasAnyPhrase, hasPhrase, toWords } from '../copilot/text';
import { AMENITY_GROUPS, POLICIES } from '../copilot/vocabulary';
import { GenerateListingContentDto, GeneratedListingContentResponse } from '../dto/generate-listing-content.dto';

/**
 * Viết tiêu đề và mô tả tin đăng bằng mô hình ngôn ngữ.
 *
 * Nguyên tắc: tin đăng chỉ được nói điều chủ trọ đã khai. Mô hình hay "làm đẹp" bài viết bằng những
 * điều không ai kiểm chứng (khóa vân tay, giờ giấc tự do, gần trường đại học...), nên:
 *   1. Lời nhắc cấm thêm tiện ích, điều kiện, địa điểm không có trong dữ liệu đầu vào.
 *   2. Sau khi sinh, câu nào vẫn nhắc tới điều không có trong đầu vào thì bị bỏ (groundListingText).
 *   3. Mẫu dự phòng chỉ ghép từ các trường đầu vào, không có câu chữ khẳng định nào viết sẵn.
 */

export type ListingStyle = 'professional' | 'youthful';
export interface ListingText {
  title: string;
  description: string;
}

const AMENITY_CATALOGUE = [...new Set(AMENITY_GROUPS.flatMap((group) => group.dbNames))];

/** Địa điểm lân cận mô hình hay tự thêm; chỉ chấp nhận khi chính địa chỉ đầu vào có nhắc. Viết không dấu. */
const PLACE_CLAIMS = [
  'gan truong', 'truong dh', 'dai hoc', 'gan cho', 'sieu thi', 'cong vien', 'benh vien', 'trung tam thuong mai', 'xe buyt',
  'ben xe', 'ga tau', 'khu cong nghiep', 'gan bien',
];

/** Hứa hẹn khuyến mãi không có trong đầu vào. Viết không dấu. */
const PROMO_CLAIMS = ['uu dai', 'khuyen mai', 'mien phi', 'tang kem'];

const GROUNDING_RULES = `QUY TẮC TRUNG THỰC (bắt buộc):
- Chỉ nhắc tới tiện ích, điều kiện thuê và địa điểm CÓ trong thông tin được cung cấp.
- Không tự thêm tiện ích (ví dụ khóa vân tay, camera, máy lạnh), điều kiện thuê (ví dụ giờ giấc tự do, không chung chủ, nuôi thú cưng, đầy đủ nội thất) hay địa điểm lân cận (ví dụ gần trường, chợ, siêu thị) nếu không được cung cấp.
- Thông tin nào không có thì bỏ qua, không đoán, không viết chung chung để lấp chỗ trống.
- Không hứa ưu đãi, khuyến mãi hay giảm giá.`;

const STYLE_GUIDE: Record<ListingStyle, string> = {
  professional: 'Lịch sự, chuyên nghiệp, rõ ràng về giá và chi phí. Phù hợp người đi làm, gia đình trẻ.',
  youthful: 'Trẻ trung, thân thiện, dùng emoji vừa phải, câu ngắn dễ đọc. Phù hợp sinh viên và người trẻ.',
};

/** Định dạng giá đầu vào; trả về undefined khi không có giá. */
export function formatListingPrice(value?: string | number): string | undefined {
  if (value === undefined || value === null) return undefined;
  const raw = String(value).trim();
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  if (lower.includes('thỏa thuận') || lower.includes('triệu') || lower.includes('nghìn') || lower.includes('đ')) return raw;
  const amount = Number(raw.replace(/[^0-9]/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  return amount > 1000 ? `${amount.toLocaleString('vi-VN')} đ/tháng` : raw;
}

const hasArea = (dto: GenerateListingContentDto): dto is GenerateListingContentDto & { area: number } =>
  typeof dto.area === 'number' && Number.isFinite(dto.area) && dto.area > 0;

const inputAmenities = (dto: GenerateListingContentDto) => (dto.amenities ?? []).map((name) => name.trim()).filter(Boolean);

/** Các dòng thông số đưa vào lời nhắc: thiếu thông tin nào thì nói rõ để mô hình không tự điền. */
function factLines(dto: GenerateListingContentDto): string {
  const price = formatListingPrice(dto.price);
  const amenities = inputAmenities(dto);
  return [
    `- Địa chỉ: ${dto.address}`,
    hasArea(dto) ? `- Diện tích: ${dto.area} m²` : '- Diện tích: chưa cung cấp (không nhắc tới diện tích)',
    price ? `- Giá thuê: ${price}` : '- Giá thuê: chưa cung cấp (không nhắc tới giá)',
    dto.roomType?.trim() ? `- Loại phòng: ${dto.roomType.trim()}` : '- Loại phòng: phòng cho thuê',
    amenities.length > 0
      ? `- Tiện ích có sẵn (chỉ được nhắc các tiện ích này): ${amenities.join(', ')}`
      : '- Tiện ích: chủ trọ chưa khai báo (không nhắc tới tiện ích cụ thể nào)',
  ].join('\n');
}

/** Tiện ích chủ trọ đã khai, quy về tên trong danh mục (chủ trọ có thể gõ "máy lạnh" thay cho "Điều hòa / Máy lạnh"). */
function declaredAmenities(dto: GenerateListingContentDto): string[] {
  const names = inputAmenities(dto);
  const declared = new Set(names.filter((name) => AMENITY_CATALOGUE.includes(name)));
  for (const suggestion of suggestFromText(names.join('. '), AMENITY_CATALOGUE)) declared.add(suggestion.name);
  return [...declared];
}

/** Những điều đoạn văn khẳng định mà dữ liệu đầu vào không có. */
export function findUngroundedClaims(text: string, dto: GenerateListingContentDto): string[] {
  const words = toWords(text);
  const addressWords = toWords(dto.address ?? '');
  return [
    ...suggestFromText(text, AMENITY_CATALOGUE, declaredAmenities(dto)).map((item) => item.name),
    ...POLICIES.filter((policy) => hasAnyPhrase(words, policy.positive)).map((policy) => policy.label),
    ...PLACE_CLAIMS.filter((phrase) => hasPhrase(words, phrase) && !hasPhrase(addressWords, phrase)),
    ...PROMO_CLAIMS.filter((phrase) => hasPhrase(words, phrase)),
  ];
}

/**
 * Bỏ những câu nhắc tới điều không có trong đầu vào. Tiêu đề sai thì thay bằng tiêu đề của mẫu dự phòng;
 * mô tả bị cắt quá nhiều (còn dưới một nửa) thì dùng hẳn mô tả của mẫu dự phòng.
 */
export function groundListingText(
  content: ListingText,
  dto: GenerateListingContentDto,
  fallback: ListingText,
): { content: ListingText; removed: string[] } {
  const removed = new Set<string>();
  const check = (text: string) => {
    const claims = findUngroundedClaims(text, dto);
    claims.forEach((claim) => removed.add(claim));
    return claims.length === 0;
  };

  const title = check(content.title) ? content.title : fallback.title;

  const lines = content.description.split('\n').map((line) => {
    if (!line.trim()) return line;
    const kept = line.split(/(?<=[.!?…])\s+/).filter(check);
    return kept.length > 0 ? kept.join(' ') : null;
  });
  let description = lines
    .filter((line): line is string => line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (removed.size > 0 && description.length < Math.max(60, content.description.trim().length / 2)) description = fallback.description;

  return { content: { title, description }, removed: [...removed] };
}

const clipTitle = (title: string) => (title.length > 90 ? `${title.slice(0, 89).trimEnd()}…` : title);

/** Mẫu dự phòng khi không gọi được mô hình: chỉ ghép từ các trường đầu vào. */
export function buildFallbackListing(dto: GenerateListingContentDto, style: ListingStyle): ListingText {
  const address = dto.address.trim();
  const shortAddress = address.split(',')[0].trim() || address;
  const roomLabel = (dto.roomType?.trim() || 'phòng trọ').toLowerCase();
  const price = formatListingPrice(dto.price);
  const area = hasArea(dto) ? `${dto.area} m²` : undefined;
  const amenities = inputAmenities(dto);

  if (style === 'youthful') {
    return {
      title: clipTitle(`✨ Cho thuê ${roomLabel}${area ? ` ${area}` : ''} ở ${shortAddress}${price ? ` – ${price}` : ''}`),
      description: [
        `✨ Cho thuê ${roomLabel} ở ${address} nè!`,
        area && `📐 Diện tích: ${area}`,
        price && `💰 Giá thuê: ${price}`,
        amenities.length > 0 && `🛋 Có sẵn:\n${amenities.map((name) => `- ${name}`).join('\n')}`,
        '📞 Nhắn tin hoặc gọi để hẹn xem phòng nha!',
      ]
        .filter(Boolean)
        .join('\n\n'),
    };
  }

  const details = [price && `- Giá thuê: ${price}`, area && `- Diện tích: ${area}`, dto.roomType?.trim() && `- Loại phòng: ${dto.roomType.trim()}`].filter(Boolean);
  return {
    title: clipTitle(`Cho thuê ${roomLabel}${area ? ` ${area}` : ''} tại ${shortAddress}`),
    description: [
      `Cho thuê ${roomLabel} tại ${address}.`,
      details.length > 0 && `Thông tin phòng:\n${details.join('\n')}`,
      amenities.length > 0 && `Tiện ích có sẵn:\n${amenities.map((name) => `- ${name}`).join('\n')}`,
      'Vui lòng liên hệ để được tư vấn và hẹn lịch xem phòng trực tiếp.',
    ]
      .filter(Boolean)
      .join('\n\n'),
  };
}

@Injectable()
export class AiListingGeneratorService {
  private readonly logger = new Logger(AiListingGeneratorService.name);

  constructor(private readonly circuitBreaker: CircuitBreakerService) {}

  /** Kiểm tra bài mô hình viết; thiếu trường thì dùng mẫu dự phòng. */
  private ground(dto: GenerateListingContentDto, style: ListingStyle, content: Partial<ListingText> | undefined, provider: string): ListingText {
    const fallback = buildFallbackListing(dto, style);
    if (!content?.title?.trim() || !content?.description?.trim()) return fallback;
    const result = groundListingText({ title: content.title.trim(), description: content.description.trim() }, dto, fallback);
    if (result.removed.length > 0) {
      this.logger.warn(`[${provider}] Dropped ungrounded claims from generated listing (${style}): ${result.removed.join(', ')}`);
    }
    return result.content;
  }

  async generateContent(dto: GenerateListingContentDto): Promise<GeneratedListingContentResponse> {
    const style = dto.style || 'all';

    // BATCH MODE: sinh cả 2 phong cách trong 1 lượt gọi (tiết kiệm thời gian & API quota)
    if (style === 'all') {
      const systemInstruction = `Bạn là người viết tin đăng cho thuê phòng trọ trên nền tảng Trọ Mate.
Nhiệm vụ: viết đồng thời 2 phong cách tin đăng cho cùng một phòng:
1. "professional": ${STYLE_GUIDE.professional}
2. "youthful": ${STYLE_GUIDE.youthful}

${GROUNDING_RULES}

Định dạng đầu ra BẮT BUỘC là JSON thuần túy có đúng 2 trường:
{
  "professional": { "title": "Tiêu đề dưới 90 ký tự", "description": "Mô tả, dùng gạch đầu dòng rõ ràng" },
  "youthful": { "title": "Tiêu đề dưới 90 ký tự", "description": "Mô tả gần gũi, câu ngắn" }
}
KHÔNG được thêm bất kỳ lời dẫn hay markdown ticks ngoài JSON.`;

      const prompt = `Hãy viết tin đăng cho phòng trọ với các thông số sau:
${factLines(dto)}

Yêu cầu: viết súc tích, mỗi bài mô tả 80-180 từ, chỉ dùng thông tin ở trên. Viết đủ cả 2 phong cách 'professional' và 'youthful' theo định dạng JSON yêu cầu.`;

      return this.circuitBreaker.executeWithFallback(
        async (provider) => {
          this.logger.log(`⚡ Batch generating listing content (both styles) using [${provider.name}]`);
          const jsonResult = await provider.generateJson<{
            professional?: Partial<ListingText>;
            youthful?: Partial<ListingText>;
          }>(prompt, null, {
            systemInstruction,
            temperature: 0.5,
            maxOutputTokens: 1200,
            timeoutMs: 25000,
          });

          const professional = this.ground(dto, 'professional', jsonResult?.professional, provider.name);
          const youthful = this.ground(dto, 'youthful', jsonResult?.youthful, provider.name);
          return { ...professional, style: 'all', provider: provider.name, variations: { professional, youthful } };
        },
        async () => {
          this.logger.warn('⚡ Using deterministic fallback template for batch listing content');
          const professional = buildFallbackListing(dto, 'professional');
          const youthful = buildFallbackListing(dto, 'youthful');
          return { ...professional, style: 'all', provider: 'DeterministicFallback', variations: { professional, youthful } };
        },
      );
    }

    // SINGLE STYLE MODE
    const systemInstruction = `Bạn là người viết tin đăng cho thuê phòng trọ trên nền tảng Trọ Mate.
Nhiệm vụ: viết Tiêu đề (rõ ràng, thu hút) và Bài mô tả phòng trọ.

${GROUNDING_RULES}

Định dạng: BẮT BUỘC trả về JSON thuần có đúng 2 trường:
{
  "title": "Tiêu đề bài đăng dưới 90 ký tự",
  "description": "Nội dung mô tả, có phân đoạn, dùng gạch đầu dòng rõ ràng"
}
KHÔNG được thêm bất kỳ lời dẫn hay markdown ticks ngoài JSON.`;

    const prompt = `Hãy viết tin đăng cho phòng trọ với các thông số sau:
${factLines(dto)}
- Phong cách: ${STYLE_GUIDE[style]}

Chỉ dùng thông tin ở trên; viết hấp dẫn nhưng chân thực.`;

    return this.circuitBreaker.executeWithFallback(
      async (provider) => {
        this.logger.log(`✍️ Generating single listing content using [${provider.name}] (${style})`);
        const jsonResult = await provider.generateJson<Partial<ListingText>>(prompt, null, {
          systemInstruction,
          temperature: 0.5,
        });
        return { ...this.ground(dto, style, jsonResult, provider.name), style, provider: provider.name };
      },
      async () => {
        this.logger.warn('⚡ Using deterministic fallback template for listing content');
        return { ...buildFallbackListing(dto, style), style, provider: 'DeterministicFallback' };
      },
    );
  }
}
