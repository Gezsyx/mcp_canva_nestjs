
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { PrismaModule } from './prisma/prisma.module.js';
import { CanvaModule } from './canva/canva.module.js';
import { AuthModule } from './auth/auth.module.js';
import { GeminiModule } from './gemini/gemini.module.js';
import { GeneratorModule } from './generator/generator.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    PrismaModule,
    CanvaModule,
    AuthModule,
    GeminiModule,
    GeneratorModule,
  ],
})
export class AppModule {}
