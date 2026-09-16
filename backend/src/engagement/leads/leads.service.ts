import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole, ViewingAppointmentStatus } from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateAppointmentDto,
  CreateLeadDto,
  EngagementQueryDto,
  UpdateAppointmentDto,
  UpdateLeadDto,
} from '../dto/engagement.dto';

@Injectable()
export class LeadsService {
  constructor(private readonly prisma: PrismaService) {}
  async findAll(userId: string, query: EngagementQueryDto) {
    const hasListings = await this.prisma.listing.count({
      where: { posterId: userId },
    });

    // If user is a landlord with listings, show incoming renter inquiries for their properties.
    // Otherwise show outgoing inquiries submitted by this user as a renter.
    const where: Prisma.LeadWhereInput =
      hasListings > 0 ? { listing: { posterId: userId } } : { userId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { lastInteractionAt: 'desc' },
        include: {
          listing: { include: { images: true } },
          appointments: { orderBy: { scheduledAt: 'desc' } },
          user: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              phoneNumber: { select: { number: true } },
            },
          },
        },
      }),
      this.prisma.lead.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }
  create(userId: string, dto: CreateLeadDto) {
    return this.prisma.lead.upsert({
      where: { userId_listingId: { userId, listingId: dto.listingId } },
      create: { ...dto, userId },
      update: {
        label: dto.label,
        note: dto.note,
        lastInteractionAt: new Date(),
      },
      include: { appointments: true },
    });
  }
  async update(id: string, userId: string, dto: UpdateLeadDto) {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new NotFoundException('Lead not found');
    if (lead.userId !== userId)
      throw new ForbiddenException('You do not own this lead');
    return this.prisma.lead.update({ where: { id }, data: dto });
  }
  async createAppointment(userId: string, dto: CreateAppointmentDto) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: dto.leadId },
    });
    if (!lead) throw new NotFoundException('Lead not found');
    if (lead.userId !== userId)
      throw new ForbiddenException('You do not own this lead');
    const scheduledAt = new Date(dto.scheduledAt);
    if (scheduledAt <= new Date())
      throw new BadRequestException(
        'Appointment must be scheduled in the future',
      );
    return this.prisma.viewingAppointment.create({
      data: { ...dto, scheduledAt },
    });
  }
  async appointments(
    userId: string,
    role: UserRole,
    query: EngagementQueryDto,
  ) {
    const where: Prisma.ViewingAppointmentWhereInput =
      role === UserRole.ADMIN
        ? {}
        : {
            OR: [
              { lead: { userId } },
              { lead: { listing: { posterId: userId } } },
            ],
          };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.viewingAppointment.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { scheduledAt: 'asc' },
        include: {
          lead: {
            include: {
              user: { select: { id: true, fullName: true } },
              listing: { select: { id: true, title: true, posterId: true } },
            },
          },
        },
      }),
      this.prisma.viewingAppointment.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }
  async updateAppointment(
    id: string,
    userId: string,
    role: UserRole,
    dto: UpdateAppointmentDto,
  ) {
    const item = await this.prisma.viewingAppointment.findUnique({
      where: { id },
      include: { lead: { include: { listing: true } } },
    });
    if (!item) throw new NotFoundException('Appointment not found');
    const isRenter = item.lead.userId === userId;
    const isPoster = item.lead.listing.posterId === userId;
    if (!isRenter && !isPoster && role !== UserRole.ADMIN)
      throw new ForbiddenException('You cannot update this appointment');
    if (
      isRenter &&
      dto.status &&
      dto.status !== ViewingAppointmentStatus.CANCELLED
    )
      throw new ForbiddenException('Renter can only cancel an appointment');
    return this.prisma.viewingAppointment.update({
      where: { id },
      data: {
        ...dto,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      },
    });
  }
}
