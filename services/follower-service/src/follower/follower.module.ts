import { Module } from '@nestjs/common';
import { FollowerController } from './follower.controller';
import { FollowerService } from './follower.service';
import { CountersService } from './counters.service';

@Module({
  controllers: [FollowerController],
  providers: [FollowerService, CountersService],
  exports: [FollowerService, CountersService],
})
export class FollowerModule {}
