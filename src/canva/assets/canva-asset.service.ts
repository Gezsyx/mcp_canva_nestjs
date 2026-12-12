import {
  Injectable,
  BadGatewayException,
  BadRequestException,
} from '@nestjs/common';

import axios from 'axios';
import { CanvaService } from '../canva.service.js';

@Injectable()
export class CanvaAssetService {
  constructor(
    private readonly canva: CanvaService,
  ) {}

  async uploadImage(userId: string, file: Express.Multer.File) {
    this.validateImage(file);

    const response = await this.canva.execute(
      userId,
      'create-upload-url',
      {
        user_intent:
          'Upload this image as a reference asset for an editable Canva design.',
      },
    );

    const uploadData = this.extractMcpData(response);

    if (!uploadData.uploadUrl || uploadData.httpMethod !== 'POST') {
      throw new BadGatewayException(
        'Canva tidak memberikan upload URL yang valid.',
      );
    }

    let uploadUrl: URL;

    try {
      uploadUrl = new URL(uploadData.uploadUrl);
    } catch {
      throw new BadGatewayException(
        'Upload URL dari Canva tidak valid.',
      );
    }

    if (
      uploadUrl.protocol !== 'https:' ||
      !(
        uploadUrl.hostname === 'canva.com' ||
        uploadUrl.hostname.endsWith('.canva.com')
      )
    ) {
      throw new BadGatewayException(
        'Domain upload URL tidak valid.',
      );
    }

    let uploadResponse;

    try {
      uploadResponse = await axios.post(
        uploadUrl.toString(),
        file.buffer,
        {
          headers: {
            'Content-Type': 'application/octet-stream',
          },
          timeout: 60000,
          maxRedirects: 0,
          maxBodyLength: 10 * 1024 * 1024,
        },
      );
    } catch {
      throw new BadGatewayException(
        'Gagal mengunggah gambar ke Canva. Silakan coba kembali.',
      );
    }

    const mediaId = uploadResponse.data?.mediaId;

    if (
      typeof mediaId !== 'string' ||
      !mediaId.trim()
    ) {
      throw new BadGatewayException(
        'Canva tidak mengembalikan mediaId.',
      );
    }

    return {
      success: true,
      message: 'Reference image uploaded successfully.',
      data: {
        mediaId,
      },
    };
  }

  private validateImage(file: Express.Multer.File) {
    if (!file?.buffer || file.buffer.length === 0) {
      throw new BadRequestException(
        'File gambar tidak valid.',
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException(
        'Ukuran gambar maksimal 10 MB.',
      );
    }

    const buffer = file.buffer;

    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;

    const isPng =
      buffer.length >= 8 &&
      buffer
        .subarray(0, 8)
        .equals(
          Buffer.from([
            0x89, 0x50, 0x4e, 0x47,
            0x0d, 0x0a, 0x1a, 0x0a,
          ]),
        );

    const isWebp =
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';

    const validTypes = [
      { valid: isJpeg, mime: 'image/jpeg' },
      { valid: isPng, mime: 'image/png' },
      { valid: isWebp, mime: 'image/webp' },
    ];

    const detected = validTypes.find(
      (type) => type.valid,
    );

    if (!detected || detected.mime !== file.mimetype) {
      throw new BadRequestException(
        'Format gambar tidak valid. Gunakan JPEG, PNG, atau WebP.',
      );
    }
  }

  private extractMcpData(response: any): any {
    if (response?.isError) {
      throw new BadGatewayException(
        'Canva gagal membuat upload URL.',
      );
    }

    if (response?.structuredContent) {
      return response.structuredContent;
    }

    const textContent = response?.content?.find(
      (item: any) => item.type === 'text',
    );

    if (textContent?.text) {
      try {
        return JSON.parse(textContent.text);
      } catch {
        // Respons bukan JSON valid.
      }
    }

    throw new BadGatewayException(
      'Format respons Canva MCP tidak valid.',
    );
  }
}