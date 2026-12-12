import {
  Injectable,
  BadGatewayException,
  GatewayTimeoutException,
  InternalServerErrorException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

import { OptimizePromptDto } from './dto/optimize-prompt.dto.js';
import { DesignSpec } from './interfaces/design-spec.interface.js';
import { TooManyRequestsException } from '../common/exception/too-many-requests.exception.js';

@Injectable()
export class GeminiService {
  private readonly genAI: GoogleGenerativeAI;
  private readonly modelName: string;

  constructor(config: ConfigService) {
    this.genAI = new GoogleGenerativeAI(
      config.getOrThrow<string>('GEMINI_API_KEY'),
    );

    this.modelName = config.get<string>('GEMINI_MODEL') ?? 'gemini-2.5-flash';
  }

  async optimizePrompt(dto: OptimizePromptDto): Promise<DesignSpec> {
    const model = this.genAI.getGenerativeModel({
      model: this.modelName,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.7,
      },
    });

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

    // 1. Request ke Gemini
    try {
      const result = await model.generateContent([systemPrompt, userPrompt]);

      responseText = result.response.text();
    } catch (error) {
      throw this.handleGeminiError(error);
    }

    // 2. Parse JSON
    let specification: DesignSpec;

    try {
      specification = JSON.parse(responseText) as DesignSpec;
    } catch {
      throw new BadGatewayException(
        'Gemini menghasilkan respons JSON yang tidak valid.',
      );
    }

    // 3. Validasi hasil
    try {
      this.validateSpecification(specification);
    } catch {
      throw new BadGatewayException(
        'Gemini menghasilkan spesifikasi desain yang tidak lengkap.',
      );
    }

    specification.dimensions = this.getDimensions(
      dto.aspectRatio,
      dto.orientation,
    );

    console.log('Orientation:', dto.orientation);
    console.log('Aspect Ratio:', dto.aspectRatio);
    console.log('Dimensions:', specification.dimensions);

    return specification;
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

  private handleGeminiError(error: unknown) {
    const err = error as {
      status?: number;
      statusCode?: number;
      code?: string;
    };

    const status = Number(err?.status ?? err?.statusCode);
    const code = err?.code;

    if (status === 401 || status === 403) {
      return new UnauthorizedException('Autentikasi layanan Gemini gagal.');
    }

    if (status === 429) {
      return new TooManyRequestsException(
        'Batas penggunaan Gemini tercapai. Coba kembali nanti.',
      );
    }

    if (
      status === 408 ||
      status === 504 ||
      code === 'ETIMEDOUT' ||
      code === 'ESOCKETTIMEDOUT'
    ) {
      return new GatewayTimeoutException(
        'Gemini tidak merespons dalam batas waktu yang tersedia.',
      );
    }

    if (
      status >= 500 ||
      code === 'ECONNRESET' ||
      code === 'ECONNREFUSED' ||
      code === 'ENOTFOUND'
    ) {
      return new ServiceUnavailableException(
        'Layanan Gemini sedang tidak tersedia.',
      );
    }

    return new BadGatewayException(
      'Gagal memperoleh spesifikasi desain dari Gemini.',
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
