/**
 * WebSocket authentication via JWT in connection params.
 * Validates the token and returns user info.
 */
export interface WsUser {
  userId: string;
  type: string;
}

export function authenticateWs(token: string): WsUser | null {
  try {
    // Decode JWT payload (in production, verify signature with public key)
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());

    if (!payload.sub) return null;

    // Check expiration
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;

    return { userId: payload.sub, type: payload.type || 'access' };
  } catch {
    return null;
  }
}
