import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';

import { Request } from 'express';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
  ) {}

  @Post('register')
  @ApiOperation({
    summary: 'Register a new user',
    description: 'Mendaftarkan pengguna baru.',
  })
  @ApiCreatedResponse({
    description: 'Registrasi berhasil.',
  })
  @ApiBadRequestResponse({
    description: 'Data registrasi tidak valid.',
  })
  @ApiConflictResponse({
    description: 'Email sudah terdaftar.',
  })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login user',
    description: 'Melakukan autentikasi dan mendapatkan JWT access token.',
  })
  @ApiOkResponse({
    description: 'Login berhasil.',
  })
  @ApiBadRequestResponse({
    description: 'Data login tidak valid.',
  })
  @ApiUnauthorizedResponse({
    description: 'Email atau password salah.',
  })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({
    summary: 'Get authenticated user profile',
    description: 'Mengambil profil pengguna yang sedang login.',
  })
  @ApiOkResponse({
    description: 'Profil pengguna berhasil diperoleh.',
  })
  @ApiUnauthorizedResponse({
    description: 'JWT tidak valid atau sudah kedaluwarsa.',
  })
  getProfile(@Req() req: AuthenticatedRequest) {
    return this.auth.getProfile(req.user.userId);
  }
}