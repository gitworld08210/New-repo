/**
 * Online/offline status and last seen tracking.
 * In production, backs to Redis for cross-instance visibility.
 */
export class PresenceService {
  private onlineUsers: Map<string, { since: Date }> = new Map();
  private lastSeen: Map<string, Date> = new Map();

  setOnline(userId: string): void {
    this.onlineUsers.set(userId, { since: new Date() });
  }

  setOffline(userId: string): void {
    this.onlineUsers.delete(userId);
    this.lastSeen.set(userId, new Date());
  }

  isOnline(userId: string): boolean {
    return this.onlineUsers.has(userId);
  }

  getLastSeen(userId: string): Date | null {
    return this.lastSeen.get(userId) || null;
  }

  getOnlineUsers(): string[] {
    return Array.from(this.onlineUsers.keys());
  }

  getOnlineCount(): number {
    return this.onlineUsers.size;
  }
}
