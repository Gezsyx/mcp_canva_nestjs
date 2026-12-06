
import {
  Body,
  Controller,
  Post,
  UseGuards,
} from '@nestjs/common';

import { GeminiService } from './gemini.service.js';
import { OptimizePromptDto } from './dto/optimize-prompt.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('gemini')
@UseGuards(JwtAuthGuard)
export class GeminiController {
  constructor(
    private readonly geminiService: GeminiService,
  ) {}

  @Post('optimize')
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
