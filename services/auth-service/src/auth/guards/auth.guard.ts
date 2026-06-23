import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthenticationError, AuthenticationErrorCodes } from '@social/shared';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError(
        AuthenticationErrorCodes.TOKEN_REQUIRED,
        'Authorization token required'
      );
    }

    const token = authHeader.substring(7);

    try {
      const payload = this.jwtService.verify(token);
      request.user = { userId: payload.sub, type: payload.type };
      return true;
    } catch {
      throw new AuthenticationError(
        AuthenticationErrorCodes.INVALID_TOKEN,
        'Invalid or expired token'
      );
    }
  }
}
