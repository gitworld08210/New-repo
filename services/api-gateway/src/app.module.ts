import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { GatewayModule } from './gateway/gateway.module';
import { RateLimiterMiddleware } from './gateway/rate-limiter.middleware';
import { AuthMiddleware } from './gateway/auth.middleware';

@Module({
  imports: [GatewayModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RateLimiterMiddleware).forRoutes('*');
    consumer.apply(AuthMiddleware).forRoutes('*');
  }
}
