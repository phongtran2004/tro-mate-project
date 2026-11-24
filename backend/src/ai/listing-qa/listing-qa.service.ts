import { Injectable, NotFoundException } from '@nestjs/common';
import { ListingStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { answerListingQuestion, ListingAnswer } from './listing-qa';

@Injectable()
export class ListingQaService {
  constructor(private readonly prisma: PrismaService) {}

  /** Chỉ trả lời về tin đang hiển thị công khai: tin nháp, chờ duyệt, bị ẩn không lộ nội dung qua đường này. */
  async ask(listingId: string, question: string): Promise<ListingAnswer> {
    const listing = await this.prisma.listing.findFirst({
      where: { id: listingId, status: ListingStatus.PUBLISHED },
      select: {
        title: true,
        description: true,
        rentalPrice: true,
        deposit: true,
        electricityPrice: true,
        waterPrice: true,
        internetPrice: true,
        availableFrom: true,
        isVerified: true,
        room: {
          select: {
            area: true,
            maxOccupants: true,
            roomType: true,
            rentalType: true,
            amenities: { select: { name: true } },
            property: { select: { address: true, ward: true, district: true, province: true } },
          },
        },
      },
    });
    if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');

    const property = listing.room.property;
    return answerListingQuestion(question, {
      title: listing.title,
      description: listing.description,
      rentalPrice: Number(listing.rentalPrice),
      deposit: Number(listing.deposit),
      electricityPrice: listing.electricityPrice == null ? null : Number(listing.electricityPrice),
      waterPrice: listing.waterPrice == null ? null : Number(listing.waterPrice),
      internetPrice: listing.internetPrice == null ? null : Number(listing.internetPrice),
      area: listing.room.area,
      maxOccupants: listing.room.maxOccupants,
      roomType: listing.room.roomType,
      rentalType: listing.room.rentalType,
      amenityNames: listing.room.amenities.map((amenity) => amenity.name),
      address: [property.address, property.ward, property.district, property.province].filter(Boolean).join(', '),
      availableFrom: listing.availableFrom,
      isVerified: listing.isVerified,
    });
  }
}
