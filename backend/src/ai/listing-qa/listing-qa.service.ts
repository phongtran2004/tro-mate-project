import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ListingQuestionStatus, ListingStatus, NotificationChannel, NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { hasAnyPhrase, toWords } from '../copilot/text';
import { AnswerListingQuestionDto, DismissListingQuestionDto } from '../dto/listing-question.dto';
import { answerListingQuestion, AnswerBasis, ListingAnswer } from './listing-qa';
import { isKnownTopic, OTHER_TOPIC, topicLabel } from './question-topics';

export interface QuestionAsker {
  userId?: string;
  visitorId?: string;
}

export interface LandlordAnswer {
  topic: string;
  label: string;
  answer: string;
  answeredAt: Date;
}

export interface ListingAskResult extends Omit<ListingAnswer, 'basis'> {
  basis: AnswerBasis | 'LANDLORD_ANSWER';
  /** Câu trả lời chủ trọ đã cung cấp trước đó cho các chủ đề được hỏi. */
  landlordAnswers: LandlordAnswer[];
  /** Câu hỏi đã được chuyển cho chủ trọ. */
  forwarded: boolean;
  /** Người hỏi sẽ được báo khi chủ trọ trả lời (chỉ khi đã đăng nhập). */
  willNotify: boolean;
}

export interface OpenQuestionGroup {
  listingId: string;
  listingTitle: string;
  propertyName: string | null;
  topic: string;
  topicLabel: string;
  /** Số người đã hỏi về chủ đề này. */
  count: number;
  samples: string[];
  latestAt: Date;
  /** Chỉ có với chủ đề OTHER: mỗi câu hỏi được trả lời riêng. */
  questionId?: string;
}

export const LISTING_QUESTION = 'LISTING_QUESTION';
export const QUESTION_ANSWERED = 'QUESTION_ANSWERED';
/** Một người chỉ chuyển được chừng này câu hỏi cho một tin trong 24 giờ, để chủ trọ không bị làm phiền. */
export const MAX_QUESTIONS_PER_DAY = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const CONTACT_HINT = 'Bạn có thể bấm "Liên hệ chủ trọ" để hỏi trực tiếp.';
/** Câu trả lời hiển thị công khai nên không được dùng để đưa số tài khoản hay kêu gọi chuyển tiền. */
const UNSAFE_ANSWER_PHRASES = ['so tai khoan', 'stk', 'chuyen khoan truoc', 'chuyen coc', 'coc truoc', 'chuyen tien truoc', 'dat coc online'];

const dateLabel = (at: Date) =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(at);

/**
 * Hỏi đáp về một tin đăng, có vòng tự học:
 *   1. Trả lời bằng dữ liệu của tin (luật, không suy đoán).
 *   2. Điều tin chưa nêu: dùng câu trả lời chủ trọ đã cung cấp cho đúng chủ đề đó, nếu có.
 *   3. Chưa ai trả lời: chuyển câu hỏi cho chủ trọ. Chủ trọ trả lời một lần, những người hỏi sau được
 *      trả lời tự động và người đã hỏi được báo.
 * Hệ thống không bao giờ tự nghĩ ra câu trả lời thay chủ trọ; mọi câu trả lời đều ghi rõ nguồn.
 */
@Injectable()
export class ListingQaService {
  private readonly logger = new Logger(ListingQaService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Chỉ trả lời về tin đang hiển thị công khai: tin nháp, chờ duyệt, bị ẩn không lộ nội dung qua đường này. */
  async ask(listingId: string, question: string, asker: QuestionAsker = {}, now: Date = new Date()): Promise<ListingAskResult> {
    const listing = await this.prisma.listing.findFirst({
      where: { id: listingId, status: ListingStatus.PUBLISHED },
      select: {
        id: true,
        posterId: true,
        title: true,
        description: true,
        rentalPrice: true,
        deposit: true,
        electricityPrice: true,
        waterPrice: true,
        internetPrice: true,
        availableFrom: true,
        isVerified: true,
        room: {
          select: {
            propertyId: true,
            area: true,
            maxOccupants: true,
            roomType: true,
            rentalType: true,
            amenities: { select: { name: true } },
            property: { select: { address: true, ward: true, district: true, province: true } },
          },
        },
      },
    });
    if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');

    const property = listing.room.property;
    const base = answerListingQuestion(
      question,
      {
        title: listing.title,
        description: listing.description,
        rentalPrice: Number(listing.rentalPrice),
        deposit: Number(listing.deposit),
        electricityPrice: listing.electricityPrice == null ? null : Number(listing.electricityPrice),
        waterPrice: listing.waterPrice == null ? null : Number(listing.waterPrice),
        internetPrice: listing.internetPrice == null ? null : Number(listing.internetPrice),
        area: listing.room.area,
        maxOccupants: listing.room.maxOccupants,
        roomType: listing.room.roomType,
        rentalType: listing.room.rentalType,
        amenityNames: listing.room.amenities.map((amenity) => amenity.name),
        address: [property.address, property.ward, property.district, property.province].filter(Boolean).join(', '),
        availableFrom: listing.availableFrom,
        isVerified: listing.isVerified,
      },
      now,
    );
    if (base.basis === 'SAFETY' || base.unknownTopics.length === 0) {
      return { ...base, landlordAnswers: [], forwarded: false, willNotify: false };
    }

    const landlordAnswers = await this.landlordAnswersFor(listing.id, listing.room.propertyId, base.unknownTopics);
    const answered = new Set(landlordAnswers.map((item) => item.topic));
    const stillOpen = base.unknownTopics.filter((topic) => !answered.has(topic));

    let forwarded = false;
    if (stillOpen.length > 0) {
      forwarded = await this.forward({ id: listing.id, posterId: listing.posterId, title: listing.title }, question, stillOpen, asker, now);
    }

    const lines: string[] = [];
    for (const part of base.parts) {
      if (part.known) lines.push(part.text);
    }
    for (const item of landlordAnswers) {
      lines.push(`Về ${item.label}, chủ trọ đã trả lời (${dateLabel(item.answeredAt)}): "${item.answer}"`);
    }
    for (const part of base.parts) {
      if (!part.known && !answered.has(part.key)) lines.push(part.text);
    }
    if (base.parts.length === 0 && stillOpen.length > 0) lines.push('Tin đăng không có thông tin về điều bạn hỏi.');

    const willNotify = forwarded && Boolean(asker.userId);
    if (forwarded) {
      lines.push(
        willNotify
          ? 'Mình đã chuyển câu hỏi cho chủ trọ; bạn sẽ nhận thông báo khi có câu trả lời.'
          : 'Mình đã chuyển câu hỏi cho chủ trọ. Bạn đăng nhập để được báo khi có câu trả lời.',
      );
    } else if (stillOpen.length > 0) {
      lines.push(CONTACT_HINT);
    }

    return {
      answer: lines.join(' '),
      basis: landlordAnswers.length > 0 ? 'LANDLORD_ANSWER' : base.basis,
      topics: base.topics,
      unknownTopics: stillOpen,
      parts: base.parts,
      suggestContact: stillOpen.length > 0,
      landlordAnswers,
      forwarded,
      willNotify,
    };
  }

  /** Câu trả lời của chủ trọ cho các chủ đề: của riêng tin này được ưu tiên hơn của cả dãy trọ. */
  private async landlordAnswersFor(listingId: string, propertyId: string, topics: string[]): Promise<LandlordAnswer[]> {
    const reusable = topics.filter((topic) => topic !== OTHER_TOPIC);
    if (reusable.length === 0) return [];
    const rows = await this.prisma.listingFaq.findMany({
      where: { topic: { in: reusable }, OR: [{ listingId }, { propertyId }] },
      select: { topic: true, answer: true, updatedAt: true, listingId: true },
    });
    const byTopic = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      const current = byTopic.get(row.topic);
      if (!current || (row.listingId && !current.listingId)) byTopic.set(row.topic, row);
    }
    return reusable
      .filter((topic) => byTopic.has(topic))
      .map((topic) => {
        const row = byTopic.get(topic)!;
        return { topic, label: topicLabel(topic), answer: row.answer, answeredAt: row.updatedAt };
      });
  }

  /** Lưu câu hỏi cho chủ trọ. Trả về false khi không chuyển (không rõ người hỏi, tự hỏi tin mình, hỏi quá nhiều). */
  private async forward(
    listing: { id: string; posterId: string; title: string },
    question: string,
    topics: string[],
    asker: QuestionAsker,
    now: Date,
  ): Promise<boolean> {
    if (!asker.userId && !asker.visitorId) return false;
    if (asker.userId === listing.posterId) return false;
    const who = asker.userId ? { askerId: asker.userId } : { visitorId: asker.visitorId, askerId: null };

    try {
      const mine = await this.prisma.listingQuestion.findMany({
        where: { listingId: listing.id, ...who, createdAt: { gte: new Date(now.getTime() - DAY_MS) } },
        select: { topic: true, question: true, status: true },
      });
      let budget = MAX_QUESTIONS_PER_DAY - mine.length;
      let recorded = false;
      for (const topic of topics) {
        const repeated = mine.some(
          (row) => row.status === ListingQuestionStatus.OPEN && row.topic === topic && (topic !== OTHER_TOPIC || toWords(row.question) === toWords(question)),
        );
        if (repeated) {
          recorded = true; // đã chuyển từ trước, không tạo bản ghi trùng
          continue;
        }
        if (budget <= 0) continue;
        const othersWaiting = await this.prisma.listingQuestion.count({
          where: { listingId: listing.id, topic, status: ListingQuestionStatus.OPEN },
        });
        await this.prisma.listingQuestion.create({
          data: { listingId: listing.id, topic, question: question.slice(0, 300), askerId: asker.userId ?? null, visitorId: asker.userId ? null : asker.visitorId },
        });
        budget -= 1;
        recorded = true;
        await this.notifyLandlord(listing, topic, question, othersWaiting, now);
      }
      return recorded;
    } catch (error: any) {
      // Không lưu được câu hỏi thì người dùng vẫn phải nhận được câu trả lời từ dữ liệu của tin
      this.logger.warn(`Failed to forward listing question: ${error?.message}`);
      return false;
    }
  }

  /** Báo cho chủ trọ khi một chủ đề được hỏi lần đầu; câu hỏi tự do thì tối đa một thông báo mỗi giờ cho một tin. */
  private async notifyLandlord(listing: { id: string; posterId: string; title: string }, topic: string, question: string, othersWaiting: number, now: Date) {
    if (topic !== OTHER_TOPIC && othersWaiting > 0) return;
    if (topic === OTHER_TOPIC) {
      const recent = await this.prisma.notification.count({
        where: { userId: listing.posterId, category: LISTING_QUESTION, referenceId: listing.id, createdAt: { gte: new Date(now.getTime() - HOUR_MS) } },
      });
      if (recent > 0) return;
    }
    await this.prisma.notification.create({
      data: {
        userId: listing.posterId,
        type: NotificationType.LISTING,
        channel: NotificationChannel.IN_APP,
        category: LISTING_QUESTION,
        title: 'Khách hỏi về tin đăng của bạn',
        content: `Có người hỏi về ${topicLabel(topic)} ở tin "${listing.title}": "${question.slice(0, 200)}". Bạn trả lời một lần, hệ thống sẽ tự trả lời cho những người hỏi sau.`,
        referenceId: listing.id,
        actionUrl: '/quan-ly/tin-dang',
      },
    });
  }

  /** Các câu hỏi đang chờ chủ trọ trả lời, gom theo tin và chủ đề. Không trả về danh tính người hỏi. */
  async openQuestionsFor(posterId: string): Promise<OpenQuestionGroup[]> {
    const rows = await this.prisma.listingQuestion.findMany({
      where: { status: ListingQuestionStatus.OPEN, listing: { posterId } },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: {
        id: true,
        topic: true,
        question: true,
        createdAt: true,
        listing: { select: { id: true, title: true, room: { select: { property: { select: { name: true } } } } } },
      },
    });
    const groups = new Map<string, OpenQuestionGroup>();
    for (const row of rows) {
      const key = row.topic === OTHER_TOPIC ? `q:${row.id}` : `${row.listing.id}|${row.topic}`;
      const group = groups.get(key);
      if (group) {
        group.count += 1;
        if (group.samples.length < 3 && !group.samples.includes(row.question)) group.samples.push(row.question);
        continue;
      }
      groups.set(key, {
        listingId: row.listing.id,
        listingTitle: row.listing.title,
        propertyName: row.listing.room?.property?.name ?? null,
        topic: row.topic,
        topicLabel: topicLabel(row.topic),
        count: 1,
        samples: [row.question],
        latestAt: row.createdAt,
        questionId: row.topic === OTHER_TOPIC ? row.id : undefined,
      });
    }
    return [...groups.values()].sort((a, b) => b.count - a.count || b.latestAt.getTime() - a.latestAt.getTime());
  }

  /** Chủ trọ trả lời một chủ đề (hoặc một câu hỏi tự do). Người đã hỏi được báo; người hỏi sau được trả lời tự động. */
  async answer(posterId: string, dto: AnswerListingQuestionDto, now: Date = new Date()): Promise<{ answered: number; notified: number }> {
    const listing = await this.ownListing(posterId, dto.listingId);
    if (!isKnownTopic(dto.topic)) throw new BadRequestException('Chủ đề câu hỏi không hợp lệ');
    const answer = dto.answer.trim();
    if (hasAnyPhrase(toWords(answer), UNSAFE_ANSWER_PHRASES) || /\d{9,}/.test(answer.replace(/[\s.-]/g, ''))) {
      throw new BadRequestException('Câu trả lời hiển thị công khai nên không được chứa số điện thoại, số tài khoản hay yêu cầu chuyển tiền trước.');
    }

    let where: { id?: string; listingId?: string | { in: string[] }; topic: string; status: ListingQuestionStatus };
    if (dto.topic === OTHER_TOPIC) {
      if (!dto.questionId) throw new BadRequestException('Thiếu mã câu hỏi cần trả lời');
      where = { id: dto.questionId, listingId: listing.id, topic: OTHER_TOPIC, status: ListingQuestionStatus.OPEN };
    } else if (dto.applyToProperty) {
      // Một câu trả lời cho mọi phòng trong dãy (ví dụ giờ giấc, chỗ để xe)
      await this.prisma.$transaction([
        this.prisma.listingFaq.deleteMany({ where: { listingId: listing.id, topic: dto.topic } }),
        this.prisma.listingFaq.upsert({
          where: { propertyId_topic: { propertyId: listing.room.propertyId, topic: dto.topic } },
          create: { propertyId: listing.room.propertyId, topic: dto.topic, answer, posterId },
          update: { answer },
        }),
      ]);
      const siblings = await this.prisma.listing.findMany({
        where: { posterId, room: { propertyId: listing.room.propertyId } },
        select: { id: true },
      });
      where = { listingId: { in: siblings.map((item) => item.id) }, topic: dto.topic, status: ListingQuestionStatus.OPEN };
    } else {
      await this.prisma.listingFaq.upsert({
        where: { listingId_topic: { listingId: listing.id, topic: dto.topic } },
        create: { listingId: listing.id, topic: dto.topic, answer, posterId },
        update: { answer },
      });
      where = { listingId: listing.id, topic: dto.topic, status: ListingQuestionStatus.OPEN };
    }

    const waiting = await this.prisma.listingQuestion.findMany({
      where,
      select: { id: true, askerId: true, listingId: true, listing: { select: { title: true } } },
    });
    if (dto.topic === OTHER_TOPIC && waiting.length === 0) throw new NotFoundException('Không tìm thấy câu hỏi đang chờ trả lời');
    if (waiting.length > 0) {
      await this.prisma.listingQuestion.updateMany({
        where: { id: { in: waiting.map((item) => item.id) }, status: ListingQuestionStatus.OPEN },
        data: { status: ListingQuestionStatus.ANSWERED, answeredAt: now, answer: dto.topic === OTHER_TOPIC ? answer : undefined },
      });
    }

    // Mỗi người hỏi nhận một thông báo cho mỗi tin, dù đã hỏi nhiều lần
    const recipients = new Map<string, { userId: string; listingId: string; title: string }>();
    for (const item of waiting) {
      if (item.askerId) recipients.set(`${item.askerId}|${item.listingId}`, { userId: item.askerId, listingId: item.listingId, title: item.listing.title });
    }
    if (recipients.size > 0) {
      try {
        await this.prisma.notification.createMany({
          data: [...recipients.values()].map((item) => ({
            userId: item.userId,
            type: NotificationType.LISTING,
            channel: NotificationChannel.IN_APP,
            category: QUESTION_ANSWERED,
            title: 'Chủ trọ đã trả lời câu hỏi của bạn',
            content: `Về ${topicLabel(dto.topic)} của tin "${item.title}": "${answer}"`,
            referenceId: item.listingId,
            actionUrl: `/phong-tro/${item.listingId}`,
          })),
        });
      } catch (error: any) {
        this.logger.warn(`Failed to notify askers: ${error?.message}`);
      }
    }
    return { answered: waiting.length, notified: recipients.size };
  }

  /** Chủ trọ bỏ qua một chủ đề hoặc một câu hỏi (không phù hợp, không muốn trả lời). */
  async dismiss(posterId: string, dto: DismissListingQuestionDto): Promise<{ dismissed: number }> {
    const listing = await this.ownListing(posterId, dto.listingId);
    const result = await this.prisma.listingQuestion.updateMany({
      where: {
        listingId: listing.id,
        topic: dto.topic,
        status: ListingQuestionStatus.OPEN,
        ...(dto.topic === OTHER_TOPIC ? { id: dto.questionId ?? '' } : {}),
      },
      data: { status: ListingQuestionStatus.DISMISSED },
    });
    return { dismissed: result.count };
  }

  /** Phần "Chủ trọ đã trả lời" hiển thị công khai trên trang tin. */
  async publicAnswers(listingId: string): Promise<Array<{ topic: string; label: string; question?: string; answer: string; answeredAt: Date }>> {
    const listing = await this.prisma.listing.findFirst({
      where: { id: listingId, status: ListingStatus.PUBLISHED },
      select: { id: true, room: { select: { propertyId: true } } },
    });
    if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');
    const [faqs, oneOff] = await Promise.all([
      this.prisma.listingFaq.findMany({
        where: { OR: [{ listingId: listing.id }, { propertyId: listing.room.propertyId }] },
        orderBy: { updatedAt: 'desc' },
        select: { topic: true, answer: true, updatedAt: true, listingId: true },
      }),
      this.prisma.listingQuestion.findMany({
        where: { listingId: listing.id, topic: OTHER_TOPIC, status: ListingQuestionStatus.ANSWERED, answer: { not: null } },
        orderBy: { answeredAt: 'desc' },
        take: 5,
        select: { question: true, answer: true, answeredAt: true },
      }),
    ]);
    const byTopic = new Map<string, (typeof faqs)[number]>();
    for (const row of faqs) {
      const current = byTopic.get(row.topic);
      if (!current || (row.listingId && !current.listingId)) byTopic.set(row.topic, row);
    }
    return [
      ...[...byTopic.values()].map((row) => ({ topic: row.topic, label: topicLabel(row.topic), answer: row.answer, answeredAt: row.updatedAt })),
      ...oneOff.map((row) => ({ topic: OTHER_TOPIC, label: topicLabel(OTHER_TOPIC), question: row.question, answer: row.answer!, answeredAt: row.answeredAt! })),
    ];
  }

  private async ownListing(posterId: string, listingId: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, posterId: true, title: true, room: { select: { propertyId: true } } },
    });
    if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');
    if (listing.posterId !== posterId) throw new ForbiddenException('Bạn không có quyền trả lời câu hỏi của tin đăng này');
    return listing;
  }
}
