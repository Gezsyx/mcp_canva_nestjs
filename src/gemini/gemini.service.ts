
import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

import { OptimizePromptDto } from './dto/optimize-prompt.dto.js';
import { DesignSpec } from './interfaces/design-spec.interface.js';

@Injectable()
export class GeminiService {
  private readonly genAI: GoogleGenerativeAI;
  private readonly modelName: string;

  constructor(config: ConfigService) {
    this.genAI = new GoogleGenerativeAI(
      config.getOrThrow<string>('GEMINI_API_KEY'),
    );

    this.modelName =
      config.get<string>('GEMINI_MODEL') ??
      'gemini-2.5-flash';
  }

  async optimizePrompt(
    dto: OptimizePromptDto,
  ): Promise<DesignSpec> {
    try {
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
Preferred style: ${dto.preferredStyle ?? 'Determine automatically'}
`;

      const result = await model.generateContent([
        systemPrompt,
        userPrompt,
      ]);

      const response = result.response.text();

      const specification = JSON.parse(response) as DesignSpec;

      this.validateSpecification(specification);

      return specification;

    } catch (error) {
      console.error('Gemini error:', error);

      throw new InternalServerErrorException(
        'Failed to generate design specification',
      );
    }
  }

  private validateSpecification(spec: DesignSpec) {
    if (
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
      spec.dimensions.width <= 0 ||
      spec.dimensions.height <= 0
    ) {
      throw new Error('Invalid design dimensions');
    }
  }
}
