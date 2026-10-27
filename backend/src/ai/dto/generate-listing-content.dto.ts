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
  @IsIn(['professional', 'youthful', 'all'])
  style?: 'professional' | 'youthful' | 'all';
}

export interface GeneratedListingContentResponse {
  title: string;
  description: string;
  style: string;
  provider: string;
  variations?: {
    professional: { title: string; description: string };
    youthful: { title: string; description: string };
  };
}
