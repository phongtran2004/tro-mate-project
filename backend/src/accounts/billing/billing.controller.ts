import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { TransactionQueryDto } from '../dto/account.dto';
import { BillingService } from './billing.service';
@ApiTags('Billing')
@ApiBearerAuth('JWT-auth')
@Controller()
export class BillingController {
  constructor(private readonly service: BillingService) {}
  @Get('wallet/me') @ApiOperation({ summary: 'Get my wallet' }) wallet(
    @CurrentUser('id') id: string,
  ) {
    return this.service.wallet(id);
  }
  @Get('transactions/me')
  @ApiOperation({ summary: 'List my wallet transactions' })
  transactions(@CurrentUser('id') id: string, @Query() q: TransactionQueryDto) {
    return this.service.transactions(id, q);
  }
  @Get('subscriptions/me')
  @ApiOperation({ summary: 'List my membership subscriptions' })
  subscriptions(@CurrentUser('id') id: string) {
    return this.service.subscriptions(id);
  }
  @Get('listing-package-purchases/me')
  @ApiOperation({ summary: 'List my listing package purchases' })
  purchases(@CurrentUser('id') id: string) {
    return this.service.listingPackagePurchases(id);
  }
}
