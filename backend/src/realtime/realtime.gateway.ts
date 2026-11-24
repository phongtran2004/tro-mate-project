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
      // Token chỉ được nhận qua handshake auth hoặc header, không nhận qua query string
      // (query string nằm trong URL nên dễ bị ghi lại ở log máy chủ và proxy).
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      const secret =
        this.configService.get<string>('app.jwt.accessSecret') ||
        this.configService.get<string>('JWT_ACCESS_SECRET');

      if (token && secret) {
        const payload = this.jwtService.verify(token as string, { secret });
        const userId = payload.sub || payload.id;
        if (userId) {
          client.data.userId = userId;
          client.data.role = payload.role;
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

  /**
   * Phòng của socket được quyết định bởi access token đã kiểm chữ ký lúc kết nối (handleConnection),
   * không phải bởi dữ liệu client gửi lên. Hai sự kiện dưới đây chỉ cho phép vào lại đúng phòng mà
   * token đó được phép: phòng của chính người dùng và, với quản trị viên, phòng quản trị.
   */
  @SubscribeMessage('join_user')
  async handleJoinUser(client: Socket, userId: string) {
    if (!userId || client.data?.userId !== userId) {
      this.logger.warn(
        `Realtime Client ${client.id} was refused joining user_${userId}`,
      );
      return { joined: false };
    }
    await client.join(`user_${userId}`);
    return { joined: true };
  }

  @SubscribeMessage('join_admin')
  async handleJoinAdmin(client: Socket) {
    if (client.data?.role !== 'ADMIN') {
      this.logger.warn(`Realtime Client ${client.id} was refused joining admin_room`);
      return { joined: false };
    }
    await client.join('admin_room');
    return { joined: true };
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
   * Thông báo hồ sơ xin cấp tích xanh mới gửi tới BQT / Admin
   */
  notifyVerificationRequested(data: any) {
    if (!this.server) return;
    this.logger.log(`📢 [REALTIME] Emitting admin:verification_requested for listing #${data?.listingId || data?.id}`);
    this.server.to('admin_room').emit('admin:verification_requested', data);
  }

  /**
   * Thông báo kết quả duyệt bài đăng hoặc hồ sơ tích xanh tới chủ trọ & admin
   */
  notifyListingUpdated(posterId: string, data: any) {
    if (!this.server) return;
    this.logger.log(`📢 [REALTIME] Emitting listing updated for listing #${data?.id || data?.listingId} to poster ${posterId}`);
    if (posterId) {
      this.server.to(`user_${posterId}`).emit('listing:updated', data);
    }
    this.server.to('admin_room').emit('admin:listing_updated', data);
    this.server.emit('listing:status_changed', data);
  }

  /**
   * Phát sự kiện Bảng xếp hạng Đẩy tin (Đã tắt phát socket toàn sàn để tránh bảng tin người dùng bị nhảy liên tục)
   */
  notifyLeaderboardUpdated(_data?: any) {
    // Tắt broadcast realtime toàn sàn theo yêu cầu kỹ thuật để giữ bảng tin ổn định
  }
}


