import {
  Controller,
  Get,
  Delete,
  Query,
  BadRequestException,
  Req,
  UseGuards,
} from '@nestjs/common';

import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { Request } from 'express';

import { OAuthService } from './oauth.service.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

@ApiTags('Canva OAuth')
@Controller('canva/oauth')
export class OAuthController {
  constructor(private readonly oauthService: OAuthService) {}

  @Get('connect')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Start Canva OAuth' })
  connect(@Req() req: AuthenticatedRequest) {
    return this.oauthService.createAuthorizationUrl(req.user.userId);
  }

  // Callback harus public karena dipanggil oleh Canva.
  // Identitas pengguna diverifikasi melalui OAuth state.
  @Get('callback')
  @ApiOperation({ summary: 'Canva OAuth callback' })
  async callback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error?: string,
  ) {
    if (error) {
      throw new BadRequestException(error);
    }

    if (!code || !state) {
      throw new BadRequestException('Missing authorization code or state');
    }

    return this.oauthService.exchangeToken(code, state);
  }

  @Get('status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get Canva connection status' })
  status(@Req() req: AuthenticatedRequest) {
    return this.oauthService.getConnectionStatus(req.user.userId);
  }

  @Delete('disconnect')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disconnect Canva' })
  disconnect(@Req() req: AuthenticatedRequest) {
    return this.oauthService.disconnect(req.user.userId);
  }

  @Get('debug-token')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async debugToken(@Req() req: AuthenticatedRequest) {
    const token = await this.oauthService.getAccessToken(req.user.userId);

    return {
      access_token: token,
    };
  }
}
