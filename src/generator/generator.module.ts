
import { Module } from '@nestjs/common';

import { GeminiModule } from '../gemini/gemini.module.js';
import { CanvaModule } from '../canva/canva.module.js';

import { GeneratorController } from './generator.controller.js';
import { GeneratorService } from './generator.service.js';
import { CanvaDesignAdapterService } from './canva-design-adapter.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [
    GeminiModule,
    CanvaModule,
    PrismaModule,
  ],
  controllers: [
    GeneratorController,
  ],
  providers: [
    GeneratorService,
    CanvaDesignAdapterService,
  ],
})
export class GeneratorModule {}
