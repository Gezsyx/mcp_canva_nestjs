import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import axios from 'axios';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { OAuthController } from '../src/canva/oauth/oauth.controller.js';
import { OAuthService } from '../src/canva/oauth/oauth.service.js';
import { TokenEncryption } from '../src/common/utils/token-encryption.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Canva OAuth callback (e2e)', () => {
  let app: INestApplication<App>;
  const prisma = {
    oAuthState: {
      findUnique: vi.fn(),
      deleteMany: vi.fn(),
    },
    canvaConnection: {
      upsert: vi.fn(),
    },
  };
  const validState = 'a'.repeat(64);

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleFixture = await Test.createTestingModule({
      controllers: [OAuthController],
      providers: [
        OAuthService,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) => {
              const values: Record<string, string> = {
                CANVA_CLIENT_ID: 'test-client-id',
                CANVA_CLIENT_SECRET: 'test-client-secret',
                CANVA_REDIRECT_URI: 'http://localhost/canva/oauth/callback',
              };

              return values[key];
            },
          },
        },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    vi.restoreAllMocks();
  });

  it('returns HTTP 401 when code is missing', async () => {
    await request(app.getHttpServer())
      .get('/canva/oauth/callback')
      .query({ state: validState })
      .expect(401);
  });

  it('returns HTTP 401 when state is missing', async () => {
    await request(app.getHttpServer())
      .get('/canva/oauth/callback')
      .query({ code: 'valid-code' })
      .expect(401);
  });

  it('returns HTTP 401 when state is not 64 hexadecimal characters', async () => {
    await request(app.getHttpServer())
      .get('/canva/oauth/callback')
      .query({ code: 'valid-code', state: 'not-a-valid-state' })
      .expect(401);
  });

  it('returns HTTP 401 when state is not registered', async () => {
    prisma.oAuthState.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/canva/oauth/callback')
      .query({ code: 'valid-code', state: validState })
      .expect(401);
  });

  it('returns HTTP 401 when state has expired', async () => {
    prisma.oAuthState.findUnique.mockResolvedValue({
      userId: 'user-1',
      verifier: 'pkce-verifier',
    });
    prisma.oAuthState.deleteMany.mockResolvedValue({ count: 0 });

    await request(app.getHttpServer())
      .get('/canva/oauth/callback')
      .query({ code: 'valid-code', state: validState })
      .expect(401);
  });

  it('returns HTTP 401 when state has already been used', async () => {
    prisma.oAuthState.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/canva/oauth/callback')
      .query({ code: 'valid-code', state: validState })
      .expect(401);
  });

  it('connects the Canva account when code and state are valid', async () => {
    prisma.oAuthState.findUnique.mockResolvedValue({
      userId: 'user-1',
      verifier: 'pkce-verifier',
    });
    prisma.oAuthState.deleteMany.mockResolvedValue({ count: 1 });
    prisma.canvaConnection.upsert.mockResolvedValue({});
    vi.spyOn(axios, 'post').mockResolvedValue({
      data: {
        access_token: 'canva-access-token',
        expires_in: 3600,
        token_type: 'Bearer',
        scope: 'profile:read',
      },
    } as never);
    vi.spyOn(TokenEncryption, 'encrypt').mockReturnValue('encrypted-token');

    await request(app.getHttpServer())
      .get('/canva/oauth/callback')
      .query({ code: 'valid-code', state: validState })
      .expect(200)
      .expect({
        success: true,
        message: 'Canva account connected successfully',
        expiresIn: 3600,
        scope: 'profile:read',
      });

    expect(prisma.canvaConnection.upsert).toHaveBeenCalledOnce();
  });
});
