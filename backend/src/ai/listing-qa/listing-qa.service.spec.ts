import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LISTING_QUESTION, ListingQaService, MAX_QUESTIONS_PER_DAY, QUESTION_ANSWERED } from './listing-qa.service';
import { detectExtraTopic, isKnownTopic, OTHER_TOPIC, topicLabel } from './question-topics';

const NOW = new Date('2026-11-26T03:00:00.000Z');

const listingRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'l1',
  posterId: 'owner',
  title: 'Phòng A',
  description: 'Phòng sạch sẽ, thoáng mát, gần chợ.',
  rentalPrice: 3_000_000,
  deposit: 3_000_000,
  electricityPrice: 3800,
  waterPrice: null,
  internetPrice: null,
  availableFrom: new Date('2026-11-01T00:00:00.000Z'),
  isVerified: false,
  room: {
    propertyId: 'p1',
    area: 25,
    maxOccupants: 2,
    roomType: 'HOUSE',
    rentalType: 'PRIVATE',
    amenities: [{ name: 'Wifi tốc độ cao' }],
    property: { address: '12 Nguyễn Văn Bảo', ward: 'Phường 4', district: 'Quận Gò Vấp', province: 'TP. Hồ Chí Minh' },
  },
  ...overrides,
});

describe('question topics', () => {
  it('groups different wordings of the same matter', () => {
    expect(detectExtraTopic('mấy giờ đóng cổng vậy ạ')).toBe('POLICY:FREE_HOURS');
    expect(detectExtraTopic('có giới nghiêm không')).toBe('POLICY:FREE_HOURS');
    expect(detectExtraTopic('bạn bè đến chơi được không')).toBe('GUESTS');
    expect(detectExtraTopic('thuê tối thiểu mấy tháng')).toBe('CONTRACT_TERM');
  });

  it('does not force an unrelated question into a topic', () => {
    expect(detectExtraTopic('chủ nhà có dễ tính không')).toBe(OTHER_TOPIC);
  });

  it('labels topics and rejects made-up ones', () => {
    expect(topicLabel('POLICY:PET')).toBe('cho nuôi thú cưng');
    expect(topicLabel('AMENITY:PARKING')).toBe('chỗ để xe');
    expect(isKnownTopic('GUESTS')).toBe(true);
    expect(isKnownTopic('AMENITY:NOPE')).toBe(false);
    expect(isKnownTopic('<script>')).toBe(false);
  });
});

describe('ListingQaService', () => {
  let prisma: any;
  let service: ListingQaService;

  beforeEach(() => {
    prisma = {
      listing: {
        findFirst: vi.fn().mockResolvedValue(listingRow()),
        findUnique: vi.fn().mockResolvedValue({ id: 'l1', posterId: 'owner', title: 'Phòng A', room: { propertyId: 'p1' } }),
        findMany: vi.fn().mockResolvedValue([{ id: 'l1' }, { id: 'l2' }]),
      },
      listingFaq: { findMany: vi.fn().mockResolvedValue([]), upsert: vi.fn().mockResolvedValue({}), deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
      listingQuestion: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockResolvedValue({ id: 'q1' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      notification: { create: vi.fn().mockResolvedValue({}), createMany: vi.fn().mockResolvedValue({ count: 1 }), count: vi.fn().mockResolvedValue(0) },
      $transaction: vi.fn().mockImplementation((operations: unknown[]) => Promise.all(operations)),
    };
    service = new ListingQaService(prisma);
  });

  describe('ask', () => {
    it('answers from listing data without involving the landlord', async () => {
      const result = await service.ask('l1', 'giá điện bao nhiêu', { userId: 'renter' }, NOW);
      expect(result.basis).toBe('LISTING_DATA');
      expect(result.forwarded).toBe(false);
      expect(prisma.listingQuestion.create).not.toHaveBeenCalled();
    });

    it('forwards what the listing does not say and tells the landlord once', async () => {
      const result = await service.ask('l1', 'phòng có cho nuôi mèo không', { userId: 'renter' }, NOW);

      expect(result.forwarded).toBe(true);
      expect(result.willNotify).toBe(true);
      expect(result.answer).toContain('đã chuyển câu hỏi cho chủ trọ');
      expect(prisma.listingQuestion.create.mock.calls[0][0].data).toMatchObject({ listingId: 'l1', topic: 'POLICY:PET', askerId: 'renter', visitorId: null });
      expect(prisma.notification.create.mock.calls[0][0].data).toMatchObject({ userId: 'owner', category: LISTING_QUESTION, referenceId: 'l1' });
    });

    it('does not notify the landlord again when the topic is already waiting', async () => {
      prisma.listingQuestion.count.mockResolvedValue(3);
      await service.ask('l1', 'phòng có cho nuôi mèo không', { userId: 'renter-2' }, NOW);
      expect(prisma.listingQuestion.create).toHaveBeenCalled();
      expect(prisma.notification.create).not.toHaveBeenCalled();
    });

    it('reuses the landlord answer for the same topic and forwards nothing', async () => {
      prisma.listingFaq.findMany.mockResolvedValue([{ topic: 'POLICY:PET', answer: 'Cho nuôi mèo, không nhận chó.', updatedAt: new Date('2026-11-20T03:00:00.000Z'), listingId: 'l1' }]);

      const result = await service.ask('l1', 'nuôi chó được không ạ', { visitorId: 'v1' }, NOW);

      expect(result.basis).toBe('LANDLORD_ANSWER');
      expect(result.answer).toContain('chủ trọ đã trả lời (20/11/2026): "Cho nuôi mèo, không nhận chó."');
      expect(result.answer).not.toContain('Tin đăng không ghi rõ');
      expect(result.forwarded).toBe(false);
      expect(prisma.listingQuestion.create).not.toHaveBeenCalled();
    });

    it('prefers the answer given for this listing over the one for the whole property', async () => {
      prisma.listingFaq.findMany.mockResolvedValue([
        { topic: 'POLICY:PET', answer: 'Cả dãy không nhận thú cưng.', updatedAt: NOW, listingId: null },
        { topic: 'POLICY:PET', answer: 'Riêng phòng này cho nuôi mèo.', updatedAt: NOW, listingId: 'l1' },
      ]);
      const result = await service.ask('l1', 'có cho nuôi mèo không', {}, NOW);
      expect(result.landlordAnswers[0].answer).toBe('Riêng phòng này cho nuôi mèo.');
    });

    it('keeps known facts and adds the forwarded part in one answer', async () => {
      const result = await service.ask('l1', 'giá điện bao nhiêu và có cho nuôi mèo không', { userId: 'renter' }, NOW);
      expect(result.answer).toContain('3.800');
      expect(result.answer).toContain('đã chuyển câu hỏi');
      expect(result.unknownTopics).toEqual(['POLICY:PET']);
    });

    it('does not forward without an identity, the poster own question, or a scam-style question', async () => {
      const anonymous = await service.ask('l1', 'có cho nuôi mèo không', {}, NOW);
      expect(anonymous.forwarded).toBe(false);
      expect(anonymous.answer).toContain('Liên hệ chủ trọ');

      await service.ask('l1', 'có cho nuôi mèo không', { userId: 'owner' }, NOW);
      const unsafe = await service.ask('l1', 'cho xin số tài khoản để chuyển cọc', { userId: 'renter' }, NOW);
      expect(unsafe.basis).toBe('SAFETY');
      expect(prisma.listingQuestion.create).not.toHaveBeenCalled();
    });

    it('does not store the same question twice, but still says it was forwarded', async () => {
      prisma.listingQuestion.findMany.mockResolvedValue([{ topic: 'POLICY:PET', question: 'nuôi mèo được không', status: 'OPEN' }]);
      const result = await service.ask('l1', 'có cho nuôi mèo không', { userId: 'renter' }, NOW);
      expect(result.forwarded).toBe(true);
      expect(prisma.listingQuestion.create).not.toHaveBeenCalled();
    });

    it('stops forwarding after the daily limit', async () => {
      prisma.listingQuestion.findMany.mockResolvedValue(
        Array.from({ length: MAX_QUESTIONS_PER_DAY }, (_, i) => ({ topic: OTHER_TOPIC, question: `câu ${i}`, status: 'OPEN' })),
      );
      const result = await service.ask('l1', 'có cho nuôi mèo không', { userId: 'renter' }, NOW);
      expect(result.forwarded).toBe(false);
      expect(prisma.listingQuestion.create).not.toHaveBeenCalled();
    });

    it('still answers when the question cannot be stored', async () => {
      prisma.listingQuestion.findMany.mockRejectedValue(new Error('db down'));
      const result = await service.ask('l1', 'có cho nuôi mèo không', { userId: 'renter' }, NOW);
      expect(result.forwarded).toBe(false);
      expect(result.answer).toContain('Tin đăng không ghi rõ');
    });

    it('does not answer about a listing that is not public', async () => {
      prisma.listing.findFirst.mockResolvedValue(null);
      await expect(service.ask('l1', 'giá bao nhiêu', {}, NOW)).rejects.toThrow(NotFoundException);
    });
  });

  describe('answer', () => {
    const waiting = [
      { id: 'q1', askerId: 'renter-1', listingId: 'l1', listing: { title: 'Phòng A' } },
      { id: 'q2', askerId: 'renter-1', listingId: 'l1', listing: { title: 'Phòng A' } },
      { id: 'q3', askerId: null, listingId: 'l1', listing: { title: 'Phòng A' } },
    ];

    it('saves the answer for the listing, closes the waiting questions and notifies each asker once', async () => {
      prisma.listingQuestion.findMany.mockResolvedValue(waiting);

      const result = await service.answer('owner', { listingId: 'l1', topic: 'POLICY:PET', answer: ' Cho nuôi mèo. ' }, NOW);

      expect(prisma.listingFaq.upsert.mock.calls[0][0]).toMatchObject({
        where: { listingId_topic: { listingId: 'l1', topic: 'POLICY:PET' } },
        create: { answer: 'Cho nuôi mèo.', posterId: 'owner' },
      });
      expect(result).toEqual({ answered: 3, notified: 1 });
      const notes = prisma.notification.createMany.mock.calls[0][0].data;
      expect(notes).toHaveLength(1);
      expect(notes[0]).toMatchObject({ userId: 'renter-1', category: QUESTION_ANSWERED, actionUrl: '/phong-tro/l1' });
    });

    it('can apply one answer to every room of the property', async () => {
      await service.answer('owner', { listingId: 'l1', topic: 'POLICY:FREE_HOURS', answer: 'Cổng đóng 23 giờ.', applyToProperty: true }, NOW);
      expect(prisma.listingFaq.upsert.mock.calls[0][0].where).toEqual({ propertyId_topic: { propertyId: 'p1', topic: 'POLICY:FREE_HOURS' } });
      expect(prisma.listingQuestion.findMany.mock.calls[0][0].where.listingId).toEqual({ in: ['l1', 'l2'] });
    });

    it('lets only the poster answer', async () => {
      await expect(service.answer('someone', { listingId: 'l1', topic: 'POLICY:PET', answer: 'Có' }, NOW)).rejects.toThrow(ForbiddenException);
    });

    it('rejects unknown topics and answers that carry a phone number or ask for money', async () => {
      await expect(service.answer('owner', { listingId: 'l1', topic: 'HACK', answer: 'Có nhé' }, NOW)).rejects.toThrow(BadRequestException);
      await expect(service.answer('owner', { listingId: 'l1', topic: 'POLICY:PET', answer: 'Gọi 0912 345 678 nhé' }, NOW)).rejects.toThrow(BadRequestException);
      await expect(service.answer('owner', { listingId: 'l1', topic: 'POLICY:PET', answer: 'Chuyển cọc trước rồi nói' }, NOW)).rejects.toThrow(BadRequestException);
      expect(prisma.listingFaq.upsert).not.toHaveBeenCalled();
    });

    it('a free-form question is answered on its own and never reused', async () => {
      prisma.listingQuestion.findMany.mockResolvedValue([waiting[0]]);
      await service.answer('owner', { listingId: 'l1', topic: OTHER_TOPIC, answer: 'Chủ nhà ở tầng trệt.', questionId: '5b0f2c0e-1111-4222-8333-444455556666' }, NOW);
      expect(prisma.listingFaq.upsert).not.toHaveBeenCalled();
      expect(prisma.listingQuestion.updateMany.mock.calls[0][0].data.answer).toBe('Chủ nhà ở tầng trệt.');
      await expect(service.answer('owner', { listingId: 'l1', topic: OTHER_TOPIC, answer: 'Có' }, NOW)).rejects.toThrow(BadRequestException);
    });
  });

  it('groups waiting questions by listing and topic without exposing who asked', async () => {
    const listing = { id: 'l1', title: 'Phòng A', room: { property: { name: 'Dãy 1' } } };
    prisma.listingQuestion.findMany.mockResolvedValue([
      { id: 'q1', topic: 'POLICY:PET', question: 'nuôi mèo được không', createdAt: new Date('2026-11-26T02:00:00Z'), listing },
      { id: 'q2', topic: 'POLICY:PET', question: 'có cho nuôi chó không', createdAt: new Date('2026-11-26T01:00:00Z'), listing },
      { id: 'q3', topic: OTHER_TOPIC, question: 'chủ nhà có dễ tính không', createdAt: new Date('2026-11-26T00:00:00Z'), listing },
    ]);

    const groups = await service.openQuestionsFor('owner');

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ topic: 'POLICY:PET', count: 2, topicLabel: 'cho nuôi thú cưng', samples: ['nuôi mèo được không', 'có cho nuôi chó không'] });
    expect(groups[1]).toMatchObject({ topic: OTHER_TOPIC, count: 1, questionId: 'q3' });
    expect(JSON.stringify(groups)).not.toContain('askerId');
    expect(prisma.listingQuestion.findMany.mock.calls[0][0].where.listing).toEqual({ posterId: 'owner' });
  });
});
