
import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';

import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';

import { CanvaService } from './canva.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId?: string;
    sub?: string;
    email: string;
  };
}

@ApiTags('Canva')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('canva')
export class CanvaController {
  constructor(
    private readonly canvaService: CanvaService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    const userId = req.user.userId ?? req.user.sub;

    if (!userId) {
      throw new Error('User ID tidak ditemukan dalam JWT');
    }

    return userId;
  }

  @Get('tools')
  @ApiOperation({ summary: 'Get available Canva MCP tools' })
  async getTools(@Req() req: AuthenticatedRequest) {
    return this.canvaService.getTools(
      this.getUserId(req),
    );
  }

  @Post('execute')
  @ApiOperation({ summary: 'Execute Canva MCP tool' })
  async executeTool(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      toolName: string;
      arguments: Record<string, unknown>;
    },
  ) {
    return this.canvaService.execute(
      this.getUserId(req),
      body.toolName,
      body.arguments,
    );
  }
}
