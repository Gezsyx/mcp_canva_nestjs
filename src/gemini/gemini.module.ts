
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { GeminiController } from './gemini.controller.js';
import { GeminiService } from './gemini.service.js';

@Module({
  imports: [ConfigModule],
  controllers: [GeminiController],
  providers: [GeminiService],
  exports: [GeminiService],
})
export class GeminiModule {}
