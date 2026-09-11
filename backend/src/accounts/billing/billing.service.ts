import { Injectable, NotFoundException } from '@nestjs/common';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { TransactionQueryDto } from '../dto/account.dto';
@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}
  async wallet(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Wallet not found');
    return wallet;
  }
  async transactions(userId: string, query: TransactionQueryDto) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    const where = { walletId: wallet.id };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.transaction.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }
  subscriptions(userId: string) {
    return this.prisma.subscription.findMany({
      where: { userId },
      include: { membershipPackage: { include: { benefits: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }
  listingPackagePurchases(userId: string) {
    return this.prisma.listingPackagePurchase.findMany({
      where: { listing: { posterId: userId } },
      include: {
        listingPackage: true,
        listing: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
