import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ListingsService } from './listings.service';

@Injectable()
export class AutoRepostCronService {
  private readonly logger = new Logger(AutoRepostCronService.name);

  constructor(private readonly listingsService: ListingsService) {}

  /**
   * Chạy mỗi phút: hạ hạng tin có gói VIP hết hạn, tự động đăng lại tin đến hạn, chuyển tin hết hạn
   * sang EXPIRED. Tên lớp giữ nguyên để không đổi cấu hình module.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async handleAutoRepost() {
    try {
      const result = await this.listingsService.runListingLifecycle();
      if (result.reposted > 0 || result.expired > 0 || result.vipDowngraded > 0) {
        this.logger.log(
          `♻️ Listing lifecycle: reposted=${result.reposted} expired=${result.expired} vipDowngraded=${result.vipDowngraded}`,
        );
      }
    } catch (err: any) {
      this.logger.error(`Listing lifecycle cron failed: ${err.message}`, err.stack);
    }
  }
}
