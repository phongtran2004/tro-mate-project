import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

export function rethrowPrismaError(error: unknown, resource: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002')
      throw new ConflictException(`${resource} này đã tồn tại trong hệ thống`);
    if (error.code === 'P2003')
      throw new BadRequestException(
        `${resource} chứa dữ liệu không hợp lệ hoặc đang bị ràng buộc`,
      );
    if (error.code === 'P2025')
      throw new NotFoundException(`Không tìm thấy dữ liệu ${resource}`);
  }
  throw error;
}
