
import { Module } from '@nestjs/common';

import { CanvaController } from './canva.controller.js';
import { CanvaService } from './canva.service.js';
import { CanvaMcpService } from './mcp/canva-mcp.service.js';
import { OAuthController } from './oauth/oauth.controller.js';
import { OAuthService } from './oauth/oauth.service.js';
import { CanvaAssetService } from './assets/canva-asset.service.js';

@Module({
  controllers: [
    CanvaController,
    OAuthController,
  ],
  providers: [
    CanvaService,
    CanvaMcpService,
    OAuthService,
    CanvaAssetService,
  ],
  exports: [
    CanvaService,
    CanvaMcpService,
    OAuthService,
    CanvaAssetService,
  ],
})
export class CanvaModule {}
