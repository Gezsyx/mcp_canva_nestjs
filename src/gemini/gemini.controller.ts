import {
  Body,
  Controller,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiInternalServerErrorResponse,
} from '@nestjs/swagger';

import { GeminiService } from './gemini.service.js';
import { OptimizePromptDto } from './dto/optimize-prompt.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@ApiTags('Gemini')
@ApiBearerAuth()
@Controller('gemini')
@UseGuards(JwtAuthGuard)
export class GeminiController {
  constructor(
    private readonly geminiService: GeminiService,
  ) {}

  @Post('optimize')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Optimize design prompt',
    description: 'Mengoptimalkan prompt desain menggunakan Gemini AI.',
  })
  @ApiOkResponse({
    description: 'Prompt berhasil dioptimalkan.',
  })
  @ApiBadRequestResponse({
    description: 'Data prompt tidak valid.',
  })
  @ApiUnauthorizedResponse({
    description: 'JWT tidak valid atau sudah kedaluwarsa.',
  })
  @ApiInternalServerErrorResponse({
    description: 'Terjadi kesalahan saat memproses prompt.',
  })
  async optimizePrompt(
    @Body() dto: OptimizePromptDto,
  ) {
    const specification =
      await this.geminiService.optimizePrompt(dto);

    return {
      success: true,
      message: 'Design prompt successfully optimized',
      data: specification,
    };
  }
}