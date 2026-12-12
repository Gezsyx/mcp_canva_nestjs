
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  MaxLength,
  Matches,
  IsIn,
} from 'class-validator';

import {
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';

export class OptimizePromptDto {
  @ApiProperty({
    description: 'Prompt desain yang ingin dioptimalkan',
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
    description: 'Jenis desain',
    example: 'Poster',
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
    example: '4:5',
    enum: ['1:1', '4:5', '9:16'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['1:1', '4:5', '9:16'])
  aspectRatio?: string;
}
