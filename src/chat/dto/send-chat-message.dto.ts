import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendChatMessageDto {
  @ApiProperty({
    description: 'Pesan atau pertanyaan pengguna ke Vibr AI Assistant',
    example: 'Bagaimana cara menjadwalkan postingan di Vibr?',
    maxLength: 5000,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  message!: string;

  @ApiPropertyOptional({
    description:
      'ID percakapan (UUID) untuk melanjutkan riwayat chat. Kosongkan untuk membuat percakapan baru.',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}
