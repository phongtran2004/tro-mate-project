import { IsArray, IsIn, IsNumber, IsOptional, IsString } from 'class-validator';

export class GenerateListingContentDto {
  @IsString()
  address: string;

  @IsOptional()
  @IsNumber()
  area?: number;

  @IsOptional()
  price?: string | number;

  @IsOptional()
  @IsString()
  roomType?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  amenities?: string[];

  @IsOptional()
  @IsIn(['professional', 'youthful', 'concise'])
  style?: 'professional' | 'youthful' | 'concise';
}

export interface GeneratedListingContentResponse {
  title: string;
  description: string;
  style: string;
  provider: string;
}
