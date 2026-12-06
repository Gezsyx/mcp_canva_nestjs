import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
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
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;

  private readonly authorizeUrl = 'https://www.canva.com/api/oauth/authorize';

  // Mengikuti metadata authorization server MCP Canva
  private readonly tokenUrl = 'https://api.canva.com/auth/v1/oauth/token';

  private readonly mcpResource = 'https://api.canva.com/connect/v1/mcp';

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.clientId = config.getOrThrow('CANVA_CLIENT_ID');
    this.clientSecret = config.getOrThrow('CANVA_CLIENT_SECRET');
    this.redirectUri = config.getOrThrow('CANVA_REDIRECT_URI');
  }

  private generatePKCE() {
    const verifier = randomBytes(32).toString('base64url');

    const challenge = createHash('sha256').update(verifier).digest('base64url');

    return { verifier, challenge };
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

    const response = await axios.post<CanvaTokenResponse>(
      this.tokenUrl,
      new URLSearchParams(data).toString(),
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 30000,
      },
    );

    return response.data;
  }

  // =========================================
  // EXCHANGE AUTHORIZATION CODE
  // =========================================

  async exchangeToken(code: string, state: string) {
    const session = await this.prisma.oAuthState.findUnique({
      where: { state },
    });

    if (!session || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired OAuth state');
    }

    if (!session.userId) {
      throw new UnauthorizedException(
        'OAuth state is not associated with a user',
      );
    }

    // Pastikan state hanya dapat digunakan sekali.
    await this.prisma.oAuthState.delete({
      where: { state },
    });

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
        console.error('Canva OAuth error:', error.response?.data);
      }

      throw new UnauthorizedException('Canva token exchange failed');
    }

    const encryptedAccessToken = TokenEncryption.encrypt(token.access_token);

    const encryptedRefreshToken = token.refresh_token
      ? TokenEncryption.encrypt(token.refresh_token)
      : null;

    const expiresAt = new Date(Date.now() + token.expires_in * 1000);

    // Simpan koneksi berdasarkan userId.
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
      return this.refreshAccessToken(userId, connection.refreshTokenEncrypted);
    }

    return TokenEncryption.decrypt(connection.accessTokenEncrypted);
  }

  // =========================================
  // REFRESH TOKEN BY USER
  // =========================================

  private async refreshAccessToken(
    userId: string,
    encryptedRefreshToken: string | null,
  ): Promise<string> {
    if (!encryptedRefreshToken) {
      throw new UnauthorizedException(
        'Canva refresh token unavailable. Reconnect Canva.',
      );
    }

    try {
      const refreshToken = TokenEncryption.decrypt(encryptedRefreshToken);

      const token = await this.requestToken({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        resource: this.mcpResource,
      });

      const encryptedAccessToken = TokenEncryption.encrypt(token.access_token);

      const encryptedNewRefreshToken = token.refresh_token
        ? TokenEncryption.encrypt(token.refresh_token)
        : encryptedRefreshToken;

      await this.prisma.canvaConnection.update({
        where: { userId },
        data: {
          accessTokenEncrypted: encryptedAccessToken,
          refreshTokenEncrypted: encryptedNewRefreshToken,
          expiresAt: new Date(Date.now() + token.expires_in * 1000),
          scope: token.scope ?? undefined,
        },
      });

      return token.access_token;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error('Canva refresh error:', error.response?.data);

        throw new UnauthorizedException(
          'Canva token refresh failed. Reconnect Canva.',
        );
      }

      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new InternalServerErrorException('Unable to refresh Canva token');
    }
  }

  // =========================================
  // CONNECTION STATUS BY USER
  // =========================================

  async getConnectionStatus(userId: string) {
    const connection = await this.prisma.canvaConnection.findUnique({
      where: { userId },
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
    await this.prisma.canvaConnection.deleteMany({
      where: { userId },
    });

    return {
      success: true,
      message: 'Canva account disconnected',
    };
  }
}
