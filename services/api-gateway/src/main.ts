import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { corsConfig } from './gateway/cors.config';

const PORT = Number(process.env.PORT ?? 3000);

export async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableCors(corsConfig);
  await app.listen(PORT);
  console.log(`api-gateway running on port ${PORT}`);
}

if (require.main === module) {
  void bootstrap();
}
