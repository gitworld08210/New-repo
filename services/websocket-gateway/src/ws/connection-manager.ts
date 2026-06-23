import { WebSocket } from 'ws';

const HEARTBEAT_INTERVAL_MS = 30000; // 30 seconds
const HEARTBEAT_TIMEOUT_MS = 10000; // 10 seconds for pong response

/**
 * Track active WebSocket connections, heartbeat, and reconnection
 */
export class ConnectionManager {
  private connections: Map<string, Set<WebSocket>> = new Map();
  private heartbeatTimers: Map<WebSocket, NodeJS.Timeout> = new Map();

  addConnection(userId: string, ws: WebSocket): void {
    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }
    this.connections.get(userId)!.add(ws);
  }

  removeConnection(userId: string, ws: WebSocket): void {
    const userConnections = this.connections.get(userId);
    if (userConnections) {
      userConnections.delete(ws);
      if (userConnections.size === 0) {
        this.connections.delete(userId);
      }
    }
    this.clearHeartbeat(ws);
  }

  hasConnections(userId: string): boolean {
    const conns = this.connections.get(userId);
    return !!conns && conns.size > 0;
  }

  sendToUser(userId: string, message: string): void {
    const userConnections = this.connections.get(userId);
    if (userConnections) {
      for (const ws of userConnections) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(message);
        }
      }
    }
  }

  setupHeartbeat(userId: string, ws: WebSocket): void {
    const interval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();

        const timeout = setTimeout(() => {
          // No pong received - terminate
          ws.terminate();
          this.removeConnection(userId, ws);
        }, HEARTBEAT_TIMEOUT_MS);

        ws.once('pong', () => clearTimeout(timeout));
      }
    }, HEARTBEAT_INTERVAL_MS);

    this.heartbeatTimers.set(ws, interval);
  }

  private clearHeartbeat(ws: WebSocket): void {
    const timer = this.heartbeatTimers.get(ws);
    if (timer) {
      clearInterval(timer);
      this.heartbeatTimers.delete(ws);
    }
  }

  disconnectAll(): void {
    for (const [userId, conns] of this.connections) {
      for (const ws of conns) {
        this.clearHeartbeat(ws);
        ws.close(1001, 'Server shutting down');
      }
    }
    this.connections.clear();
  }

  getOnlineUserCount(): number {
    return this.connections.size;
  }
}
