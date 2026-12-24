import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Param,
  Req,
  UseGuards,
  Res,
} from '@nestjs/common';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';

import { Request } from 'express';
import type { Response } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { GeneratorService } from './generator.service.js';
import { GenerateDesignDto } from './dto/generate-design.dto.js';
import { DesignHistoryQueryDto } from './dto/design-history-query.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

@ApiTags('Generator')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('generator')
export class GeneratorController {
  constructor(private readonly generatorService: GeneratorService) {}

  // ==========================================
  // GENERATE DESIGN
  // POST /api/generator
  // ==========================================

  @Post()
  @ApiOperation({
    summary: 'Generate Canva design',
    description:
      'Mengoptimalkan prompt menggunakan Gemini dan membuat desain melalui Canva MCP.',
  })
  @ApiResponse({
    status: 201,
    description: 'Job pembuatan desain berhasil dibuat.',
  })
  @ApiResponse({
    status: 400,
    description: 'Data prompt tidak valid.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token autentikasi tidak valid atau tidak tersedia.',
  })
  async generate(
    @Req() req: AuthenticatedRequest,
    @Body() dto: GenerateDesignDto,
  ) {
    return this.generatorService.generate(req.user.userId, dto);
  }

  // ==========================================
  // DESIGN HISTORY
  // GET /api/generator/history
  // ==========================================

  @Get('history')
  @ApiOperation({
    summary: 'Get design generation history',
    description: 'Mengambil riwayat desain milik pengguna yang sedang login.',
  })
  @ApiResponse({
    status: 200,
    description: 'Riwayat desain berhasil diambil.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token autentikasi tidak valid atau tidak tersedia.',
  })
  async getDesignHistory(
    @Req() req: AuthenticatedRequest,
    @Query() query: DesignHistoryQueryDto,
  ) {
    return this.generatorService.getDesignHistory(req.user.userId, query);
  }

  // ==========================================
  // DESIGN DETAIL
  // GET /api/generator/history/:jobId
  // ==========================================

  @Get('history/:jobId')
  @ApiOperation({
    summary: 'Get design generation detail',
    description: 'Mengambil detail hasil desain berdasarkan job ID.',
  })
  @ApiParam({
    name: 'jobId',
    description: 'ID job desain.',
    example: 'cmxdeb1vt0003nm2kdg1sog6w',
  })
  @ApiResponse({
    status: 200,
    description: 'Detail desain berhasil diambil.',
  })
  @ApiResponse({
    status: 404,
    description: 'Job tidak ditemukan.',
  })
  async getDesignDetail(
    @Req() req: AuthenticatedRequest,
    @Param('jobId') jobId: string,
  ) {
    return this.generatorService.getDesignDetail(req.user.userId, jobId);
  }

  // ==========================================
  // EXPORT DESIGN PNG
  // GET /api/generator/:jobId/export/png
  // ==========================================

  @Get(':jobId/export/png')
  @ApiOperation({
    summary: 'Download Canva design as PNG',
  })
  async exportDesignPng(
    @Req() req: AuthenticatedRequest,
    @Param('jobId') jobId: string,
    @Res() res: Response,
  ) {
    const result = await this.generatorService.exportDesignPng(
      req.user.userId,
      jobId,
    );

    res.set({
      'Content-Type': result.contentType,
      'Content-Disposition': `attachment; filename="${result.filename}"`,
      'Content-Length': result.buffer.length,
    });

    return res.send(result.buffer);
  }

  // ==========================================
  // JOB STATUS
  // GET /api/generator/:jobId
  // ==========================================

  @Get(':jobId')
  @ApiOperation({
    summary: 'Get design generation job status',
    description: 'Memeriksa status proses pembuatan desain.',
  })
  @ApiParam({
    name: 'jobId',
    description: 'ID job desain.',
    example: 'cmxdeb1vt0003nm2kdg1sog6w',
  })
  @ApiResponse({
    status: 200,
    description: 'Status job berhasil diambil.',
  })
  @ApiResponse({
    status: 404,
    description: 'Job tidak ditemukan.',
  })
  async getJobStatus(
    @Req() req: AuthenticatedRequest,
    @Param('jobId') jobId: string,
  ) {
    return this.generatorService.getJobStatus(req.user.userId, jobId);
  }
}
