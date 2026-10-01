import { Module } from '@nestjs/common';
import { BillingController } from './billing/billing.controller';
import { BillingService } from './billing/billing.service';
import { PayosService } from './billing/payos.service';
import { EntitlementService } from './billing/entitlement.service';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminUsersService } from './users/admin-users.service';

@Module({
  controllers: [AdminUsersController, BillingController],
  providers: [AdminUsersService, BillingService, PayosService, EntitlementService],
  exports: [EntitlementService],
})
export class AccountsModule {}
