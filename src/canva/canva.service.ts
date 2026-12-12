
import { Injectable } from '@nestjs/common';
import { CanvaMcpService } from './mcp/canva-mcp.service.js';
import { OAuthService } from './oauth/oauth.service.js';

@Injectable()
export class CanvaService {
  constructor(
    private readonly mcp: CanvaMcpService,
    private readonly oauth: OAuthService,
  ) {}

  async getTools(userId: string) {
    const token = await this.oauth.getAccessToken(userId);

    return this.mcp.listTools(token);
  }

  async execute(
    userId: string,
    toolName: string,
    args: Record<string, unknown>,
  ) {
    const token = await this.oauth.getAccessToken(userId);

    return this.mcp.executeTool(
      token,
      toolName,
      args,
    );
  }

  
}
