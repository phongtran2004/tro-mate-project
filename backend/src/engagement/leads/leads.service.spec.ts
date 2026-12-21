import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { LeadStatus, UserRole, ViewingAppointmentStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LeadsService } from './leads.service';

describe('LeadsService - Viewing Appointments', () => {
  let service: LeadsService;
  let prisma: any;
  let occupancy: any;

  beforeEach(() => {
    prisma = {
      lead: {
        findUnique: vi.fn(),
        upsert: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      viewingAppointment: {
        create: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(),
    };
    occupancy = {
      occupy: vi.fn().mockResolvedValue({
        room: { id: 'room-1', roomNumber: '101', status: 'OCCUPIED', occupiedAt: new Date() },
        hiddenListingIds: ['listing-uuid-1'],
        cancelledAppointments: 1,
      }),
    };
    service = new LeadsService(prisma, occupancy);
  });

  describe('createAppointment', () => {
    const userId = 'renter-uuid-1';
    const leadId = 'lead-uuid-1';
    const listingId = 'listing-uuid-1';

    it('should throw NotFoundException if lead does not exist', async () => {
      prisma.lead.findUnique.mockResolvedValue(null);

      await expect(
        service.createAppointment(userId, {
          leadId,
          scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user does not own the lead', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: leadId,
        userId: 'different-user-uuid',
        listingId,
        appointments: [],
      });

      await expect(
        service.createAppointment(userId, {
          leadId,
          scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if scheduledAt is in the past', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: leadId,
        userId,
        listingId,
        appointments: [],
      });

      const pastDate = new Date(Date.now() - 3600000).toISOString();

      await expect(
        service.createAppointment(userId, {
          leadId,
          scheduledAt: pastDate,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if conflicting with another confirmed appointment within ±30 mins', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: leadId,
        userId,
        listingId,
        appointments: [],
      });

      const targetTime = new Date(Date.now() + 86400000);
      prisma.viewingAppointment.findFirst.mockResolvedValue({
        id: 'other-confirmed-apt',
        scheduledAt: new Date(targetTime.getTime() + 15 * 60000), // 15 mins later
        status: ViewingAppointmentStatus.CONFIRMED,
      });

      await expect(
        service.createAppointment(userId, {
          leadId,
          scheduledAt: targetTime.toISOString(),
        }),
      ).rejects.toThrow(
        'Khung giờ này chủ nhà đã có lịch hẹn được xác nhận với khách khác. Vui lòng chọn khung giờ cách ít nhất 30 phút.',
      );
    });

    it('should throw BadRequestException if user already has a CONFIRMED appointment', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: leadId,
        userId,
        listingId,
        appointments: [
          {
            id: 'my-confirmed-apt',
            status: ViewingAppointmentStatus.CONFIRMED,
            scheduledAt: new Date(Date.now() + 86400000),
          },
        ],
      });
      prisma.viewingAppointment.findFirst.mockResolvedValue(null);

      await expect(
        service.createAppointment(userId, {
          leadId,
          scheduledAt: new Date(Date.now() + 90000000).toISOString(),
        }),
      ).rejects.toThrow(
        'Lịch hẹn của bạn đã được chủ nhà xác nhận. Vui lòng liên hệ chủ nhà hoặc hủy lịch cũ nếu muốn đặt lại.',
      );
    });

    it('should auto-update existing PENDING appointment instead of creating a duplicate (anti-spam)', async () => {
      const existingPending = {
        id: 'existing-pending-apt',
        status: ViewingAppointmentStatus.PENDING,
        scheduledAt: new Date(Date.now() + 86400000),
        note: 'Ghi chú ban đầu',
      };

      prisma.lead.findUnique.mockResolvedValue({
        id: leadId,
        userId,
        listingId,
        appointments: [existingPending],
      });
      prisma.viewingAppointment.findFirst.mockResolvedValue(null);

      const newDate = new Date(Date.now() + 90000000);
      const updatedPending = {
        ...existingPending,
        scheduledAt: newDate,
        note: 'Đổi sang giờ mới',
      };
      prisma.viewingAppointment.update.mockResolvedValue(updatedPending);

      const result = await service.createAppointment(userId, {
        leadId,
        scheduledAt: newDate.toISOString(),
        note: 'Đổi sang giờ mới',
      });

      expect(result).toEqual(updatedPending);
      expect(prisma.viewingAppointment.update).toHaveBeenCalledWith({
        where: { id: existingPending.id },
        data: expect.objectContaining({
          scheduledAt: newDate,
          note: 'Đổi sang giờ mới',
        }),
      });
      expect(prisma.viewingAppointment.create).not.toHaveBeenCalled();
    });

    it('should create viewing appointment successfully when no existing active appointments', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: leadId,
        userId,
        listingId,
        appointments: [],
      });
      prisma.viewingAppointment.findFirst.mockResolvedValue(null);

      const futureDate = new Date(Date.now() + 86400000);
      const mockCreated = {
        id: 'appointment-uuid-1',
        leadId,
        scheduledAt: futureDate,
        status: ViewingAppointmentStatus.PENDING,
        note: 'Xem phòng chiều mai',
      };
      prisma.viewingAppointment.create.mockResolvedValue(mockCreated);

      const result = await service.createAppointment(userId, {
        leadId,
        scheduledAt: futureDate.toISOString(),
        note: 'Xem phòng chiều mai',
      });

      expect(result).toEqual(mockCreated);
      expect(prisma.viewingAppointment.create).toHaveBeenCalledWith({
        data: {
          leadId,
          scheduledAt: futureDate,
          note: 'Xem phòng chiều mai',
          status: ViewingAppointmentStatus.PENDING,
        },
      });
      expect(prisma.lead.update).toHaveBeenCalledWith({
        where: { id: leadId },
        data: {
          status: LeadStatus.NEW,
          lastInteractionAt: expect.any(Date),
        },
      });
    });

    it('should allow landlord to create confirmed viewing appointment for customer lead', async () => {
      const landlordId = 'landlord-user-uuid';
      const futureDate = new Date(Date.now() + 86400000);
      const mockLead = {
        id: leadId,
        userId: 'some-renter-uuid',
        status: LeadStatus.NEW,
        listingId: 'listing-1',
        listing: { posterId: landlordId },
        appointments: [],
      };
      prisma.lead.findUnique.mockResolvedValue(mockLead);
      prisma.viewingAppointment.findFirst.mockResolvedValue(null);

      const mockCreated = {
        id: 'appt-uuid-landlord',
        leadId,
        scheduledAt: futureDate,
        status: ViewingAppointmentStatus.CONFIRMED,
        note: 'Chủ nhà chốt lịch với khách',
      };
      prisma.viewingAppointment.create.mockResolvedValue(mockCreated);
      prisma.lead.update.mockResolvedValue({ ...mockLead, status: LeadStatus.APPOINTMENT });

      const result = await service.createAppointment(landlordId, {
        leadId,
        scheduledAt: futureDate.toISOString(),
        note: 'Chủ nhà chốt lịch với khách',
      });

      expect(result).toEqual(mockCreated);
      expect(prisma.viewingAppointment.create).toHaveBeenCalledWith({
        data: {
          leadId,
          scheduledAt: futureDate,
          note: 'Chủ nhà chốt lịch với khách',
          status: ViewingAppointmentStatus.CONFIRMED,
        },
      });
      expect(prisma.lead.update).toHaveBeenCalledWith({
        where: { id: leadId },
        data: {
          status: LeadStatus.APPOINTMENT,
          lastInteractionAt: expect.any(Date),
        },
      });
    });

    it('should block renter if they already have an active future confirmed appointment', async () => {
      const renterId = 'renter-uuid';
      const futureConfirmedDate = new Date(Date.now() + 86400000);
      const newRequestedDate = new Date(Date.now() + 172800000);
      const mockLead = {
        id: leadId,
        userId: renterId,
        status: LeadStatus.APPOINTMENT,
        listingId: 'listing-1',
        listing: { posterId: 'other-landlord' },
        appointments: [
          {
            id: 'appt-active',
            status: ViewingAppointmentStatus.CONFIRMED,
            scheduledAt: futureConfirmedDate,
          },
        ],
      };
      prisma.lead.findUnique.mockResolvedValue(mockLead);
      prisma.viewingAppointment.findFirst.mockResolvedValue(null);

      await expect(
        service.createAppointment(renterId, {
          leadId,
          scheduledAt: newRequestedDate.toISOString(),
        }),
      ).rejects.toThrow('Lịch hẹn của bạn đã được chủ nhà xác nhận');
    });

    it('should allow renter to book a new appointment if their previous confirmed appointment was in the past', async () => {
      const renterId = 'renter-uuid';
      const pastConfirmedDate = new Date(Date.now() - 86400000); // 1 day ago
      const newRequestedDate = new Date(Date.now() + 86400000); // 1 day in future
      const mockLead = {
        id: leadId,
        userId: renterId,
        status: LeadStatus.APPOINTMENT,
        listingId: 'listing-1',
        listing: { posterId: 'other-landlord' },
        appointments: [
          {
            id: 'appt-past',
            status: ViewingAppointmentStatus.CONFIRMED,
            scheduledAt: pastConfirmedDate,
          },
        ],
      };
      prisma.lead.findUnique.mockResolvedValue(mockLead);
      prisma.viewingAppointment.findFirst.mockResolvedValue(null);

      const mockCreated = {
        id: 'new-appt-uuid',
        leadId,
        scheduledAt: newRequestedDate,
        status: ViewingAppointmentStatus.PENDING,
      };
      prisma.viewingAppointment.create.mockResolvedValue(mockCreated);
      prisma.lead.update.mockResolvedValue({ ...mockLead, status: LeadStatus.NEW });

      const res = await service.createAppointment(renterId, {
        leadId,
        scheduledAt: newRequestedDate.toISOString(),
      });

      expect(res).toEqual(mockCreated);
      expect(prisma.viewingAppointment.create).toHaveBeenCalledWith({
        data: {
          leadId,
          scheduledAt: newRequestedDate,
          status: ViewingAppointmentStatus.PENDING,
        },
      });
    });
  });

  describe('bookViewing', () => {
    const future = () => new Date(Date.now() + 86400000).toISOString();

    it('refuses a listing that is no longer shown, without creating a lead', async () => {
      prisma.listing = { findUnique: vi.fn().mockResolvedValue({ status: 'HIDDEN', expiredAt: null }) };
      await expect(service.bookViewing('renter-1', { listingId: 'l1', scheduledAt: future() })).rejects.toThrow(BadRequestException);
      expect(prisma.lead.upsert).not.toHaveBeenCalled();
    });

    it('refuses a past time before creating a lead', async () => {
      prisma.listing = { findUnique: vi.fn().mockResolvedValue({ status: 'PUBLISHED', expiredAt: null }) };
      await expect(
        service.bookViewing('renter-1', { listingId: 'l1', scheduledAt: new Date(Date.now() - 1000).toISOString() }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.lead.upsert).not.toHaveBeenCalled();
    });

    it('creates the lead then books through the normal appointment rules', async () => {
      prisma.listing = { findUnique: vi.fn().mockResolvedValue({ status: 'PUBLISHED', expiredAt: null, posterId: 'owner-1' }) };
      const create = vi.spyOn(service, 'create').mockResolvedValue({ id: 'lead-9' } as any);
      const book = vi.spyOn(service, 'createAppointment').mockResolvedValue({ id: 'apt-9', status: 'PENDING' } as any);
      const scheduledAt = future();

      const result = await service.bookViewing('renter-1', { listingId: 'l1', scheduledAt, note: 'Đi 2 người' });

      expect(create).toHaveBeenCalledWith('renter-1', { listingId: 'l1' });
      expect(book).toHaveBeenCalledWith('renter-1', { leadId: 'lead-9', scheduledAt, note: 'Đi 2 người' });
      expect(result).toMatchObject({ id: 'apt-9', status: 'PENDING', listingId: 'l1' });
    });
  });

  describe('getBusySlots', () => {
    it('should throw BadRequestException if date is invalid', async () => {
      await expect(
        service.getBusySlots('listing-1', 'invalid-date'),
      ).rejects.toThrow('Định dạng ngày không hợp lệ (YYYY-MM-DD)');
    });

    it('should return confirmed busy times for a listing on a date', async () => {
      const busyDate = new Date('2026-09-20T10:00:00.000Z');
      prisma.viewingAppointment.findMany.mockResolvedValue([
        { id: 'apt-1', scheduledAt: busyDate },
      ]);

      const result = await service.getBusySlots('listing-1', '2026-09-20');

      expect(result).toEqual({
        busyTimes: [busyDate.toISOString()],
      });
      expect(prisma.viewingAppointment.findMany).toHaveBeenCalledWith({
        where: {
          lead: { listingId: 'listing-1' },
          status: ViewingAppointmentStatus.CONFIRMED,
          scheduledAt: {
            gte: new Date('2026-09-20T00:00:00.000Z'),
            lte: new Date('2026-09-20T23:59:59.999Z'),
          },
        },
        select: {
          id: true,
          scheduledAt: true,
        },
        orderBy: { scheduledAt: 'asc' },
      });
    });
  });

  describe('updateAppointment', () => {
    const renterId = 'renter-uuid';
    const landlordId = 'landlord-uuid';
    const strangerId = 'stranger-uuid';
    const appointmentId = 'apt-uuid-1';

    const future = new Date(Date.now() + 2 * 86400000);
    const mockAppointment = {
      id: appointmentId,
      leadId: 'lead-uuid-1',
      status: ViewingAppointmentStatus.PENDING as ViewingAppointmentStatus,
      scheduledAt: future,
      lead: {
        userId: renterId,
        listingId: 'listing-uuid-1',
        listing: {
          posterId: landlordId,
        },
      },
    };
    const confirmed = { ...mockAppointment, status: ViewingAppointmentStatus.CONFIRMED };

    it('puts a confirmed appointment back to PENDING when the renter changes its time', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(confirmed);
      prisma.viewingAppointment.update.mockImplementation(({ data }: any) => ({ ...confirmed, ...data }));
      const newTime = new Date(Date.now() + 3 * 86400000).toISOString();

      const res = await service.updateAppointment(appointmentId, renterId, UserRole.USER, { scheduledAt: newTime });

      expect(res.status).toBe(ViewingAppointmentStatus.PENDING);
      expect(prisma.lead.update).toHaveBeenCalledWith({
        where: { id: 'lead-uuid-1' },
        data: { status: LeadStatus.CONTACTED },
      });
    });

    it('keeps the appointment confirmed when the landlord changes its time', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(confirmed);
      prisma.viewingAppointment.findFirst.mockResolvedValue(null);
      prisma.viewingAppointment.update.mockImplementation(({ data }: any) => ({ ...confirmed, ...data }));
      const newTime = new Date(Date.now() + 3 * 86400000).toISOString();

      await service.updateAppointment(appointmentId, landlordId, UserRole.USER, {
        scheduledAt: newTime,
        status: ViewingAppointmentStatus.CONFIRMED,
      });

      expect(prisma.viewingAppointment.update.mock.calls[0][0].data.status).toBe(ViewingAppointmentStatus.CONFIRMED);
      expect(prisma.viewingAppointment.findFirst).toHaveBeenCalled();
    });

    it('rejects a new time in the past', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(mockAppointment);
      await expect(
        service.updateAppointment(appointmentId, renterId, UserRole.USER, {
          scheduledAt: new Date(Date.now() - 3600000).toISOString(),
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.viewingAppointment.update).not.toHaveBeenCalled();
    });

    it('refuses to confirm when another guest already holds a confirmed slot within 30 minutes', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(mockAppointment);
      prisma.viewingAppointment.findFirst.mockResolvedValue({ id: 'other' });
      await expect(
        service.updateAppointment(appointmentId, landlordId, UserRole.USER, {
          status: ViewingAppointmentStatus.CONFIRMED,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('refuses to confirm an appointment whose time has already passed', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue({
        ...mockAppointment,
        scheduledAt: new Date(Date.now() - 3600000),
      });
      await expect(
        service.updateAppointment(appointmentId, landlordId, UserRole.USER, {
          status: ViewingAppointmentStatus.CONFIRMED,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('does not reopen a cancelled appointment', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue({
        ...mockAppointment,
        status: ViewingAppointmentStatus.CANCELLED,
      });
      await expect(
        service.updateAppointment(appointmentId, landlordId, UserRole.USER, {
          status: ViewingAppointmentStatus.CONFIRMED,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if appointment does not exist', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(null);

      await expect(
        service.updateAppointment(
          appointmentId,
          landlordId,
          UserRole.USER,
          { status: ViewingAppointmentStatus.CONFIRMED },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user is neither renter, landlord nor admin', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(mockAppointment);

      await expect(
        service.updateAppointment(appointmentId, strangerId, UserRole.USER, {
          status: ViewingAppointmentStatus.CANCELLED,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if renter tries to set status other than CANCELLED', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(mockAppointment);

      await expect(
        service.updateAppointment(appointmentId, renterId, UserRole.USER, {
          status: ViewingAppointmentStatus.CONFIRMED,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow renter to cancel appointment', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(mockAppointment);
      prisma.viewingAppointment.update.mockResolvedValue({
        ...mockAppointment,
        status: ViewingAppointmentStatus.CANCELLED,
      });

      const res = await service.updateAppointment(
        appointmentId,
        renterId,
        UserRole.USER,
        { status: ViewingAppointmentStatus.CANCELLED },
      );

      expect(res.status).toBe(ViewingAppointmentStatus.CANCELLED);
    });

    it('should allow landlord to confirm appointment', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(mockAppointment);
      prisma.viewingAppointment.update.mockResolvedValue({
        ...mockAppointment,
        status: ViewingAppointmentStatus.CONFIRMED,
      });

      const res = await service.updateAppointment(
        appointmentId,
        landlordId,
        UserRole.USER,
        { status: ViewingAppointmentStatus.CONFIRMED },
      );

      expect(res.status).toBe(ViewingAppointmentStatus.CONFIRMED);
    });

    it('keeps the lead status when a viewing is marked COMPLETED (a viewing is not a rental)', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(confirmed);
      prisma.viewingAppointment.update.mockResolvedValue({ ...confirmed, status: ViewingAppointmentStatus.COMPLETED });

      await service.updateAppointment(appointmentId, landlordId, UserRole.USER, {
        status: ViewingAppointmentStatus.COMPLETED,
      });

      expect(prisma.lead.update).not.toHaveBeenCalled();
    });
  });

  describe('create Lead (renter contacts a landlord)', () => {
    const listingId = 'listing-uuid-1';

    beforeEach(() => {
      prisma.listing = { findUnique: vi.fn().mockResolvedValue({ posterId: 'landlord-uuid' }) };
      prisma.lead.upsert.mockResolvedValue({ id: 'lead-1' });
    });

    it('ignores a status sent by the renter, both for a new and an existing lead', async () => {
      prisma.lead.findUnique.mockResolvedValue({ status: LeadStatus.CONTACTED, note: null });

      await service.create('renter-1', { listingId, note: 'Xem số điện thoại', status: LeadStatus.RENTED });

      const args = prisma.lead.upsert.mock.calls[0][0];
      expect(args.create).toEqual({ listingId, label: undefined, note: 'Xem số điện thoại', userId: 'renter-1' });
      expect(args.update.status).toBeUndefined();
    });

    it('reopens a rejected lead as NEW when the renter contacts again', async () => {
      prisma.lead.findUnique.mockResolvedValue({ status: LeadStatus.REJECTED, note: null });

      await service.create('renter-1', { listingId });

      expect(prisma.lead.upsert.mock.calls[0][0].update.status).toBe(LeadStatus.NEW);
    });

    it('refuses a landlord contacting their own listing', async () => {
      await expect(service.create('landlord-uuid', { listingId })).rejects.toThrow(BadRequestException);
      expect(prisma.lead.upsert).not.toHaveBeenCalled();
    });
  });

  describe('update Lead', () => {
    const leadId = 'lead-uuid-1';
    const renterId = 'renter-uuid';
    const landlordId = 'landlord-uuid';
    const strangerId = 'stranger-uuid';

    const mockLead = {
      id: leadId,
      userId: renterId,
      status: LeadStatus.NEW,
      note: 'Old note',
      listingId: 'listing-uuid-1',
      listing: {
        posterId: landlordId,
        roomId: 'room-1',
      },
      appointments: [
        {
          id: 'apt-1',
          status: ViewingAppointmentStatus.PENDING,
          scheduledAt: new Date(Date.now() + 86400000),
        },
      ],
    };

    it('records the rental on the room when the landlord marks the lead RENTED', async () => {
      prisma.lead.findUnique.mockResolvedValue(mockLead);
      prisma.lead.update.mockResolvedValue({ ...mockLead, status: LeadStatus.RENTED, note: 'Ký HĐ 6 tháng' });

      const res: any = await service.update(leadId, landlordId, { status: LeadStatus.RENTED, note: 'Ký HĐ 6 tháng' });

      expect(occupancy.occupy).toHaveBeenCalledWith('room-1', landlordId, { leadId });
      // Trạng thái đã được ghi trong giao tác chốt thuê; lần cập nhật sau chỉ còn ghi chú
      expect(prisma.lead.update.mock.calls[0][0].data).toEqual({ note: 'Ký HĐ 6 tháng' });
      expect(prisma.viewingAppointment.update).not.toHaveBeenCalled();
      expect(res.occupancy).toMatchObject({ hiddenListingIds: ['listing-uuid-1'], cancelledAppointments: 1 });
    });

    it('does not record the rental twice for a lead that is already RENTED', async () => {
      prisma.lead.findUnique.mockResolvedValue({ ...mockLead, status: LeadStatus.RENTED });
      prisma.lead.update.mockResolvedValue({ ...mockLead, status: LeadStatus.RENTED });

      const res: any = await service.update(leadId, landlordId, { status: LeadStatus.RENTED });

      expect(occupancy.occupy).not.toHaveBeenCalled();
      expect(res.occupancy).toBeUndefined();
    });

    it('does not record a rental when the renter tries to mark themselves RENTED', async () => {
      prisma.lead.findUnique.mockResolvedValue(mockLead);
      await expect(service.update(leadId, renterId, { status: LeadStatus.RENTED })).rejects.toThrow(ForbiddenException);
      expect(occupancy.occupy).not.toHaveBeenCalled();
    });

    it('does not let the renter change the lead status (no self-confirmed appointment)', async () => {
      prisma.lead.findUnique.mockResolvedValue(mockLead);

      await expect(
        service.update(leadId, renterId, { status: LeadStatus.APPOINTMENT }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.viewingAppointment.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if lead not found', async () => {
      prisma.lead.findUnique.mockResolvedValue(null);

      await expect(
        service.update(leadId, landlordId, { status: LeadStatus.CONTACTED }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user is stranger', async () => {
      prisma.lead.findUnique.mockResolvedValue(mockLead);

      await expect(
        service.update(leadId, strangerId, { status: LeadStatus.CONTACTED }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow landlord to update lead status to CONTACTED', async () => {
      prisma.lead.findUnique.mockResolvedValue(mockLead);
      prisma.lead.update.mockResolvedValue({
        ...mockLead,
        status: LeadStatus.CONTACTED,
      });

      const res = await service.update(leadId, landlordId, {
        status: LeadStatus.CONTACTED,
      });

      expect(res.status).toBe(LeadStatus.CONTACTED);
      expect(prisma.lead.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: leadId },
          data: { status: LeadStatus.CONTACTED },
        }),
      );
    });

    it('should sync pending appointment to CONFIRMED when status updated to APPOINTMENT', async () => {
      prisma.lead.findUnique.mockResolvedValue(mockLead);
      prisma.viewingAppointment.update.mockResolvedValue({
        id: 'apt-1',
        status: ViewingAppointmentStatus.CONFIRMED,
      });
      prisma.lead.update.mockResolvedValue({
        ...mockLead,
        status: LeadStatus.APPOINTMENT,
      });

      const res = await service.update(leadId, landlordId, {
        status: LeadStatus.APPOINTMENT,
      });

      expect(prisma.viewingAppointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-1' },
        data: { status: ViewingAppointmentStatus.CONFIRMED },
      });
      expect(res.status).toBe(LeadStatus.APPOINTMENT);
    });

    it('should sync appointment to CANCELLED when status updated to REJECTED', async () => {
      prisma.lead.findUnique.mockResolvedValue(mockLead);
      prisma.viewingAppointment.update.mockResolvedValue({
        id: 'apt-1',
        status: ViewingAppointmentStatus.CANCELLED,
      });
      prisma.lead.update.mockResolvedValue({
        ...mockLead,
        status: LeadStatus.REJECTED,
      });

      const res = await service.update(leadId, landlordId, {
        status: LeadStatus.REJECTED,
      });

      expect(prisma.viewingAppointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-1' },
        data: { status: ViewingAppointmentStatus.CANCELLED },
      });
      expect(res.status).toBe(LeadStatus.REJECTED);
    });
  });

  describe('findAll', () => {
    it('should query only by userId when scope is renter', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll('user-123', { scope: 'renter', skip: 0, limit: 10 } as any);

      expect(prisma.lead.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-123' },
        }),
      );
    });

    it('should query only by listing posterId when scope is landlord', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll('user-123', { scope: 'landlord', skip: 0, limit: 10 } as any);

      expect(prisma.lead.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { listing: { posterId: 'user-123' } },
        }),
      );
    });
  });
});

