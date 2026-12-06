import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { GeneratorService } from './generator.service.js';
import { GenerateDesignDto } from './dto/generate-design.dto.js';

@Controller('generator')
@UseGuards(JwtAuthGuard)
export class GeneratorController {
  constructor(
    private readonly generatorService: GeneratorService,
  ) {}

  @Post()
  async generate(
    @Req() req: any,
    @Body() dto: GenerateDesignDto,
  ) {
    return this.generatorService.generate(
      req.user.userId,
      dto,
    );
  }

  @Get(':jobId')
  async getJobStatus(
    @Req() req: any,
    @Param('jobId') jobId: string,
  ) {
    return this.generatorService.getJobStatus(
      req.user.userId,
      jobId,
    );
  }
}