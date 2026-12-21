import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LeadStatus,
  ListingStatus,
  Prisma,
  UserRole,
  ViewingAppointmentStatus,
} from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BookViewingDto,
  CreateAppointmentDto,
  CreateLeadDto,
  EngagementQueryDto,
  LeadQueryDto,
  UpdateAppointmentDto,
  UpdateLeadDto,
} from '../dto/engagement.dto';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { OccupyResult, RoomOccupancyService } from '../../properties/occupancy/room-occupancy.service';

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly occupancy: RoomOccupancyService,
    private readonly realtimeGateway?: RealtimeGateway,
  ) {}
  async findAll(userId: string, query: LeadQueryDto) {
    let where: Prisma.LeadWhereInput;
    if (query.scope === 'renter') {
      where = { userId };
    } else {
      // Scope 'landlord' (mặc định): chỉ lấy khách hàng liên hệ vào các tin đăng do user này sở hữu
      where = { listing: { posterId: userId } };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { lastInteractionAt: 'desc' },
        include: {
          listing: {
            include: {
              images: true,
              poster: {
                select: {
                  id: true,
                  fullName: true,
                  phoneNumber: { select: { number: true } },
                },
              },
            },
          },
          appointments: { orderBy: { createdAt: 'desc' } },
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
    return paginate(items, total, query.page ?? 1, query.limit ?? 20);
  }
  async create(userId: string, dto: CreateLeadDto) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: dto.listingId },
      select: { posterId: true },
    });
    if (!listing) throw new NotFoundException('Tin đăng không tồn tại');
    if (listing.posterId === userId) {
      throw new BadRequestException(
        'Bạn không thể tự gửi yêu cầu liên hệ trên bài đăng của chính mình',
      );
    }

    const existing = await this.prisma.lead.findUnique({
      where: { userId_listingId: { userId, listingId: dto.listingId } },
      select: { status: true, note: true },
    });
    // Trạng thái khách là sổ theo dõi của chủ trọ: người thuê không đặt được trạng thái khi liên hệ
    // (dto.status bị bỏ qua, xem CreateLeadDto). Khách từng bị từ chối mà liên hệ lại thì mở lại là "mới".
    const nextStatus = existing?.status === LeadStatus.REJECTED ? LeadStatus.NEW : undefined;

    let updatedNote = dto.note;
    if (existing?.note && dto.note) {
      if (!existing.note.includes(dto.note)) {
        updatedNote = `${existing.note} | ${dto.note}`;
      } else {
        updatedNote = existing.note;
      }
    } else if (existing?.note && !dto.note) {
      updatedNote = existing.note;
    }

    const result = await this.prisma.lead.upsert({
      where: { userId_listingId: { userId, listingId: dto.listingId } },
      create: { listingId: dto.listingId, label: dto.label, note: dto.note, userId },
      update: {
        label: dto.label,
        note: updatedNote,
        status: nextStatus,
        lastInteractionAt: new Date(),
      },
      include: {
        appointments: true,
        user: { select: { id: true, fullName: true, phoneNumber: { select: { number: true } } } },
        listing: { select: { id: true, title: true, rentalPrice: true, posterId: true, images: true } },
      },
    });

    this.realtimeGateway?.notifyLeadCreated(listing.posterId, result);
    return result;
  }
  async update(id: string, userId: string, dto: UpdateLeadDto) {
    const lead = await this.prisma.lead.findUnique({
      where: { id },
      include: {
        listing: { select: { posterId: true, roomId: true } },
        appointments: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!lead) throw new NotFoundException('Không tìm thấy thông tin liên hệ');
    // Trạng thái, nhãn và ghi chú là sổ theo dõi khách của chủ trọ. Người thuê không được sửa: nếu được,
    // họ có thể tự chuyển sang "đã hẹn" và lịch chờ duyệt sẽ thành đã xác nhận mà chủ trọ không hề đồng ý.
    if (lead.listing.posterId !== userId) {
      throw new ForbiddenException('Bạn không có quyền thao tác trên thông tin liên hệ này');
    }

    const { status, ...details } = dto;
    let occupancy: OccupyResult | undefined;
    if (status === LeadStatus.RENTED) {
      // Chốt thuê: khách, phòng, tin đăng và lịch hẹn của khách khác được cập nhật trong một giao tác
      if (lead.status !== LeadStatus.RENTED) {
        occupancy = await this.occupancy.occupy(lead.listing.roomId, userId, { leadId: id });
      }
    } else if (status && lead.appointments.length > 0) {
      // Đồng bộ hai chiều với lịch xem phòng gần nhất
      const latestAppt = lead.appointments[0];
      if (
        dto.status === LeadStatus.APPOINTMENT &&
        latestAppt.status === ViewingAppointmentStatus.PENDING &&
        // Lịch chờ duyệt đã quá giờ thì không xác nhận nữa; chủ trọ vẫn đổi được trạng thái khách.
        new Date(latestAppt.scheduledAt) > new Date()
      ) {
        await this.assertSlotFree(lead.listingId, latestAppt.scheduledAt, lead.id);
        await this.prisma.viewingAppointment.update({
          where: { id: latestAppt.id },
          data: { status: ViewingAppointmentStatus.CONFIRMED },
        });
      } else if (
        (dto.status === LeadStatus.NEW || dto.status === LeadStatus.CONTACTED) &&
        latestAppt.status === ViewingAppointmentStatus.CONFIRMED
      ) {
        await this.prisma.viewingAppointment.update({
          where: { id: latestAppt.id },
          data: { status: ViewingAppointmentStatus.PENDING },
        });
      } else if (
        dto.status === LeadStatus.REJECTED &&
        (latestAppt.status === ViewingAppointmentStatus.PENDING ||
          latestAppt.status === ViewingAppointmentStatus.CONFIRMED)
      ) {
        await this.prisma.viewingAppointment.update({
          where: { id: latestAppt.id },
          data: { status: ViewingAppointmentStatus.CANCELLED },
        });
      }
    }

    const updated = await this.prisma.lead.update({
      where: { id },
      // Trạng thái "đã chốt thuê" đã được ghi trong giao tác ở trên
      data: status === LeadStatus.RENTED ? details : dto,
      include: {
        appointments: { orderBy: { createdAt: 'desc' } },
        listing: { include: { images: true } },
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            phoneNumber: { select: { number: true } },
          },
        },
      },
    });

    this.realtimeGateway?.notifyLeadUpdated(lead.listing.posterId, updated);
    return occupancy ? { ...updated, occupancy } : updated;
  }
  async createAppointment(userId: string, dto: CreateAppointmentDto) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: dto.leadId },
      include: {
        listing: { select: { posterId: true } },
        appointments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!lead) throw new NotFoundException('Không tìm thấy thông tin liên hệ');

    const isRenter = lead.userId === userId;
    const isPoster = lead.listing?.posterId === userId;
    if (!isRenter && !isPoster)
      throw new ForbiddenException(
        'Bạn không có quyền quản lý lịch hẹn cho khách hàng này',
      );

    // Ngăn trường hợp chủ nhà tự đặt lịch trên bài của mình với vai trò người thuê (self-lead)
    if (isRenter && isPoster)
      throw new BadRequestException(
        'Chủ nhà không thể tự đặt lịch xem phòng trên bài đăng của chính mình',
      );

    const scheduledAt = new Date(dto.scheduledAt);
    if (isNaN(scheduledAt.getTime()) || scheduledAt <= new Date())
      throw new BadRequestException(
        'Thời gian hẹn xem phòng phải ở thời điểm tương lai',
      );

    // 1. Chống đụng lịch: Kiểm tra xem có lịch CONFIRMED của khách khác trong khoảng ±30 phút không
    await this.assertSlotFree(lead.listingId, scheduledAt, lead.id);

    // 2. Chống spam & Tự động đổi giờ cho cùng 1 khách (Same User)
    const now = new Date();
    // Cuộc hẹn được coi là đang có hiệu lực chủ động khi lịch hẹn ở thời điểm tương lai (scheduledAt > now)
    const existingConfirmed = lead.appointments.find(
      (a) => a.status === ViewingAppointmentStatus.CONFIRMED && new Date(a.scheduledAt) > now,
    );

    const isLeadConfirmedFuture =
      !isPoster &&
      (existingConfirmed !== undefined ||
        (lead.status === LeadStatus.APPOINTMENT &&
          lead.appointments.some(
            (a) => a.status === ViewingAppointmentStatus.CONFIRMED && new Date(a.scheduledAt) > now,
          )));

    if (isPoster && existingConfirmed) {
      // Chủ nhà đổi lại giờ hẹn cho lịch đã chốt
      return this.prisma.viewingAppointment.update({
        where: { id: existingConfirmed.id },
        data: {
          scheduledAt,
          reminderSentAt: null,
          note: dto.note !== undefined ? dto.note : existingConfirmed.note,
          status: ViewingAppointmentStatus.CONFIRMED,
          updatedAt: new Date(),
        },
      });
    }

    if (!isPoster && lead.status === LeadStatus.RENTED) {
      throw new BadRequestException(
        'Bạn đã chốt thuê phòng này. Vui lòng liên hệ chủ nhà trực tiếp nếu cần hỗ trợ thêm.',
      );
    }

    if (!isPoster && isLeadConfirmedFuture) {
      throw new BadRequestException(
        'Lịch hẹn của bạn đã được chủ nhà xác nhận. Vui lòng liên hệ chủ nhà hoặc hủy lịch cũ nếu muốn đặt lại.',
      );
    }

    const existingPending = lead.appointments.find(
      (a) => a.status === ViewingAppointmentStatus.PENDING,
    );

    if (existingPending) {
      // Tự động Cập nhật lịch PENDING hiện tại thay vì tạo bản ghi trùng lặp
      const updated = await this.prisma.viewingAppointment.update({
        where: { id: existingPending.id },
        data: {
          scheduledAt,
          reminderSentAt: null,
          note: dto.note !== undefined ? dto.note : existingPending.note,
          status: isPoster
            ? ViewingAppointmentStatus.CONFIRMED
            : existingPending.status,
          updatedAt: new Date(),
        },
      });

      if (isPoster) {
        await this.prisma.lead.update({
          where: { id: lead.id },
          data: {
            status: LeadStatus.APPOINTMENT,
            lastInteractionAt: new Date(),
          },
        });
      } else {
        const nextStatus =
          lead.status === LeadStatus.REJECTED
            ? LeadStatus.NEW
            : lead.status;
        await this.prisma.lead.update({
          where: { id: lead.id },
          data: {
            status: nextStatus,
            lastInteractionAt: new Date(),
          },
        });

        this.prisma.lead
          .findUnique({
            where: { id: lead.id },
            include: {
              user: { select: { id: true, fullName: true, phoneNumber: { select: { number: true } } } },
              listing: { select: { id: true, title: true, posterId: true } },
            },
          })
          .then((leadDetail) => {
            if (leadDetail) {
              this.realtimeGateway?.notifyAppointmentUpdated(lead.listing.posterId, {
                appointment: updated,
                lead: leadDetail,
                scheduledAt: updated.scheduledAt,
                isUpdate: true,
              });
            }
          })
          .catch(() => {});
      }

      return updated;
    }

    // 3. Nếu chưa có lịch thì tạo mới
    const createData: any = { ...dto, scheduledAt };
    if (isPoster) {
      createData.status = ViewingAppointmentStatus.CONFIRMED;
    } else {
      createData.status = ViewingAppointmentStatus.PENDING;
    }

    const newAppointment = await this.prisma.viewingAppointment.create({
      data: createData,
    });

    // Cập nhật trạng thái lead:
    // - Chủ trọ chủ động đặt lịch: chuyển sang APPOINTMENT (Đã hẹn xem)
    // - Khách gửi yêu cầu đặt lịch:
    //   + Nếu lead cũ đang ở REJECTED hoặc RENTED: tái kích hoạt về NEW (Mới liên hệ)
    //   + Không tự tiện chuyển sang APPOINTMENT vì chủ nhà chưa xác nhận
    if (isPoster) {
      await this.prisma.lead.update({
        where: { id: lead.id },
        data: {
          status: LeadStatus.APPOINTMENT,
          lastInteractionAt: new Date(),
        },
      });
    } else {
      const newStatus =
        lead.status === LeadStatus.REJECTED || !lead.status
          ? LeadStatus.NEW
          : lead.status;
      await this.prisma.lead.update({
        where: { id: lead.id },
        data: {
          status: newStatus,
          lastInteractionAt: new Date(),
        },
      });

      // Bắn WebSocket thông báo khách hàng hẹn lịch xem phòng thực sự
      this.prisma.lead
        .findUnique({
          where: { id: lead.id },
          include: {
            user: { select: { id: true, fullName: true, phoneNumber: { select: { number: true } } } },
            listing: { select: { id: true, title: true, posterId: true } },
          },
        })
        .then((leadDetail) => {
          if (leadDetail) {
            this.realtimeGateway?.notifyAppointmentCreated(lead.listing.posterId, {
              appointment: newAppointment,
              lead: leadDetail,
              scheduledAt: newAppointment.scheduledAt,
            });
          }
        })
        .catch(() => {});
    }

    return newAppointment;
  }

  /**
   * Đặt lịch xem phòng trong một bước (dùng cho trợ lý AI và các nút đặt lịch nhanh): tạo hoặc dùng lại
   * thông tin liên hệ của người thuê với tin này rồi đặt lịch. Mọi quy tắc về giờ hẹn, trùng lịch và
   * quyền vẫn do createAppointment kiểm tra, nên không có đường tắt nào bỏ qua chúng.
   */
  async bookViewing(userId: string, dto: BookViewingDto) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: dto.listingId },
      select: { status: true, expiredAt: true },
    });
    if (!listing) throw new NotFoundException('Tin đăng không tồn tại');
    const isLive =
      listing.status === ListingStatus.PUBLISHED && (!listing.expiredAt || listing.expiredAt > new Date());
    if (!isLive)
      throw new BadRequestException('Tin đăng này không còn hiển thị nên không thể đặt lịch xem phòng');

    const scheduledAt = new Date(dto.scheduledAt);
    if (isNaN(scheduledAt.getTime()) || scheduledAt <= new Date())
      throw new BadRequestException('Thời gian hẹn xem phòng phải ở thời điểm tương lai');

    // Kiểm tra giờ hẹn trước khi tạo thông tin liên hệ, để yêu cầu sai giờ không để lại bản ghi thừa
    const lead = await this.create(userId, { listingId: dto.listingId });
    const appointment = await this.createAppointment(userId, {
      leadId: lead.id,
      scheduledAt: dto.scheduledAt,
      note: dto.note,
    });
    return { ...appointment, listingId: dto.listingId };
  }

  async getBusySlots(listingId: string, dateStr: string) {
    const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

    if (isNaN(startOfDay.getTime())) {
      throw new BadRequestException('Định dạng ngày không hợp lệ (YYYY-MM-DD)');
    }

    const confirmedAppointments = await this.prisma.viewingAppointment.findMany({
      where: {
        lead: { listingId },
        status: ViewingAppointmentStatus.CONFIRMED,
        scheduledAt: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        id: true,
        scheduledAt: true,
      },
      orderBy: { scheduledAt: 'asc' },
    });

    return {
      busyTimes: confirmedAppointments.map((item) =>
        item.scheduledAt.toISOString(),
      ),
    };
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
      include: {
        lead: {
          include: {
            user: { select: { id: true, fullName: true, phoneNumber: { select: { number: true } } } },
            listing: { select: { id: true, title: true, posterId: true } },
          },
        },
      },
    });
    if (!item) throw new NotFoundException('Không tìm thấy lịch hẹn');
    const isPoster = item.lead.listing.posterId === userId;
    const isRenter = item.lead.userId === userId && !isPoster;
    const isAdmin = role === UserRole.ADMIN;
    if (!isRenter && !isPoster && !isAdmin)
      throw new ForbiddenException('Bạn không có quyền cập nhật lịch hẹn này');
    if (
      isRenter &&
      dto.status &&
      dto.status !== ViewingAppointmentStatus.CANCELLED
    )
      throw new ForbiddenException('Người thuê chỉ có thể gửi yêu cầu hủy lịch hẹn');

    // Lịch đã hủy, bị từ chối hoặc đã hoàn thành là trạng thái cuối: muốn hẹn lại thì đặt lịch mới.
    const isOpen =
      item.status === ViewingAppointmentStatus.PENDING ||
      item.status === ViewingAppointmentStatus.CONFIRMED;
    if (!isOpen && !isAdmin && (dto.status || dto.scheduledAt))
      throw new BadRequestException(
        'Lịch hẹn này đã kết thúc. Vui lòng đặt lịch mới nếu muốn hẹn lại.',
      );

    const newTime = dto.scheduledAt ? new Date(dto.scheduledAt) : undefined;
    const timeChanged =
      newTime !== undefined &&
      newTime.getTime() !== new Date(item.scheduledAt).getTime();
    if (timeChanged) this.assertFuture(newTime);

    let nextStatus: ViewingAppointmentStatus | undefined = dto.status;
    // Người thuê đổi giờ một lịch đã được xác nhận: giờ mới chưa được chủ trọ đồng ý, nên lịch quay về chờ duyệt.
    if (
      isRenter &&
      timeChanged &&
      !dto.status &&
      item.status === ViewingAppointmentStatus.CONFIRMED
    )
      nextStatus = ViewingAppointmentStatus.PENDING;

    const effectiveTime = timeChanged ? newTime : new Date(item.scheduledAt);
    const effectiveStatus = nextStatus ?? item.status;
    const becomesConfirmed =
      effectiveStatus === ViewingAppointmentStatus.CONFIRMED &&
      (timeChanged || item.status !== ViewingAppointmentStatus.CONFIRMED);
    if (becomesConfirmed) {
      this.assertFuture(effectiveTime);
      await this.assertSlotFree(item.lead.listingId, effectiveTime, item.leadId);
    }

    const updated = await this.prisma.viewingAppointment.update({
      where: { id },
      data: {
        note: dto.note,
        status: nextStatus,
        scheduledAt: timeChanged ? newTime : undefined,
        // Giờ hẹn đổi thì lời nhắc cũ không còn đúng: nhắc lại theo giờ mới
        reminderSentAt: timeChanged ? null : undefined,
      },
    });

    if (nextStatus && nextStatus !== item.status) {
      let leadStatus: LeadStatus | undefined = undefined;
      // Xem phòng xong chưa phải là chốt thuê: lịch COMPLETED giữ nguyên trạng thái khách, chủ trọ tự
      // chốt ở sổ khách hàng (lúc đó phòng mới chuyển sang đang cho thuê).
      if (nextStatus === ViewingAppointmentStatus.CONFIRMED) {
        leadStatus = LeadStatus.APPOINTMENT;
      } else if (
        nextStatus === ViewingAppointmentStatus.CANCELLED ||
        nextStatus === ViewingAppointmentStatus.REJECTED
      ) {
        leadStatus = LeadStatus.REJECTED;
      } else if (nextStatus === ViewingAppointmentStatus.PENDING) {
        leadStatus = LeadStatus.CONTACTED;
      }

      if (leadStatus) {
        await this.prisma.lead.update({
          where: { id: item.leadId },
          data: { status: leadStatus },
        });
      }
    }

    if (isRenter && item.lead?.listing?.posterId) {
      this.realtimeGateway?.notifyAppointmentUpdated(item.lead.listing.posterId, {
        appointment: updated,
        lead: item.lead,
        scheduledAt: updated.scheduledAt,
        isUpdate: true,
      });
    }

    return updated;
  }

  private assertFuture(time: Date | undefined): asserts time is Date {
    if (!time || isNaN(new Date(time).getTime()) || new Date(time) <= new Date())
      throw new BadRequestException(
        'Thời gian hẹn xem phòng phải ở thời điểm tương lai',
      );
  }

  /** Một tin không nhận hai lịch đã xác nhận của hai khách khác nhau cách nhau dưới 30 phút. */
  private async assertSlotFree(listingId: string, time: Date, leadId: string) {
    const bufferMs = 30 * 60 * 1000;
    const conflicting = await this.prisma.viewingAppointment.findFirst({
      where: {
        lead: { listingId },
        status: ViewingAppointmentStatus.CONFIRMED,
        scheduledAt: {
          gte: new Date(time.getTime() - bufferMs),
          lte: new Date(time.getTime() + bufferMs),
        },
        leadId: { not: leadId },
      },
    });
    if (conflicting)
      throw new BadRequestException(
        'Khung giờ này chủ nhà đã có lịch hẹn được xác nhận với khách khác. Vui lòng chọn khung giờ cách ít nhất 30 phút.',
      );
  }
}
