import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInteractionDto } from '../dto/engagement.dto';
@Injectable()
export class InteractionsService {
  constructor(private readonly prisma: PrismaService) {}
  create(userId: string, dto: CreateInteractionDto) {
    return this.prisma.listingInteraction.create({ data: { ...dto, userId } });
  }
}
