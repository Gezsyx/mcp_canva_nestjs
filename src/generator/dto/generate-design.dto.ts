import {
  IsArray,
  IsOptional,
  IsString,
  IsNotEmpty,
  MaxLength,
  ArrayMaxSize,
  Matches,
  IsIn,
} from 'class-validator';

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GenerateDesignDto {
  @ApiProperty({
    description: 'Prompt untuk menghasilkan desain Canva',
    example: 'Buat poster promosi kopi dengan gaya minimalis.',
    maxLength: 3000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  @Matches(/\S/, {
    message: 'Prompt tidak boleh hanya berisi spasi',
  })
  prompt: string;

  @ApiPropertyOptional({
    description: 'Jenis desain yang ingin dibuat',
    example: 'poster',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  designType?: string;

  @ApiPropertyOptional({
    description: 'Target audiens desain',
    example: 'Mahasiswa',
    maxLength: 300,
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  targetAudience?: string;

  @ApiPropertyOptional({
    description: 'Gaya visual desain',
    example: 'Illustration',
    enum: ['Realistic', 'Illustration', 'Minimal', 'Vibrant'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['Realistic', 'Illustration', 'Minimal', 'Vibrant'])
  preferredStyle?: string;

  @ApiPropertyOptional({
    description: 'Tone atau suasana desain',
    example: 'Casual',
    enum: ['Professional', 'Casual', 'Playful'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['Professional', 'Casual', 'Playful'])
  tone?: string;

  @ApiPropertyOptional({
    description: 'Orientasi desain',
    example: 'Portrait',
    enum: ['Landscape', 'Portrait'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['Landscape', 'Portrait'])
  orientation?: string;

  @ApiPropertyOptional({
    description: 'Rasio aspek desain',
    example: '1:1',
    enum: ['1:1', '4:5', '9:16', '5:4', '16:9'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['1:1', '4:5', '9:16', '5:4', '16:9'])
  aspectRatio?: string;

  @ApiPropertyOptional({
    description: 'ID Brand Kit Canva',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  brandKitId?: string;

  @ApiPropertyOptional({
    description: 'Daftar referensi desain',
    type: [String],
    maxItems: 10,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(2048, { each: true })
  references?: string[];
}
