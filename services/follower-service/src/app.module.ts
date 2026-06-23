import { Module } from '@nestjs/common';
import { FollowerModule } from './follower/follower.module';

@Module({
  imports: [FollowerModule],
})
export class AppModule {}
