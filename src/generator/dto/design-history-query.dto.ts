import { Type } from 'class-transformer';

import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsNotEmpty,
  Max,
  Min,
  MaxLength,
} from 'class-validator';

import { ApiPropertyOptional } from '@nestjs/swagger';

export class DesignHistoryQueryDto {
  @ApiPropertyOptional({
    type: Number,
    format: 'int32',
    description: 'Nomor halaman',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({
    type: Number,
    format: 'int32',
    description: 'Jumlah data per halaman',
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;

  @ApiPropertyOptional({
    type: String,
    description: 'Filter berdasarkan status job',
    enum: [
      'pending',
      'in_progress',
      'polled_too_early',
      'completed',
      'failed',
    ],
  })
  @IsOptional()
  @IsIn([
    'pending',
    'in_progress',
    'polled_too_early',
    'completed',
    'failed',
  ])
  status?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Pencarian berdasarkan prompt',
    example: 'poster',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Urutan berdasarkan waktu pembuatan',
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sort: 'asc' | 'desc' = 'desc';
}