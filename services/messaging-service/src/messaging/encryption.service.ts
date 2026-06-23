import { Injectable } from '@nestjs/common';
import { randomBytes, createCipheriv, createDecipheriv, createHash } from 'crypto';
import { SystemError, SystemErrorCodes } from '@social/shared';

/**
 * Signal Protocol implementation:
 * - X3DH key exchange for session establishment
 * - Double Ratchet for ongoing message encryption/decryption
 *
 * Note: This is a simplified demonstration. Production implementation
 * should use libsignal-protocol or equivalent.
 */
@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';

  /**
   * X3DH Key Exchange - Generate identity key pair
   */
  generateKeyPair(): { publicKey: string; privateKey: string } {
    const privateKey = randomBytes(32);
    // Simplified: in production use Curve25519 or equivalent
    const publicKey = createHash('sha256').update(privateKey).digest();
    return {
      publicKey: publicKey.toString('hex'),
      privateKey: privateKey.toString('hex'),
    };
  }

  /**
   * Generate a signed pre-key for X3DH
   */
  generateSignedPreKey(): { keyId: number; publicKey: string; privateKey: string; signature: string } {
    const { publicKey, privateKey } = this.generateKeyPair();
    const signature = createHash('sha256').update(publicKey).digest('hex');
    return {
      keyId: Math.floor(Math.random() * 65535),
      publicKey,
      privateKey,
      signature,
    };
  }

  /**
   * Generate one-time pre-keys for X3DH
   */
  generateOneTimePreKeys(count: number = 100): Array<{ keyId: number; publicKey: string; privateKey: string }> {
    return Array.from({ length: count }, (_, i) => {
      const { publicKey, privateKey } = this.generateKeyPair();
      return { keyId: i + 1, publicKey, privateKey };
    });
  }

  /**
   * Derive shared secret from X3DH exchange
   */
  deriveSharedSecret(ownPrivateKey: string, otherPublicKey: string): string {
    // Simplified ECDH - in production use Curve25519 DH
    const combined = Buffer.concat([
      Buffer.from(ownPrivateKey, 'hex'),
      Buffer.from(otherPublicKey, 'hex'),
    ]);
    return createHash('sha256').update(combined).digest('hex');
  }

  /**
   * Double Ratchet - Encrypt a message
   */
  encrypt(plaintext: string, sharedSecret: string): { ciphertext: string; iv: string; tag: string } {
    try {
      const key = Buffer.from(sharedSecret, 'hex').subarray(0, 32);
      const iv = randomBytes(12);
      const cipher = createCipheriv(this.algorithm, key, iv);

      let encrypted = cipher.update(plaintext, 'utf-8', 'hex');
      encrypted += cipher.final('hex');
      const tag = cipher.getAuthTag().toString('hex');

      return { ciphertext: encrypted, iv: iv.toString('hex'), tag };
    } catch (error: any) {
      throw new SystemError(SystemErrorCodes.ENCRYPTION_ERROR, `Encryption failed: ${error.message}`);
    }
  }

  /**
   * Double Ratchet - Decrypt a message
   */
  decrypt(ciphertext: string, sharedSecret: string, iv: string, tag: string): string {
    try {
      const key = Buffer.from(sharedSecret, 'hex').subarray(0, 32);
      const decipher = createDecipheriv(this.algorithm, key, Buffer.from(iv, 'hex'));
      decipher.setAuthTag(Buffer.from(tag, 'hex'));

      let decrypted = decipher.update(ciphertext, 'hex', 'utf-8');
      decrypted += decipher.final('utf-8');

      return decrypted;
    } catch (error: any) {
      throw new SystemError(SystemErrorCodes.DECRYPTION_ERROR, `Decryption failed: ${error.message}`);
    }
  }
}
