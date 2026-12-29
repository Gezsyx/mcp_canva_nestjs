import {
  BadGatewayException,
  GatewayTimeoutException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';

import { TooManyRequestsException } from '../common/exception/too-many-requests.exception.js';
import { GeminiService } from './gemini.service.js';

const validSpec = {
  title: 'Promo Kopi Spesial',
  designType: 'Poster',
  dimensions: { width: 1080, height: 1080, unit: 'px' },
  purpose: 'Promosi diskon',
  targetAudience: 'Anak muda',
  style: {
    theme: 'Modern Minimalist',
    mood: 'Warm',
    colorPalette: ['#3B2F2F', '#F5EFE6'],
    typography: { heading: 'Montserrat', body: 'Inter' },
  },
  layout: {
    description: 'Centered hero layout',
    alignment: 'center',
    structure: ['Header', 'Hero', 'CTA'],
  },
  elements: [],
  content: {
    headline: 'Diskon 20% Kopi Susu',
    subheadline: 'Hanya minggu ini',
    body: ['Nikmati kopi segar pilihan.'],
    callToAction: 'Pesan Sekarang',
  },
  visualDirection: 'Clean coffee photography',
};

describe('GeminiService (9Router)', () => {
  let service: GeminiService;

  const mockConfig = {
    getOrThrow: vi.fn((key: string) => {
      if (key === 'AI_BASE_URL') return 'http://localhost:20128/v1/';
      if (key === 'AI_API_KEY') return '9router-test-key';
      if (key === 'AI_MODEL') return 'wombocombo';
      throw new Error(`Unexpected key: ${key}`);
    }),
    get: vi.fn((key: string) => {
      if (key === 'AI_TIMEOUT_MS') return 60000;
      return undefined;
    }),
  } as unknown as ConfigService;

  beforeEach(() => {
    vi.restoreAllMocks();
    service = new GeminiService(mockConfig);
  });

  it('calls 9Router chat completions and returns parsed DesignSpec', async () => {
    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({
      data: {
        choices: [
          {
            message: {
              content: JSON.stringify(validSpec),
            },
          },
        ],
      },
    } as never);

    const result = await service.optimizePrompt({
      prompt: 'Poster promo kopi 20%',
      aspectRatio: '4:5',
      orientation: 'Portrait',
    });

    expect(postSpy).toHaveBeenCalledWith(
      'http://localhost:20128/v1/chat/completions',
      expect.objectContaining({
        model: 'wombocombo',
        temperature: 0.7,
        messages: expect.arrayContaining([
          expect.objectContaining({ role: 'system' }),
          expect.objectContaining({ role: 'user' }),
        ]),
      }),
      {
        headers: {
          Authorization: 'Bearer 9router-test-key',
          'Content-Type': 'application/json',
        },
        timeout: 60000,
      },
    );

    expect(result.title).toBe('Promo Kopi Spesial');
    expect(result.dimensions).toEqual({
      width: 1080,
      height: 1350,
      unit: 'px',
    });
  });

  it('extracts JSON wrapped in markdown code fences', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({
      data: {
        choices: [
          {
            message: {
              content: `\`\`\`json\n${JSON.stringify(validSpec)}\n\`\`\``,
            },
          },
        ],
      },
    } as never);

    const result = await service.optimizePrompt({
      prompt: 'Poster promo kopi',
    });

    expect(result.title).toBe('Promo Kopi Spesial');
  });

  it('maps 401 to UnauthorizedException', async () => {
    const err = new AxiosError('Unauthorized', undefined, undefined, undefined, {
      status: 401,
    } as never);
    vi.spyOn(axios, 'post').mockRejectedValue(err);

    await expect(
      service.optimizePrompt({ prompt: 'Poster' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('maps 429 to TooManyRequestsException', async () => {
    const err = new AxiosError('Too Many', undefined, undefined, undefined, {
      status: 429,
    } as never);
    vi.spyOn(axios, 'post').mockRejectedValue(err);

    await expect(
      service.optimizePrompt({ prompt: 'Poster' }),
    ).rejects.toThrow(TooManyRequestsException);
  });

  it('maps ECONNABORTED to GatewayTimeoutException', async () => {
    const err = new AxiosError('Timeout', 'ECONNABORTED');
    vi.spyOn(axios, 'post').mockRejectedValue(err);

    await expect(
      service.optimizePrompt({ prompt: 'Poster' }),
    ).rejects.toThrow(GatewayTimeoutException);
  });

  it('maps ECONNREFUSED to ServiceUnavailableException', async () => {
    const err = new AxiosError('Refused', 'ECONNREFUSED');
    vi.spyOn(axios, 'post').mockRejectedValue(err);

    await expect(
      service.optimizePrompt({ prompt: 'Poster' }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('throws BadGatewayException on invalid JSON', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({
      data: {
        choices: [{ message: { content: 'not valid json' } }],
      },
    } as never);

    await expect(
      service.optimizePrompt({ prompt: 'Poster' }),
    ).rejects.toThrow(BadGatewayException);
  });
});
