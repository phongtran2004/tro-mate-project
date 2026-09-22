import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ListingsService } from './listings.service';

@Injectable()
export class AutoRepostCronService {
  private readonly logger = new Logger(AutoRepostCronService.name);

  constructor(private readonly listingsService: ListingsService) {}

  /**
   * Chạy mỗi 5 phút: kiểm tra và tự động đăng lại các tin đã đến lượt
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleAutoRepost() {
    try {
      const count = await this.listingsService.processAutoReposts();
      if (count > 0) {
        this.logger.log(`♻️ Auto-repost cron: ${count} listing(s) reposted`);
      }
    } catch (err: any) {
      this.logger.error(`Auto-repost cron failed: ${err.message}`, err.stack);
    }
  }
}
