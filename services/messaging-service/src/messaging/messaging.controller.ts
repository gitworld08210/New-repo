import { Controller, Post, Get, Param, Body, Query } from '@nestjs/common';
import { MessagingService } from './messaging.service';

@Controller('conversations')
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  @Post()
  async createConversation(@Body() body: { participantIds: string[]; type?: 'direct' | 'group'; name?: string }) {
    return this.messagingService.createConversation(body.participantIds, body.type || 'direct', body.name);
  }

  @Get()
  async getConversations(@Query('userId') userId: string) {
    return this.messagingService.getUserConversations(userId);
  }

  @Get(':id/messages')
  async getMessages(
    @Param('id') conversationId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string
  ) {
    return this.messagingService.getMessages(conversationId, Number(limit) || 50, cursor);
  }

  @Post(':id/messages')
  async sendMessage(
    @Param('id') conversationId: string,
    @Body() body: { senderId: string; content: string; encryptedContent?: string }
  ) {
    return this.messagingService.sendMessage(conversationId, body.senderId, body.content, body.encryptedContent);
  }
}
