
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

@Injectable()
export class CanvaMcpService {
  private readonly logger = new Logger(CanvaMcpService.name);

  constructor(private readonly config: ConfigService) {}

  private async connect(accessToken: string) {
    const url = this.config.getOrThrow<string>('CANVA_MCP_URL');

    const client = new Client({
      name: 'ai-canva-generator',
      version: '1.0.0',
    });

    const transport = new StreamableHTTPClientTransport(
      new URL(url),
      {
        requestInit: {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      },
    );

    await client.connect(transport);

    return client;
  }

  async listTools(accessToken: string) {
    const client = await this.connect(accessToken);

    try {
      const response = await client.listTools();

      this.logger.log(
        `Berhasil membaca ${response.tools.length} Canva MCP tools`,
      );

      return response.tools;
    } finally {
      await client.close();
    }
  }

  async executeTool(
    accessToken: string,
    toolName: string,
    args: Record<string, unknown>,
  ) {
    const client = await this.connect(accessToken);

    try {
      return await client.callTool({
        name: toolName,
        arguments: args,
      });
    } finally {
      await client.close();
    }
  }
}
