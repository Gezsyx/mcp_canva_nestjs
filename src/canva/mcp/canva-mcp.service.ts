import {
  Injectable,
  Logger,
  BadGatewayException,
  GatewayTimeoutException,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';

import { TooManyRequestsException } from '../../common/exception/too-many-requests.exception.js';

import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

@Injectable()
export class CanvaMcpService {
  private readonly logger = new Logger(CanvaMcpService.name);

  constructor(private readonly config: ConfigService) {}

  private handleMcpError(error: unknown) {
    const err = error as {
      status?: number;
      statusCode?: number;
      code?: string;
    };

    const status = Number(
      err?.status ?? err?.statusCode ?? (err as any)?.response?.status,
    );
    const code = err?.code;

    if (status === 401 || status === 403) {
      return new UnauthorizedException(
        'Autentikasi Canva gagal. Silakan hubungkan kembali akun Canva.',
      );
    }

    if (status === 429) {
      return new TooManyRequestsException(
        'Batas penggunaan Canva tercapai. Coba kembali nanti.',
      );
    }

    if (
      status === 408 ||
      status === 504 ||
      code === 'ETIMEDOUT' ||
      code === 'ESOCKETTIMEDOUT'
    ) {
      return new GatewayTimeoutException(
        'Canva MCP tidak merespons dalam batas waktu yang tersedia.',
      );
    }

    if (
      code === 'ECONNRESET' ||
      code === 'ECONNREFUSED' ||
      code === 'ENOTFOUND' ||
      status >= 500
    ) {
      return new ServiceUnavailableException(
        'Layanan Canva MCP sedang tidak tersedia.',
      );
    }

    return new BadGatewayException(
      'Terjadi kesalahan ketika berkomunikasi dengan Canva MCP.',
    );
  }

  private async withClient<T>(
    accessToken: string,
    operation: (client: Client) => Promise<T>,
  ): Promise<T> {
    const url = this.config.getOrThrow<string>('CANVA_MCP_URL');

    const client = new Client({
      name: 'ai-canva-generator',
      version: '1.0.0',
    });

    const transport = new StreamableHTTPClientTransport(new URL(url), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    });

    try {
      await client.connect(transport);

      return await operation(client);
    } catch (error) {
      const err = error as {
        name?: string;
        message?: string;
        code?: string | number;
        status?: number;
        statusCode?: number;
        cause?: unknown;
        response?: {
          status?: number;
          data?: unknown;
        };
      };

      this.logger.error(
        'Canva MCP request failed.',
        error instanceof Error ? error.stack : undefined,
        CanvaMcpService.name,
      );

      this.logger.error(
        JSON.stringify({
          name: err?.name,
          message: err?.message,
          code: err?.code,
          status: err?.status,
          statusCode: err?.statusCode,
          responseStatus: err?.response?.status,
          responseData: err?.response?.data,
          cause: err?.cause instanceof Error ? err.cause.message : err?.cause,
        }),
        undefined,
        CanvaMcpService.name,
      );

      throw this.handleMcpError(error);
    } finally {
      try {
        await client.close();
      } catch {
        this.logger.warn('Canva MCP client close failed.');
      }
    }
  }

  async listTools(accessToken: string) {
    return this.withClient(accessToken, async (client) => {
      const response = await client.listTools();

      this.logger.log(
        `Berhasil membaca ${response.tools.length} Canva MCP tools`,
      );

      return response.tools;
    });
  }

  async executeTool(
    accessToken: string,
    toolName: string,
    args: Record<string, unknown>,
  ) {
    return this.withClient(accessToken, async (client) => {
      const response = await client.callTool({
        name: toolName,
        arguments: args,
      });

      if (response.isError) {
        const content = response.content as Array<{
          type: string;
          text?: string;
        }>;

        const errorDetails = content
          .filter((item) => item.type === 'text')
          .map((item) => item.text)
          .filter(Boolean)
          .join('\n');

        this.logger.error(
          `Canva MCP tool "${toolName}" returned an error: ${
            errorDetails.slice(0, 2000) || 'No error details'
          }`,
        );
      }

      return response;
    });
  }
}
