import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
  namespace: '/realtime',
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '') ||
        client.handshake.query?.token;

      if (token) {
        const secret =
          this.configService.get<string>('JWT_ACCESS_SECRET') ||
          this.configService.get<string>('app.jwt.accessSecret') ||
          'tro_mate_access_jwt_secret_dev_2026_super_secure_key';
        const payload = this.jwtService.verify(token as string, { secret });
        const userId = payload.sub || payload.id;
        if (userId) {
          client.data.userId = userId;
          await client.join(`user_${userId}`);
          if (payload.role === 'ADMIN') {
            await client.join('admin_room');
            this.logger.log(`⚡ Realtime Admin ${userId} (${client.id}) joined admin_room`);
          }
          this.logger.log(`⚡ Realtime Client connected & joined user_${userId}: ${client.id}`);
          return;
        }
      }
      this.logger.log(`⚡ Realtime Client connected: ${client.id}`);
    } catch (err: any) {
      this.logger.debug(`Realtime Client connection without valid token: ${err.message}`);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`⚡ Realtime Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join_user')
  async handleJoinUser(client: Socket, userId: string) {
    if (userId) {
      await client.join(`user_${userId}`);
      this.logger.log(`⚡ Realtime Client ${client.id} joined user_${userId}`);
    }
  }

  @SubscribeMessage('join_admin')
  async handleJoinAdmin(client: Socket) {
    await client.join('admin_room');
    this.logger.log(`⚡ Realtime Client ${client.id} manually joined admin_room`);
  }

  /**
   * Thông báo khi có khiếu nại / tố cáo mới tới Ban Quản Trị
   */
  notifyNewReport(report: any) {
    if (!this.server) return;
    this.logger.log(`📢 [REALTIME] Emitting new report event for report #${report.id}`);
    this.server.to('admin_room').emit('admin:report_created', report);
  }

  /**
   * Thông báo lượt xem tin đăng nhảy số realtime tới chủ trọ
   */
  notifyListingView(posterId: string, data: { listingId: string; viewCount: number }) {
    if (!this.server) return;
    this.server.to(`user_${posterId}`).emit('listing:viewed', data);
  }

  /**
   * Thông báo khách hàng quan tâm / liên hệ mới
   */
  notifyLeadCreated(posterId: string, lead: any) {
    if (!this.server) return;
    this.server.to(`user_${posterId}`).emit('lead:created', lead);
  }

  /**
   * Thông báo khách đặt lịch hẹn xem phòng thực tế
   */
  notifyAppointmentCreated(posterId: string, data: any) {
    if (!this.server) return;
    this.server.to(`user_${posterId}`).emit('appointment:created', data);
  }

  /**
   * Thông báo khách thay đổi thông tin lịch hẹn xem phòng
   */
  notifyAppointmentUpdated(posterId: string, data: any) {
    if (!this.server) return;
    this.server.to(`user_${posterId}`).emit('appointment:updated', data);
  }

  /**
   * Thông báo cập nhật trạng thái khách hàng
   */
  notifyLeadUpdated(posterId: string, lead: any) {
    if (!this.server) return;
    this.server.to(`user_${posterId}`).emit('lead:updated', lead);
  }

  /**
   * Thông báo biến động số dư ví
   */
  notifyWalletUpdated(userId: string, data: { balance: number }) {
    if (!this.server) return;
    this.server.to(`user_${userId}`).emit('wallet:updated', data);
  }

  /**
   * Phát sự kiện chung tới 1 người dùng cụ thể
   */
  notifyUser(userId: string, event: string, payload: any) {
    if (!this.server) return;
    this.server.to(`user_${userId}`).emit(event, payload);
  }

  /**
   * Phát sự kiện bảng giá gói VIP được Admin cập nhật cho toàn bộ hệ thống
   */
  notifyListingPackagesUpdated(packages: any) {
    if (!this.server) return;
    this.logger.log('📢 [REALTIME] Emitting listing packages price update to all clients');
    this.server.emit('catalog:listing_packages_updated', packages);
  }

  /**
   * Phát sự kiện Bảng xếp hạng Đẩy tin được cập nhật realtime (khi có tin được boost)
   */
  notifyLeaderboardUpdated(data?: any) {
    if (!this.server) return;
    this.logger.log('📢 [REALTIME] Emitting boost leaderboard updated to all clients');
    this.server.emit('listings:boost_leaderboard_updated', data);
  }
}

