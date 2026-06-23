import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  ResourceError,
  ResourceErrorCodes,
  BusinessLogicError,
  BusinessLogicErrorCodes,
} from '@social/shared';

type MessageState = 'sent' | 'delivered' | 'read';

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  encryptedContent?: string;
  state: MessageState;
  createdAt: Date;
}

interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name?: string;
  participantIds: string[];
  lastMessageAt?: Date;
  createdAt: Date;
}

const MAX_GROUP_SIZE = 256;

@Injectable()
export class MessagingService {
  private conversations: Map<string, Conversation> = new Map();
  private messages: Map<string, Message[]> = new Map();

  async createConversation(
    participantIds: string[],
    type: 'direct' | 'group' = 'direct',
    name?: string
  ) {
    if (type === 'group' && participantIds.length > MAX_GROUP_SIZE) {
      throw new BusinessLogicError(
        BusinessLogicErrorCodes.MAXIMUM_LIMIT_REACHED,
        `Group conversations are limited to ${MAX_GROUP_SIZE} participants`
      );
    }

    if (type === 'direct' && participantIds.length !== 2) {
      throw new BusinessLogicError(
        BusinessLogicErrorCodes.INVALID_ACTION,
        'Direct conversations require exactly 2 participants'
      );
    }

    const conversation: Conversation = {
      id: randomUUID(),
      type,
      name,
      participantIds,
      createdAt: new Date(),
    };

    this.conversations.set(conversation.id, conversation);
    this.messages.set(conversation.id, []);

    return conversation;
  }

  async getUserConversations(userId: string) {
    const userConversations: Conversation[] = [];
    for (const conv of this.conversations.values()) {
      if (conv.participantIds.includes(userId)) {
        userConversations.push(conv);
      }
    }
    return userConversations.sort(
      (a, b) => (b.lastMessageAt?.getTime() || 0) - (a.lastMessageAt?.getTime() || 0)
    );
  }

  async getMessages(conversationId: string, limit: number = 50, cursor?: string) {
    const conv = this.conversations.get(conversationId);
    if (!conv) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Conversation not found');
    }

    const msgs = this.messages.get(conversationId) || [];
    return {
      data: msgs.slice(-limit),
      pagination: { hasNext: msgs.length > limit },
    };
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    content: string,
    encryptedContent?: string
  ) {
    const conv = this.conversations.get(conversationId);
    if (!conv) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Conversation not found');
    }

    if (!conv.participantIds.includes(senderId)) {
      throw new BusinessLogicError(
        BusinessLogicErrorCodes.INVALID_ACTION,
        'User is not a participant in this conversation'
      );
    }

    const message: Message = {
      id: randomUUID(),
      conversationId,
      senderId,
      content,
      encryptedContent,
      state: 'sent',
      createdAt: new Date(),
    };

    const msgs = this.messages.get(conversationId) || [];
    msgs.push(message);
    this.messages.set(conversationId, msgs);

    conv.lastMessageAt = new Date();

    return message;
  }

  async updateMessageState(messageId: string, conversationId: string, state: MessageState) {
    const msgs = this.messages.get(conversationId) || [];
    const msg = msgs.find((m) => m.id === messageId);
    if (msg) {
      msg.state = state;
    }
  }
}
