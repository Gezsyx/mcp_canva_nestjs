import {
  IsObject,
  IsString,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';

import {
  ApiProperty,
} from '@nestjs/swagger';

export class ExecuteToolDto {
  @ApiProperty({
    description: 'Nama tool Canva MCP yang akan dijalankan',
    example: 'create-design',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  toolName: string;

  @ApiProperty({
    description: 'Arguments untuk tool Canva MCP',
    type: 'object',
    additionalProperties: true,
    example: {
      design_type: 'poster',
      prompt: 'Create a minimalist poster',
    },
  })
  @IsObject()
  arguments: Record<string, unknown>;
}