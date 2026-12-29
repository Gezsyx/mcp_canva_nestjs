import {
  Injectable,
  BadGatewayException,
  GatewayTimeoutException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import axios from 'axios';

import { OptimizePromptDto } from './dto/optimize-prompt.dto.js';
import { DesignSpec } from './interfaces/design-spec.interface.js';
import { TooManyRequestsException } from '../common/exception/too-many-requests.exception.js';

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);

  private readonly aiBaseUrl: string;
  private readonly aiApiKey: string;
  private readonly modelName: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    const rawBaseUrl = config.getOrThrow<string>('AI_BASE_URL');
    this.aiBaseUrl = rawBaseUrl.replace(/\/+$/, '');
    this.aiApiKey = config.getOrThrow<string>('AI_API_KEY');
    this.modelName = config.getOrThrow<string>('AI_MODEL');
    this.timeoutMs = config.get<number>('AI_TIMEOUT_MS') ?? 120_000;
  }

  async optimizePrompt(dto: OptimizePromptDto): Promise<DesignSpec> {
    const systemPrompt = `
You are a professional graphic designer and design strategist.

Convert the user's request into a detailed design specification.

Rules:
1. Understand the design purpose and target audience.
2. Select appropriate dimensions in pixels.
3. Create a consistent color palette.
4. Define typography and visual hierarchy.
5. Define layout and visual elements.
6. Write suitable design copy.
7. Return valid JSON only.
8. Do not include markdown or code fences.

Return this JSON structure:

{
  "title": "string",
  "designType": "string",
  "dimensions": {
    "width": 1080,
    "height": 1080,
    "unit": "px"
  },
  "purpose": "string",
  "targetAudience": "string",
  "style": {
    "theme": "string",
    "mood": "string",
    "colorPalette": ["#000000", "#FFFFFF"],
    "typography": {
      "heading": "string",
      "body": "string"
    }
  },
  "layout": {
    "description": "string",
    "alignment": "string",
    "structure": ["string"]
  },
  "elements": [
    {
      "type": "string",
      "content": "string",
      "position": "string",
      "description": "string"
    }
  ],
  "content": {
    "headline": "string",
    "subheadline": "string",
    "body": ["string"],
    "callToAction": "string"
  },
  "visualDirection": "string"
}
`;

    const userPrompt = `
Design request: ${dto.prompt}

Design type: ${dto.designType ?? 'Determine automatically'}
Target audience: ${dto.targetAudience ?? 'Determine automatically'}

Preferred visual style: ${dto.preferredStyle ?? 'Determine automatically'}
Design tone: ${dto.tone ?? 'Determine automatically'}

Orientation: ${dto.orientation ?? 'Portrait'}
Aspect ratio: ${dto.aspectRatio ?? '1:1'}

IMPORTANT:
- Follow the selected visual style.
- Make the design mood and copywriting match the selected tone.
- Follow the requested orientation and aspect ratio.
- Use dimensions that match the requested aspect ratio.
- Keep the design composition suitable for the selected orientation.
`;

    let responseText: string;

    // 1. Request ke 9Router (OpenAI-compatible /chat/completions)
    try {
      const response = await axios.post<ChatCompletionResponse>(
        `${this.aiBaseUrl}/chat/completions`,
        {
          model: this.modelName,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
        },
        {
          headers: {
            Authorization: `Bearer ${this.aiApiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: this.timeoutMs,
        },
      );

      const content = response.data?.choices?.[0]?.message?.content;

      if (typeof content !== 'string' || !content.trim()) {
        throw new BadGatewayException(
          'Layanan AI (9Router) mengembalikan respons kosong.',
        );
      }

      responseText = content;
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }

      throw this.handleAiError(error);
    }

    // 2. Parse JSON (mendukung JSON mentah maupun dibungkus code fence)
    let specification: DesignSpec;

    try {
      specification = JSON.parse(
        this.extractJsonPayload(responseText),
      ) as DesignSpec;
    } catch {
      throw new BadGatewayException(
        'Layanan AI menghasilkan respons JSON yang tidak valid.',
      );
    }

    // 3. Validasi hasil
    try {
      this.validateSpecification(specification);
    } catch {
      throw new BadGatewayException(
        'Layanan AI menghasilkan spesifikasi desain yang tidak lengkap.',
      );
    }

    specification.dimensions = this.getDimensions(
      dto.aspectRatio,
      dto.orientation,
    );

    return specification;
  }

  private extractJsonPayload(raw: string): string {
    const trimmed = raw.trim();

    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fencedMatch?.[1]) {
      return fencedMatch[1].trim();
    }

    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return trimmed.slice(firstBrace, lastBrace + 1);
    }

    return trimmed;
  }

  private getDimensions(
    aspectRatio?: string,
    orientation?: string,
  ): { width: number; height: number; unit: 'px' } {
    const dimensions: Record<string, { width: number; height: number }> = {
      '1:1': { width: 1080, height: 1080 },
      '4:5': { width: 1080, height: 1350 },
      '9:16': { width: 1080, height: 1920 },
      '5:4': { width: 1350, height: 1080 },
      '16:9': { width: 1920, height: 1080 },
    };

    const selected = dimensions[aspectRatio ?? '1:1'] ?? dimensions['1:1'];

    const isLandscape = orientation === 'Landscape';

    let width = selected.width;
    let height = selected.height;

    if (isLandscape && width < height) {
      [width, height] = [height, width];
    } else if (!isLandscape && width > height) {
      [width, height] = [height, width];
    }

    return {
      width,
      height,
      unit: 'px',
    };
  }

  private handleAiError(error: unknown) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const code = error.code;

      this.logger.warn(
        `9Router request failed. HTTP status: ${status ?? 'unavailable'}, code: ${code ?? 'none'}`,
      );

      if (status === 401 || status === 403) {
        return new UnauthorizedException(
          'Autentikasi layanan AI (9Router) gagal.',
        );
      }

      if (status === 429) {
        return new TooManyRequestsException(
          'Batas penggunaan layanan AI tercapai. Coba kembali nanti.',
        );
      }

      if (
        status === 408 ||
        status === 504 ||
        code === 'ECONNABORTED' ||
        code === 'ETIMEDOUT' ||
        code === 'ESOCKETTIMEDOUT'
      ) {
        return new GatewayTimeoutException(
          'Layanan AI tidak merespons dalam batas waktu yang tersedia.',
        );
      }

      if (
        (status !== undefined && status >= 500) ||
        code === 'ECONNRESET' ||
        code === 'ECONNREFUSED' ||
        code === 'ENOTFOUND'
      ) {
        return new ServiceUnavailableException(
          'Layanan AI sedang tidak tersedia.',
        );
      }
    }

    return new BadGatewayException(
      'Gagal memperoleh spesifikasi desain dari layanan AI.',
    );
  }

  private validateSpecification(spec: DesignSpec) {
    if (
      !spec ||
      !spec.title ||
      !spec.designType ||
      !spec.dimensions ||
      !spec.style ||
      !spec.layout ||
      !spec.content
    ) {
      throw new Error('Invalid design specification');
    }

    if (
      !Number.isFinite(spec.dimensions.width) ||
      !Number.isFinite(spec.dimensions.height) ||
      spec.dimensions.width <= 0 ||
      spec.dimensions.height <= 0
    ) {
      throw new Error('Invalid design dimensions');
    }
  }
}
