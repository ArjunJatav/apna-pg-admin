import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { createAppValidationPipe } from './common/pipes/validation.pipe';
import { uploadsDir } from './uploads/uploads.util';

/** Everything the server and the end-to-end tests share. */
export function setupApp(app: NestExpressApplication): void {
  app.use(helmet());
  // Photos are shown by the web panel, which runs on another origin.
  app.useStaticAssets(uploadsDir(), {
    prefix: '/uploads/',
    index: false,
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  });
  app.setGlobalPrefix('v1');
  app.useGlobalPipes(createAppValidationPipe());
  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
  });
}
