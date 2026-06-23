import { Module } from '@nestjs/common';
import { MessagingController } from './messaging.controller';
import { MessagingService } from './messaging.service';
import { EncryptionService } from './encryption.service';

@Module({
  controllers: [MessagingController],
  providers: [MessagingService, EncryptionService],
  exports: [MessagingService],
})
export class MessagingModule {}
