
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'crypto';

export class TokenEncryption {
  private static getKey(): Buffer {
    const key = process.env.TOKEN_ENCRYPTION_KEY;

    if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {
      throw new Error(
        'TOKEN_ENCRYPTION_KEY must contain 64 hexadecimal characters',
      );
    }

    return Buffer.from(key, 'hex');
  }

  static encrypt(value: string): string {
    if (typeof value !== 'string' || !value.length) {
      throw new Error('Token value must not be empty');
    }

    const iv = randomBytes(12);

    const cipher = createCipheriv(
      'aes-256-gcm',
      this.getKey(),
      iv,
    );

    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return [
      iv.toString('base64'),
      authTag.toString('base64'),
      encrypted.toString('base64'),
    ].join(':');
  }

  static decrypt(value: string): string {
    if (typeof value !== 'string') {
      throw new Error('Invalid encrypted token');
    }

    const parts = value.split(':');

    if (parts.length !== 3) {
      throw new Error('Invalid encrypted token format');
    }

    const [ivEncoded, tagEncoded, encryptedEncoded] = parts;

    const iv = Buffer.from(ivEncoded, 'base64');
    const authTag = Buffer.from(tagEncoded, 'base64');
    const encrypted = Buffer.from(encryptedEncoded, 'base64');

    if (iv.length !== 12) {
      throw new Error('Invalid encryption IV');
    }

    if (authTag.length !== 16) {
      throw new Error('Invalid authentication tag');
    }

    if (!encrypted.length) {
      throw new Error('Invalid encrypted payload');
    }

    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.getKey(),
      iv,
    );

    decipher.setAuthTag(authTag);

    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8');
  }
}
