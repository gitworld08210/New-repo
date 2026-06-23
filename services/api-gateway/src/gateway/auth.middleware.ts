import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import * as crypto from 'crypto';

/**
 * JWT validation middleware for the API Gateway.
 * Validates the token structure and attaches user info to the request.
 * Public routes (auth endpoints) bypass validation.
 */
const PUBLIC_ROUTES = ['/auth/register', '/auth/login', '/auth/refresh', '/health'];

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    // Skip authentication for public routes
    const isPublic = PUBLIC_ROUTES.some((route) => req.path.startsWith(route));
    if (isPublic) {
      return next();
    }

    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: { code: 'TOKEN_REQUIRED', message: 'Authorization token required' },
      });
    }

    const token = authHeader.substring(7);

    try {
      // Decode JWT payload (verification is handled by individual services)
      const parts = token.split('.');
      if (parts.length !== 3) {
        throw new Error('Invalid token format');
      }

      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
      (req as any).user = { userId: payload.sub, type: payload.type };
      (req as any).correlationId = req.headers['x-correlation-id'] || crypto.randomUUID();

      next();
    } catch {
      return res.status(401).json({
        error: { code: 'INVALID_TOKEN', message: 'Invalid or expired token' },
      });
    }
  }
}
