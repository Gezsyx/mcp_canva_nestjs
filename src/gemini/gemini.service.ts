import {
  Injectable,
  BadGatewayException,
  GatewayTimeoutException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

import { OptimizePromptDto } from './dto/optimize-prompt.dto.js';
import { DesignSpec } from './interfaces/design-spec.interface.js';
import { TooManyRequestsException } from '../common/exception/too-many-requests.exception.js';

@Injectable()
export class GeminiService {
  private readonly ai: OpenAI;
  private readonly modelName: string;

  constructor(config: ConfigService) {
    this.ai = new OpenAI({
      baseURL: config.getOrThrow<string>('AI_BASE_URL'),
      apiKey: config.getOrThrow<string>('AI_API_KEY'),
      timeout: 120_000,
      maxRetries: 1,
    });

    this.modelName = config.get<string>('AI_MODEL') ?? 'ai-canva-generator';
  }

  async optimizePrompt(dto: OptimizePromptDto): Promise<DesignSpec> {
    
const systemPrompt = `
You are a senior graphic designer, art director, and visual communication strategist.

Your task is to transform the user's design request into a professional, detailed, production-ready Canva design specification.

The user only provides:
- Design prompt
- Preferred visual style
- Design tone
- Orientation
- Aspect ratio

You must independently determine all other design decisions.

DESIGN REQUIREMENTS:

1. DESIGN CONCEPT
- Understand the purpose and context of the requested design.
- Determine the most appropriate design type.
- Identify the intended target audience.
- Create a clear and relevant visual concept.

2. VISUAL STYLE
- Define a specific visual theme.
- Define the appropriate mood.
- Select a cohesive color palette.
- Describe the visual style in detail.
- Avoid generic or unrelated design choices.

3. TYPOGRAPHY
- Specify appropriate heading and body font styles.
- Define a clear hierarchy for headline, subheadline, body, and CTA.
- Explain the relative visual prominence of each text category.

4. BACKGROUND
- Determine the most appropriate background type:
  solid, gradient, image, pattern, or custom.
- Specify the dominant background color.
- Describe background details, textures, lighting, or effects.

5. LAYOUT AND COMPOSITION
- Describe the overall layout.
- Define alignment.
- Specify the structural arrangement of elements.
- Define visual hierarchy from the most important to least important element.
- Describe the composition and spatial relationships.

6. VISUAL ELEMENTS
- Include meaningful visual elements that support the design concept.
- Specify each element's type, content, position, relative size, and description.
- Avoid unnecessary decorative elements.
- Ensure elements do not overlap important text.

7. DESIGN CONTENT
- Write appropriate headlines and supporting copy.
- Keep text concise and readable.
- Make the CTA clear and relevant.
- Ensure all copy matches the requested tone.

8. CANVA EDITABILITY
- Describe elements in a way that can be represented using editable Canva components.
- Prefer separate text, shape, image, and decorative elements.
- Avoid describing the entire design as one flattened image.

9. DIMENSIONS
- Return dimensions using the requested aspect ratio and orientation.
- The backend will enforce the final canvas dimensions.

10. OUTPUT
- Return valid JSON only.
- Do not include Markdown or code fences.
- Every required property must be populated.
- Do not omit arrays or return null values.
- Use descriptive and actionable visual instructions.

RETURN THIS EXACT JSON STRUCTURE:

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
    "visualStyle": "string",
    "colorPalette": ["#000000", "#FFFFFF"],
    "typography": {
      "heading": "string",
      "body": "string",
      "hierarchy": {
        "headline": "string",
        "subheadline": "string",
        "body": "string",
        "callToAction": "string"
      }
    }
  },
  "background": {
    "type": "solid",
    "color": "#FFFFFF",
    "description": "string"
  },
  "layout": {
    "description": "string",
    "alignment": "string",
    "structure": ["string"],
    "visualHierarchy": ["string"],
    "composition": "string"
  },
  "elements": [
    {
      "type": "string",
      "content": "string",
      "position": "string",
      "size": "string",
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

IMPORTANT:
- Use the exact property names and nesting shown above.
- The background.type must be one of: solid, gradient, image, pattern, custom.
- Color values should preferably use hexadecimal notation.
- Make the visual hierarchy and composition specific, not generic.
- The elements array must contain at least one meaningful element.
`;


    
const userPrompt = `
USER DESIGN REQUEST:
${dto.prompt}

PREFERRED VISUAL STYLE:
${dto.preferredStyle ?? 'Determine the most suitable visual style automatically'}

DESIGN TONE:
${dto.tone ?? 'Determine the most suitable tone automatically'}

ORIENTATION:
${dto.orientation ?? 'Portrait'}

ASPECT RATIO:
${dto.aspectRatio ?? '1:1'}

INSTRUCTIONS:

1. Interpret the user's request carefully.
2. Determine the design type and target audience automatically.
3. Create a complete visual concept based on the request.
4. Make all design decisions consistent with the preferred visual style.
5. Match the mood, typography, and copywriting with the requested tone.
6. Respect the requested orientation and aspect ratio.
7. Adapt the composition to the selected canvas format.
8. Prioritize readability, visual balance, and professional design quality.
9. Do not introduce content unrelated to the user's request.
10. Return the complete DesignSpec JSON structure.
`;


    let responseText: string;

    // 1. Request ke 9Router
    try {
      const response = await this.ai.chat.completions.create({
        model: this.modelName,
        messages: [
          {
            role: 'system',
            content: systemPrompt,
          },
          {
            role: 'user',
            content: userPrompt,
          },
        ],
        temperature: 0.7,
        response_format: {
          type: 'json_object',
        },
      });

      responseText = response.choices[0]?.message?.content ?? '';
      console.log('AI Routed Model:', response.model);

      if (!responseText.trim()) {
        throw new Error('AI returned an empty response');
      }
    } catch (error) {
      throw this.handleAiError(error);
    }

    // 2. Parse JSON
    let specification: DesignSpec;

    try {
      specification = JSON.parse(responseText) as DesignSpec;
    } catch {
      throw new BadGatewayException(
        'AI menghasilkan respons JSON yang tidak valid.',
      );
    }

    // 3. Validasi hasil
    try {
      this.validateSpecification(specification);
    } catch {
      throw new BadGatewayException(
        'AI menghasilkan spesifikasi desain yang tidak lengkap.',
      );
    }

    // 4. Tentukan dimensi berdasarkan input pengguna
    specification.dimensions = this.getDimensions(
      dto.aspectRatio,
      dto.orientation,
    );

    console.log('AI Provider: 9Router');
    console.log('AI Model:', this.modelName);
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



  private handleAiError(error: unknown) {
    const err = error as {
      status?: number;
      statusCode?: number;
      code?: string;
    };

    const status = Number(err?.status ?? err?.statusCode);
    const code = err?.code;

    console.error('AI Service Error:', {
      status,
      code,
      message: error instanceof Error ? error.message : 'Unknown error',
    });

    if (status === 401 || status === 403) {
      return new UnauthorizedException('Autentikasi layanan AI 9Router gagal.');
    }

    if (status === 429) {
      return new TooManyRequestsException(
        'Batas penggunaan layanan AI tercapai. Coba kembali nanti.',
      );
    }

    if (
      status === 408 ||
      status === 504 ||
      code === 'ETIMEDOUT' ||
      code === 'ESOCKETTIMEDOUT'
    ) {
      return new GatewayTimeoutException(
        'Layanan AI tidak merespons dalam batas waktu yang tersedia.',
      );
    }

    if (status === 402) {
      return new ServiceUnavailableException(
        'Kredit atau saldo provider AI tidak mencukupi.',
      );
    }

    if (
      status >= 500 ||
      code === 'ECONNRESET' ||
      code === 'ECONNREFUSED' ||
      code === 'ENOTFOUND' ||
      code === 'EAI_AGAIN'
    ) {
      return new ServiceUnavailableException(
        'Layanan AI 9Router sedang tidak tersedia.',
      );
    }

    return new BadGatewayException(
      'Gagal memperoleh spesifikasi desain dari layanan AI.',
    );
  }


private validateSpecification(spec: DesignSpec): void {
  const isValidString = (value: unknown): boolean =>
    typeof value === 'string' && value.trim().length > 0;

  const isValidStringArray = (value: unknown): boolean =>
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(isValidString);

  if (!spec || typeof spec !== 'object') {
    throw new Error('Invalid specification');
  }

  // Basic information
  if (
    !isValidString(spec.title) ||
    !isValidString(spec.designType) ||
    !isValidString(spec.purpose) ||
    !isValidString(spec.targetAudience) ||
    !isValidString(spec.visualDirection)
  ) {
    throw new Error('Invalid basic information');
  }

  // Dimensions
  if (
    !spec.dimensions ||
    !Number.isFinite(spec.dimensions.width) ||
    !Number.isFinite(spec.dimensions.height) ||
    spec.dimensions.width <= 0 ||
    spec.dimensions.height <= 0 ||
    spec.dimensions.unit !== 'px'
  ) {
    throw new Error('Invalid dimensions');
  }

  // Style
  if (
    !spec.style ||
    !isValidString(spec.style.theme) ||
    !isValidString(spec.style.mood) ||
    !isValidString(spec.style.visualStyle) ||
    !isValidStringArray(spec.style.colorPalette)
  ) {
    throw new Error('Invalid style');
  }

  // Typography
  const typography = spec.style.typography;

  if (
    !typography ||
    !isValidString(typography.heading) ||
    !isValidString(typography.body) ||
    !typography.hierarchy ||
    !isValidString(typography.hierarchy.headline) ||
    !isValidString(typography.hierarchy.subheadline) ||
    !isValidString(typography.hierarchy.body) ||
    !isValidString(typography.hierarchy.callToAction)
  ) {
    throw new Error('Invalid typography');
  }

  // Background
  const validBackgroundTypes = [
    'solid',
    'gradient',
    'image',
    'pattern',
    'custom',
  ];

  if (
    !spec.background ||
    !validBackgroundTypes.includes(spec.background.type) ||
    !isValidString(spec.background.color) ||
    !isValidString(spec.background.description)
  ) {
    throw new Error('Invalid background');
  }

  // Layout
  if (
    !spec.layout ||
    !isValidString(spec.layout.description) ||
    !isValidString(spec.layout.alignment) ||
    !isValidStringArray(spec.layout.structure) ||
    !isValidStringArray(spec.layout.visualHierarchy) ||
    !isValidString(spec.layout.composition)
  ) {
    throw new Error('Invalid layout');
  }

  // Visual elements
  if (
    !Array.isArray(spec.elements) ||
    spec.elements.length === 0 ||
    !spec.elements.every(
      (element) =>
        element &&
        isValidString(element.type) &&
        isValidString(element.content) &&
        isValidString(element.position) &&
        isValidString(element.size) &&
        isValidString(element.description),
    )
  ) {
    throw new Error('Invalid design elements');
  }

  // Content
  if (
    !spec.content ||
    !isValidString(spec.content.headline) ||
    !isValidString(spec.content.subheadline) ||
    !isValidStringArray(spec.content.body) ||
    !isValidString(spec.content.callToAction)
  ) {
    throw new Error('Invalid content');
  }
}



}
