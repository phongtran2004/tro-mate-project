import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UserRole, ViewingAppointmentStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LeadsService } from './leads.service';

describe('LeadsService - Viewing Appointments', () => {
  let service: LeadsService;
  let prisma: any;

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
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(),
    };
    service = new LeadsService(prisma);
  });

  describe('createAppointment', () => {
    const userId = 'renter-uuid-1';
    const leadId = 'lead-uuid-1';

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
      });

      const pastDate = new Date(Date.now() - 3600000).toISOString();

      await expect(
        service.createAppointment(userId, {
          leadId,
          scheduledAt: pastDate,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create viewing appointment successfully when scheduled in the future', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: leadId,
        userId,
      });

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
        },
      });
    });
  });

  describe('updateAppointment', () => {
    const renterId = 'renter-uuid';
    const landlordId = 'landlord-uuid';
    const strangerId = 'stranger-uuid';
    const appointmentId = 'apt-uuid-1';

    const mockAppointment = {
      id: appointmentId,
      status: ViewingAppointmentStatus.PENDING,
      lead: {
        userId: renterId,
        listing: {
          posterId: landlordId,
        },
      },
    };

    it('should throw NotFoundException if appointment does not exist', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(null);

      await expect(
        service.updateAppointment(
          appointmentId,
          landlordId,
          UserRole.LANDLORD,
          { status: ViewingAppointmentStatus.CONFIRMED },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user is neither renter, landlord nor admin', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(mockAppointment);

      await expect(
        service.updateAppointment(appointmentId, strangerId, UserRole.RENTER, {
          status: ViewingAppointmentStatus.CANCELLED,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if renter tries to set status other than CANCELLED', async () => {
      prisma.viewingAppointment.findUnique.mockResolvedValue(mockAppointment);

      await expect(
        service.updateAppointment(appointmentId, renterId, UserRole.RENTER, {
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
        UserRole.RENTER,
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
        UserRole.LANDLORD,
        { status: ViewingAppointmentStatus.CONFIRMED },
      );

      expect(res.status).toBe(ViewingAppointmentStatus.CONFIRMED);
    });
  });
});
