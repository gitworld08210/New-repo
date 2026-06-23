import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { ConnectionManager } from './connection-manager';
import { PresenceService } from './presence.service';
import { authenticateWs } from './auth';

/**
 * WebSocket server using ws library with Redis pub/sub for horizontal scaling.
 */
export class WsGateway {
  private wss: WebSocketServer | null = null;
  private readonly port: number;
  private readonly connectionManager: ConnectionManager;
  private readonly presenceService: PresenceService;

  constructor(port: number) {
    this.port = port;
    this.connectionManager = new ConnectionManager();
    this.presenceService = new PresenceService();
  }

  start(): void {
    this.wss = new WebSocketServer({ port: this.port });

    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      this.handleConnection(ws, req);
    });
  }

  private async handleConnection(ws: WebSocket, req: IncomingMessage): Promise<void> {
    // Authenticate via query params or headers
    const url = new URL(req.url || '', `ws://localhost:${this.port}`);
    const token = url.searchParams.get('token');

    if (!token) {
      ws.close(4001, 'Authentication required');
      return;
    }

    const user = authenticateWs(token);
    if (!user) {
      ws.close(4001, 'Invalid token');
      return;
    }

    // Register connection
    this.connectionManager.addConnection(user.userId, ws);
    this.presenceService.setOnline(user.userId);

    // Handle messages
    ws.on('message', (data) => {
      this.handleMessage(user.userId, data.toString());
    });

    // Handle disconnect
    ws.on('close', () => {
      this.connectionManager.removeConnection(user.userId, ws);
      if (!this.connectionManager.hasConnections(user.userId)) {
        this.presenceService.setOffline(user.userId);
      }
    });

    // Setup heartbeat
    this.connectionManager.setupHeartbeat(user.userId, ws);
  }

  private handleMessage(userId: string, data: string): void {
    try {
      const message = JSON.parse(data);
      // Route message based on type
      switch (message.type) {
        case 'ping':
          this.connectionManager.sendToUser(userId, JSON.stringify({ type: 'pong' }));
          break;
        case 'subscribe':
          // Subscribe to a channel (e.g., conversation, notifications)
          break;
        case 'unsubscribe':
          // Unsubscribe from a channel
          break;
        default:
          break;
      }
    } catch {
      // Invalid JSON - ignore
    }
  }

  /**
   * Send a message to a specific user (from external services via Redis pub/sub)
   */
  sendToUser(userId: string, message: string): void {
    this.connectionManager.sendToUser(userId, message);
  }

  stop(): void {
    this.connectionManager.disconnectAll();
    this.wss?.close();
  }
}
