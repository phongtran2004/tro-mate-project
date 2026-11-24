import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ReportReason, ReportStatus, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportsService } from './reports.service';

describe('ReportsService - Listing Violation Reports', () => {
  let service: ReportsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      listing: {
        findUnique: vi.fn(),
      },
      report: {
        create: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(),
    };
    service = new ReportsService(prisma);
  });

  describe('create', () => {
    const reporterId = 'renter-uuid-1';
    const listingId = 'listing-uuid-1';
    const dto = {
      listingId,
      reason: ReportReason.FAKE_LISTING,
      description: 'Chủ nhà yêu cầu cọc trước 2 triệu khi chưa xem phòng',
    };

    it('should throw NotFoundException if listing does not exist', async () => {
      prisma.listing.findUnique.mockResolvedValue(null);

      await expect(service.create(reporterId, dto)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.listing.findUnique).toHaveBeenCalledWith({
        where: { id: listingId },
        select: { id: true, posterId: true },
      });
    });

    it('should throw BadRequestException if user reports their own listing', async () => {
      prisma.listing.findUnique.mockResolvedValue({
        id: listingId,
        posterId: reporterId, // Same user
      });

      await expect(service.create(reporterId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if user already has a pending report for this listing', async () => {
      prisma.listing.findUnique.mockResolvedValue({
        id: listingId,
        posterId: 'other-landlord-uuid',
      });
      prisma.report.findFirst.mockResolvedValue({
        id: 'existing-report-uuid',
        reporterId,
        listingId,
        status: ReportStatus.PENDING,
      });

      await expect(service.create(reporterId, dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.report.findFirst).toHaveBeenCalledWith({
        where: {
          reporterId,
          listingId,
          status: ReportStatus.PENDING,
        },
      });
    });

    it('should successfully create report when valid', async () => {
      prisma.listing.findUnique.mockResolvedValue({
        id: listingId,
        posterId: 'other-landlord-uuid',
      });
      prisma.report.findFirst.mockResolvedValue(null);
      const createdReport = {
        id: 'report-new-id',
        reporterId,
        listingId,
        reason: dto.reason,
        description: dto.description,
        status: ReportStatus.PENDING,
        createdAt: new Date(),
      };
      prisma.report.create.mockResolvedValue(createdReport);

      const result = await service.create(reporterId, dto);

      expect(result).toEqual(createdReport);
      // the service also loads the listing and reporter (include) to notify administrators
      expect(prisma.report.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            ...dto,
            reporterId,
          },
        }),
      );
    });
  });

  describe('findAll', () => {
    const userId = 'user-uuid-1';

    it('should filter by reporterId for normal users', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll(userId, UserRole.USER, { page: 1, limit: 10 } as any);

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { reporterId: userId },
        }),
      );
    });

    it('should allow ADMIN to query across all reports with optional status filter', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll(userId, UserRole.ADMIN, {
        status: ReportStatus.PENDING,
        page: 1,
        limit: 10,
      } as any);

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: ReportStatus.PENDING },
        }),
      );
    });
  });

  describe('resolve', () => {
    it('should throw BadRequestException if resolution status is PENDING', () => {
      expect(() =>
        service.resolve('report-1', {
          status: ReportStatus.PENDING,
        } as any),
      ).toThrow(BadRequestException);
    });

    it('should update status and resolvedAt when resolving report', async () => {
      const updated = {
        id: 'report-1',
        status: ReportStatus.RESOLVED,
        resolutionNote: 'Đã nhắc nhở chủ nhà cập nhật giá',
        resolvedAt: expect.any(Date),
      };
      prisma.report.update.mockResolvedValue(updated);

      const result = await service.resolve('report-1', {
        status: ReportStatus.RESOLVED,
        resolutionNote: 'Đã nhắc nhở chủ nhà cập nhật giá',
      });

      expect(result).toEqual(updated);
      expect(prisma.report.update).toHaveBeenCalledWith({
        where: { id: 'report-1' },
        data: expect.objectContaining({
          status: ReportStatus.RESOLVED,
          resolutionNote: 'Đã nhắc nhở chủ nhà cập nhật giá',
          resolvedAt: expect.any(Date),
        }),
      });
    });
  });
});
