import { Module } from '@nestjs/common';

import { CanvaController } from './canva.controller.js';
import { CanvaService } from './canva.service.js';
import { CanvaMcpService } from './mcp/canva-mcp.service.js';
import { OAuthController } from './oauth/oauth.controller.js';
import { OAuthService } from './oauth/oauth.service.js';

@Module({
  controllers: [
    CanvaController,
    OAuthController,
  ],
  providers: [
    CanvaService,
    CanvaMcpService,
    OAuthService,
  ],
  exports: [
    CanvaService,
    CanvaMcpService,
    OAuthService,
  ],
})
export class CanvaModule {}