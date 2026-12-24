import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const config = app.get(ConfigService);

  const port = config.getOrThrow<number>('PORT');
  const frontendUrl = config.get<string>('FRONTEND_URL');

  const frontendOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://localhost:5000',
  ];
  
  app.setGlobalPrefix('api');


  app.enableCors({
    origin: frontendOrigins,
    credentials: true,
  });

  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('AI Canva Generator API')
    .setDescription('REST API for Canva MCP integration')
    .setVersion('1.0')
    .addTag('Canva')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);

  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port);
}

bootstrap();
