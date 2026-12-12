import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
  BadGatewayException,
  Logger,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TokenEncryption } from '../../common/utils/token-encryption.js';

import axios from 'axios';

import { createHash, randomBytes } from 'crypto';

interface CanvaTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  scope?: string;
}

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);

  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;

  private readonly authorizeUrl = 'https://www.canva.com/api/oauth/authorize';

  private readonly tokenUrl = 'https://api.canva.com/auth/v1/oauth/token';

  private readonly mcpResource = 'https://api.canva.com/connect/v1/mcp';

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.clientId = config.getOrThrow<string>('CANVA_CLIENT_ID');
    this.clientSecret = config.getOrThrow<string>('CANVA_CLIENT_SECRET');
    this.redirectUri = config.getOrThrow<string>('CANVA_REDIRECT_URI');
  }

  // =========================================
  // PKCE
  // =========================================

  private generatePKCE() {
    const verifier = randomBytes(32).toString('base64url');

    const challenge = createHash('sha256').update(verifier).digest('base64url');

    return { verifier, challenge };
  }

  // =========================================
  // VALIDATE TOKEN RESPONSE
  // =========================================

  private validateTokenResponse(token: CanvaTokenResponse): CanvaTokenResponse {
    if (
      !token ||
      typeof token.access_token !== 'string' ||
      !token.access_token.trim() ||
      typeof token.expires_in !== 'number' ||
      !Number.isFinite(token.expires_in) ||
      token.expires_in <= 0 ||
      typeof token.token_type !== 'string' ||
      token.token_type.toLowerCase() !== 'bearer'
    ) {
      throw new BadGatewayException(
        'Invalid token response received from Canva',
      );
    }

    if (
      token.refresh_token !== undefined &&
      (typeof token.refresh_token !== 'string' || !token.refresh_token.trim())
    ) {
      throw new BadGatewayException(
        'Invalid refresh token received from Canva',
      );
    }

    return token;
  }

  // =========================================
  // CREATE AUTHORIZATION URL
  // =========================================

  async createAuthorizationUrl(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const state = randomBytes(32).toString('hex');

    const { verifier, challenge } = this.generatePKCE();

    // Hapus OAuth state yang sudah kedaluwarsa.
    await this.prisma.oAuthState.deleteMany({
      where: {
        expiresAt: {
          lte: new Date(),
        },
      },
    });

    await this.prisma.oAuthState.create({
      data: {
        state,
        verifier,
        userId,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });

    const params = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'code',
      redirect_uri: this.redirectUri,

      scope: [
        'profile:read',
        'design:meta:read',
        'design:content:read',
        'design:content:write',
      ].join(' '),

      resource: this.mcpResource,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });

    return {
      url: `${this.authorizeUrl}?${params.toString()}`,
    };
  }

  // =========================================
  // TOKEN REQUEST
  // =========================================

  private async requestToken(
    data: Record<string, string>,
  ): Promise<CanvaTokenResponse> {
    const credentials = Buffer.from(
      `${this.clientId}:${this.clientSecret}`,
    ).toString('base64');

    try {
      const response = await axios.post<CanvaTokenResponse>(
        this.tokenUrl,
        new URLSearchParams(data).toString(),
        {
          headers: {
            Authorization: `Basic ${credentials}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 30000,
          maxRedirects: 0,
        },
      );

      return this.validateTokenResponse(response.data);
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }

      if (axios.isAxiosError(error)) {
        // Jangan mencatat response body atau token dari Canva.
        this.logger.warn(
          `Canva token endpoint failed. HTTP status: ${
            error.response?.status ?? 'unavailable'
          }`,
        );

        throw error;
      }

      throw error;
    }
  }

  // =========================================
  // EXCHANGE AUTHORIZATION CODE
  // =========================================

  async exchangeToken(code: string, state: string) {
    if (
      typeof code !== 'string' ||
      typeof state !== 'string' ||
      !code.trim() ||
      !state.trim() ||
      code.length > 4096 ||
      state.length !== 64 ||
      !/^[a-f0-9]{64}$/i.test(state)
    ) {
      throw new UnauthorizedException('Invalid OAuth callback parameters');
    }

    // Lanjutkan kode exchangeToken() yang sudah ada.

    const session = await this.prisma.oAuthState.findUnique({
      where: { state },
    });

    if (!session || !session.userId) {
      throw new UnauthorizedException('Invalid OAuth state');
    }

    const now = new Date();

    // Atomic state consumption:
    // Hanya satu request yang dapat menghapus state valid.
    const consumed = await this.prisma.oAuthState.deleteMany({
      where: {
        state,
        userId: session.userId,
        expiresAt: {
          gt: now,
        },
      },
    });

    if (consumed.count !== 1) {
      throw new UnauthorizedException(
        'OAuth state is invalid, expired, or already used',
      );
    }

    let token: CanvaTokenResponse;

    try {
      token = await this.requestToken({
        grant_type: 'authorization_code',
        code,
        code_verifier: session.verifier,
        redirect_uri: this.redirectUri,
        resource: this.mcpResource,
      });
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;

        if (status === 400 || status === 401) {
          throw new UnauthorizedException(
            'Canva authorization code is invalid or expired',
          );
        }

        throw new BadGatewayException(
          'Unable to exchange authorization code with Canva',
        );
      }

      if (
        error instanceof BadGatewayException ||
        error instanceof UnauthorizedException
      ) {
        throw error;
      }

      throw new InternalServerErrorException('Canva authorization failed');
    }

    const encryptedAccessToken = TokenEncryption.encrypt(token.access_token);

    const encryptedRefreshToken = token.refresh_token
      ? TokenEncryption.encrypt(token.refresh_token)
      : null;

    const expiresAt = new Date(Date.now() + token.expires_in * 1000);

    try {
      await this.prisma.canvaConnection.upsert({
        where: {
          userId: session.userId,
        },
        create: {
          userId: session.userId,
          accessTokenEncrypted: encryptedAccessToken,
          refreshTokenEncrypted: encryptedRefreshToken,
          expiresAt,
          scope: token.scope,
        },
        update: {
          accessTokenEncrypted: encryptedAccessToken,
          refreshTokenEncrypted: encryptedRefreshToken,
          expiresAt,
          scope: token.scope,
        },
      });
    } catch {
      this.logger.error('Failed to persist Canva connection');

      throw new InternalServerErrorException('Unable to save Canva connection');
    }

    return {
      success: true,
      message: 'Canva account connected successfully',
      expiresIn: token.expires_in,
      scope: token.scope,
    };
  }

  // =========================================
  // GET ACCESS TOKEN BY USER
  // =========================================

  async getAccessToken(userId: string): Promise<string> {
    const connection = await this.prisma.canvaConnection.findUnique({
      where: { userId },
    });

    if (!connection) {
      throw new UnauthorizedException('Canva account is not connected');
    }

    // Refresh 60 detik sebelum token kedaluwarsa.
    if (connection.expiresAt.getTime() <= Date.now() + 60_000) {
      return this.refreshAccessToken(userId);
    }

    try {
      return TokenEncryption.decrypt(connection.accessTokenEncrypted);
    } catch {
      this.logger.error(
        `Unable to decrypt Canva access token for user ${userId}`,
      );

      throw new InternalServerErrorException('Unable to read Canva connection');
    }
  }

  // =========================================
  // REFRESH TOKEN BY USER
  // =========================================

  private async refreshAccessToken(userId: string): Promise<string> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          // PostgreSQL row-level lock.
          // Request refresh lain untuk user yang sama
          // harus menunggu transaksi ini selesai.
          await tx.$queryRaw`
            SELECT "userId"
            FROM "CanvaConnection"
            WHERE "userId" = ${userId}
            FOR UPDATE
          `;

          // Baca ulang koneksi setelah memperoleh lock.
          const connection = await tx.canvaConnection.findUnique({
            where: { userId },
          });

          if (!connection) {
            throw new UnauthorizedException('Canva account is not connected');
          }

          // Mungkin request sebelumnya sudah berhasil refresh.
          // Tidak perlu melakukan refresh ulang.
          if (connection.expiresAt.getTime() > Date.now() + 60_000) {
            return TokenEncryption.decrypt(connection.accessTokenEncrypted);
          }

          if (!connection.refreshTokenEncrypted) {
            throw new UnauthorizedException(
              'Canva refresh token unavailable. Reconnect Canva.',
            );
          }

          const refreshToken = TokenEncryption.decrypt(
            connection.refreshTokenEncrypted,
          );

          let token: CanvaTokenResponse;

          try {
            token = await this.requestToken({
              grant_type: 'refresh_token',
              refresh_token: refreshToken,
              resource: this.mcpResource,
            });
          } catch (error) {
            if (axios.isAxiosError(error)) {
              const status = error.response?.status;

              if (status === 400 || status === 401) {
                throw new UnauthorizedException(
                  'Canva refresh token is invalid. Reconnect Canva.',
                );
              }

              throw new BadGatewayException(
                'Canva token refresh temporarily failed',
              );
            }

            throw error;
          }

          const encryptedAccessToken = TokenEncryption.encrypt(
            token.access_token,
          );

          // Pertahankan refresh token lama jika Canva
          // tidak memberikan refresh token baru.
          const encryptedRefreshToken = token.refresh_token
            ? TokenEncryption.encrypt(token.refresh_token)
            : connection.refreshTokenEncrypted;

          await tx.canvaConnection.update({
            where: { userId },
            data: {
              accessTokenEncrypted: encryptedAccessToken,
              refreshTokenEncrypted: encryptedRefreshToken,
              expiresAt: new Date(Date.now() + token.expires_in * 1000),
              scope: token.scope ?? undefined,
            },
          });

          return token.access_token;
        },
        {
          maxWait: 5000,
          timeout: 40000,
        },
      );
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadGatewayException
      ) {
        throw error;
      }

      this.logger.error(`Canva token refresh failed for user ${userId}`);

      throw new InternalServerErrorException('Unable to refresh Canva token');
    }
  }

  // =========================================
  // CONNECTION STATUS BY USER
  // =========================================

  async getConnectionStatus(userId: string) {
    const connection = await this.prisma.canvaConnection.findUnique({
      where: { userId },
      select: {
        expiresAt: true,
        scope: true,
      },
    });

    return {
      connected: !!connection,
      expiresAt: connection?.expiresAt ?? null,
      scope: connection?.scope ?? null,
    };
  }

  // =========================================
  // DISCONNECT BY USER
  // =========================================

  async disconnect(userId: string) {
    await this.prisma.$transaction([
      // Batalkan OAuth flow yang masih berjalan.
      this.prisma.oAuthState.deleteMany({
        where: { userId },
      }),

      // Hapus koneksi Canva milik pengguna.
      this.prisma.canvaConnection.deleteMany({
        where: { userId },
      }),
    ]);

    return {
      success: true,
      message: 'Canva account disconnected',
    };
  }
}
