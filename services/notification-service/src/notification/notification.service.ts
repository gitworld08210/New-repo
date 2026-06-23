import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ResourceError, ResourceErrorCodes } from '@social/shared';

type NotificationType = 'follow' | 'like' | 'comment' | 'message' | 'mention' | 'repost';

interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  actorId: string;
  entityId: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
}

@Injectable()
export class NotificationService {
  private notifications: Map<string, Notification> = new Map();

  async createNotification(input: {
    userId: string;
    type: NotificationType;
    actorId: string;
    entityId: string;
    message: string;
  }): Promise<Notification> {
    const notification: Notification = {
      id: randomUUID(),
      userId: input.userId,
      type: input.type,
      actorId: input.actorId,
      entityId: input.entityId,
      message: input.message,
      isRead: false,
      createdAt: new Date(),
    };

    this.notifications.set(notification.id, notification);

    // In production: push via WebSocket to connected user
    return notification;
  }

  async getNotifications(userId: string, limit: number = 50, cursor?: string) {
    const userNotifications: Notification[] = [];
    for (const notif of this.notifications.values()) {
      if (notif.userId === userId) {
        userNotifications.push(notif);
      }
    }

    const sorted = userNotifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return {
      data: sorted.slice(0, limit),
      pagination: { hasNext: sorted.length > limit },
      unreadCount: sorted.filter((n) => !n.isRead).length,
    };
  }

  async markAsRead(id: string) {
    const notification = this.notifications.get(id);
    if (!notification) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Notification not found');
    }
    notification.isRead = true;
    return { success: true };
  }

  async markAllAsRead(userId: string) {
    for (const notif of this.notifications.values()) {
      if (notif.userId === userId) {
        notif.isRead = true;
      }
    }
    return { success: true };
  }
}
