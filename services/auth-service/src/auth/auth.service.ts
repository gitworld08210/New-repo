import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import {
  AuthenticationError,
  AuthenticationErrorCodes,
  ValidationError,
  ValidationErrorCodes,
} from '@social/shared';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const BCRYPT_ROUNDS = 12;

interface UserRecord {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  isVerified: boolean;
  createdAt: Date;
}

interface RefreshTokenRecord {
  token: string;
  userId: string;
  expiresAt: Date;
  revoked: boolean;
}

@Injectable()
export class AuthService {
  // In-memory store for demonstration; replace with DB repository in production
  private users: Map<string, UserRecord> = new Map();
  private refreshTokens: Map<string, RefreshTokenRecord> = new Map();
  private verificationTokens: Map<string, string> = new Map(); // token -> userId

  constructor(private readonly jwtService: JwtService) {}

  async register(dto: RegisterDto) {
    // Check for existing user
    for (const user of this.users.values()) {
      if (user.email === dto.email) {
        throw new ValidationError(ValidationErrorCodes.INVALID_EMAIL, 'Email already in use');
      }
      if (user.username === dto.username) {
        throw new ValidationError(ValidationErrorCodes.INVALID_USERNAME, 'Username already taken');
      }
    }

    // Hash password with bcrypt 12 rounds
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const userId = randomUUID();

    const user: UserRecord = {
      id: userId,
      email: dto.email,
      username: dto.username,
      passwordHash,
      isVerified: false,
      createdAt: new Date(),
    };

    this.users.set(userId, user);

    // Generate verification token
    const verificationToken = randomUUID();
    this.verificationTokens.set(verificationToken, userId);

    // Generate tokens
    const tokens = await this.generateTokens(userId);

    return {
      userId,
      ...tokens,
      verificationToken,
    };
  }

  async login(dto: LoginDto) {
    // Find user by email
    let foundUser: UserRecord | undefined;
    for (const user of this.users.values()) {
      if (user.email === dto.email) {
        foundUser = user;
        break;
      }
    }

    if (!foundUser) {
      throw new AuthenticationError(
        AuthenticationErrorCodes.INVALID_CREDENTIALS,
        'Invalid email or password'
      );
    }

    // Verify password
    const isValid = await bcrypt.compare(dto.password, foundUser.passwordHash);
    if (!isValid) {
      throw new AuthenticationError(
        AuthenticationErrorCodes.INVALID_CREDENTIALS,
        'Invalid email or password'
      );
    }

    const tokens = await this.generateTokens(foundUser.id);
    return { userId: foundUser.id, ...tokens };
  }

  async refreshToken(refreshToken: string) {
    const record = this.refreshTokens.get(refreshToken);

    if (!record || record.revoked || record.expiresAt < new Date()) {
      throw new AuthenticationError(
        AuthenticationErrorCodes.INVALID_TOKEN,
        'Invalid or expired refresh token'
      );
    }

    // Revoke old token
    record.revoked = true;

    // Issue new tokens
    const tokens = await this.generateTokens(record.userId);
    return tokens;
  }

  async logout(refreshToken: string) {
    const record = this.refreshTokens.get(refreshToken);
    if (record) {
      record.revoked = true;
    }
    return { success: true };
  }

  async verifyEmail(token: string) {
    const userId = this.verificationTokens.get(token);
    if (!userId) {
      throw new AuthenticationError(
        AuthenticationErrorCodes.INVALID_TOKEN,
        'Invalid verification token'
      );
    }

    const user = this.users.get(userId);
    if (user) {
      user.isVerified = true;
    }

    this.verificationTokens.delete(token);
    return { success: true, verified: true };
  }

  private async generateTokens(userId: string) {
    const payload = { sub: userId, type: 'access' };
    const accessToken = this.jwtService.sign(payload);

    const refreshToken = randomUUID();
    const refreshTTL = Number(process.env.JWT_REFRESH_TOKEN_TTL || 2592000);

    this.refreshTokens.set(refreshToken, {
      token: refreshToken,
      userId,
      expiresAt: new Date(Date.now() + refreshTTL * 1000),
      revoked: false,
    });

    return { accessToken, refreshToken };
  }
}
