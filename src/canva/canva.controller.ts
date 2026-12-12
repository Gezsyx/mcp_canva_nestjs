import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  UseGuards,
  UnauthorizedException,
  BadRequestException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';

import { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';

import { CanvaService } from './canva.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ExecuteToolDto } from './dto/execute-tool.dto.js';
import { CanvaAssetService } from './assets/canva-asset.service.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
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
    private readonly assetService: CanvaAssetService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    const userId = req.user?.userId;

    if (!userId) {
      throw new UnauthorizedException(
        'User ID tidak ditemukan dalam token autentikasi',
      );
    }

    return userId;
  }

  @Post('assets/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 10 * 1024 * 1024,
      },
      fileFilter: (_req, file, callback) => {
        const allowedTypes = [
          'image/jpeg',
          'image/png',
          'image/webp',
        ];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Format gambar harus JPG, PNG, atau WebP.',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload Canva reference image',
    description:
      'Mengunggah gambar referensi ke akun Canva pengguna dan mengembalikan mediaId.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Gambar berhasil diunggah.',
  })
  @ApiResponse({
    status: 400,
    description: 'File tidak valid atau format tidak didukung.',
  })
  async uploadReferenceImage(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException(
        'File gambar wajib diunggah.',
      );
    }

    return this.assetService.uploadImage(
      this.getUserId(req),
      file,
    );
  }

  @Get('tools')
  @ApiOperation({
    summary: 'Get available Canva MCP tools',
    description:
      'Mengambil daftar tools Canva MCP yang tersedia.',
  })
  async getTools(@Req() req: AuthenticatedRequest) {
    return this.canvaService.getTools(this.getUserId(req));
  }

  @Post('execute')
  @ApiOperation({
    summary: 'Execute Canva MCP tool',
    description:
      'Menjalankan tool Canva MCP berdasarkan nama dan arguments.',
  })
  async executeTool(
    @Req() req: AuthenticatedRequest,
    @Body() body: ExecuteToolDto,
  ) {
    return this.canvaService.execute(
      this.getUserId(req),
      body.toolName,
      body.arguments,
    );
  }

  @Get('brand-kits')
  @ApiOperation({
    summary: 'Get Canva Brand Kits',
    description:
      'Mengambil daftar Brand Kit dari akun Canva pengguna.',
  })
  async getBrandKits(@Req() req: AuthenticatedRequest) {
    return this.canvaService.execute(
      this.getUserId(req),
      'list-brand-kits',
      {},
    );
  }
}