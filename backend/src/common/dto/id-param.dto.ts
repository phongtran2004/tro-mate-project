import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class IdParamDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Resource UUID returned by a list/create endpoint',
  })
  @IsUUID()
  id!: string;
}
