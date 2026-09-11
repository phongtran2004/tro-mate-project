import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
export class ListingIdDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Listing UUID returned by GET /listings',
  })
  @IsUUID()
  listingId!: string;
}
export class CreateFavoriteDto extends ListingIdDto {}
