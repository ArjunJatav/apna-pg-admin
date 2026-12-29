import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';

async function start(): Promise<void> {
  // The raw body is needed to check Razorpay's webhook signature.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  setupApp(app);
  app.enableShutdownHooks();

  const docs = new DocumentBuilder()
    .setTitle('Apna PG API')
    .setDescription('REST API for the Apna PG app, the owner panel and the super admin panel')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, docs));

  const port = Number(process.env.PORT) || 4100;
  await app.listen(port);
  new Logger('Apna PG').log(`API http://localhost:${port}/v1, docs http://localhost:${port}/docs`);
}

void start();
