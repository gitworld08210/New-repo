import { Module } from '@nestjs/common';
import { ReelsController } from './reels.controller';
import { ReelsService } from './reels.service';
import { TranscodingService } from './transcoding.service';

@Module({
  controllers: [ReelsController],
  providers: [ReelsService, TranscodingService],
  exports: [ReelsService],
})
export class ReelsModule {}
