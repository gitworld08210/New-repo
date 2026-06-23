import { Injectable } from '@nestjs/common';
import { ResourceError, ResourceErrorCodes } from '@social/shared';
import { UpdateProfileDto } from './dto/update-profile.dto';

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  isPrivate: boolean;
  isVerified: boolean;
  createdAt: Date;
}

@Injectable()
export class UserService {
  // In-memory store for demonstration
  private users: Map<string, UserProfile> = new Map();

  async findById(id: string): Promise<UserProfile> {
    const user = this.users.get(id);
    if (!user) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'User not found');
    }
    return user;
  }

  async getProfile(id: string): Promise<UserProfile> {
    return this.findById(id);
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<UserProfile> {
    const user = this.users.get(id);
    if (!user) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'User not found');
    }

    const updated = { ...user, ...dto };
    this.users.set(id, updated);
    return updated;
  }

  async search(query: string, limit: number = 20): Promise<UserProfile[]> {
    const results: UserProfile[] = [];
    for (const user of this.users.values()) {
      if (
        user.username.toLowerCase().includes(query.toLowerCase()) ||
        user.displayName.toLowerCase().includes(query.toLowerCase())
      ) {
        results.push(user);
        if (results.length >= limit) break;
      }
    }
    return results;
  }
}
