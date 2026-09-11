import { Module } from '@nestjs/common';
import { BillingController } from './billing/billing.controller';
import { BillingService } from './billing/billing.service';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminUsersService } from './users/admin-users.service';
@Module({
  controllers: [AdminUsersController, BillingController],
  providers: [AdminUsersService, BillingService],
})
export class AccountsModule {}
