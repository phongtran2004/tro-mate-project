import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Public } from '../../auth/decorators/public.decorator';
import { CreateDepositDto, CreateWithdrawalDto, LookupBankAccountDto, PurchaseMembershipDto, UpgradeMembershipDto, TransactionQueryDto } from '../dto/account.dto';
import { BillingService } from './billing.service';
import { EntitlementService } from './entitlement.service';

@ApiTags('Billing')
@ApiBearerAuth('JWT-auth')
@Controller()
export class BillingController {
  constructor(
    private readonly service: BillingService,
    private readonly entitlementService: EntitlementService,
  ) {}

  @Get('wallet/me')
  @ApiOperation({ summary: 'Get my wallet' })
  wallet(@CurrentUser('id') id: string) {
    return this.service.wallet(id);
  }

  @Post('wallet/deposit')
  @ApiOperation({
    summary: 'Create a deposit order with PayOS/VietQR payment link',
  })
  deposit(@CurrentUser('id') id: string, @Body() dto: CreateDepositDto) {
    return this.service.createDeposit(id, dto);
  }

  @Post('wallet/withdraw')
  @ApiOperation({
    summary: 'Withdraw funds from wallet to a bank account (Napas 24/7)',
  })
  withdraw(@CurrentUser('id') id: string, @Body() dto: CreateWithdrawalDto) {
    return this.service.createWithdrawal(id, dto);
  }

  @Post('bank-account/lookup')
  @ApiOperation({
    summary: 'Lookup bank account holder name automatically via Napas / VietQR',
  })
  lookupAccount(@CurrentUser('id') id: string, @Body() dto: LookupBankAccountDto) {
    return this.service.lookupBankAccount(id, dto);
  }

  @Get('transactions/me/spending')
  @ApiOperation({ summary: 'What I paid Trọ Mate for (listing packages, boosts, membership): this month and all time' })
  spending(@CurrentUser('id') id: string) {
    return this.service.spending(id);
  }

  @Get('transactions/me')
  @ApiOperation({ summary: 'List my wallet transactions' })
  transactions(
    @CurrentUser('id') id: string,
    @Query() q: TransactionQueryDto,
  ) {
    return this.service.transactions(id, q);
  }

  @Public()
  @Post('billing/webhook')
  @ApiOperation({ summary: 'Receive payment webhook from PayOS Gateway' })
  webhook(@Body() body: any) {
    return this.service.handleWebhook(body);
  }

  @Get('billing/transactions/:orderCode/status')
  @ApiOperation({ summary: 'Get payment status of a transaction by orderCode' })
  status(@CurrentUser('id') id: string, @Param('orderCode') orderCode: string) {
    return this.service.getTransactionStatus(id, orderCode);
  }

  @Post('billing/transactions/:orderCode/mock-complete')
  @ApiOperation({
    summary: 'Simulate successful payment for local testing / mock mode',
  })
  mockComplete(
    @CurrentUser('id') id: string,
    @Param('orderCode') orderCode: string,
  ) {
    return this.service.simulatePaymentSuccess(id, orderCode);
  }

  @Post('subscriptions')
  @ApiOperation({ summary: 'Purchase a membership package using wallet balance' })
  purchaseMembership(
    @CurrentUser('id') id: string,
    @Body() dto: PurchaseMembershipDto,
  ) {
    return this.service.purchaseMembership(id, dto);
  }


  @Post('subscriptions/upgrade')
  @ApiOperation({ summary: 'Upgrade active membership to a higher-tier package with prorated credit' })
  upgradeMembership(
    @CurrentUser('id') id: string,
    @Body() dto: UpgradeMembershipDto,
  ) {
    return this.service.upgradeSubscription(id, dto);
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

  @Get('entitlements/vouchers')
  @ApiOperation({ summary: 'Get my active membership vouchers (usable for listing/VIP services)' })
  myVouchers(@CurrentUser('id') id: string, @Query('status') status?: string) {
    return this.entitlementService.getUserVouchers(id, status);
  }

  @Get('entitlements/me')
  @ApiOperation({ summary: 'Get my current active entitlement and membership discount' })
  myEntitlement(@CurrentUser('id') id: string) {
    return this.entitlementService.getActiveEntitlement(id);
  }
}
