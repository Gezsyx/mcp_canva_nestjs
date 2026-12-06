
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
    const [iv, authTag, encrypted] = value.split(':');

    if (!iv || !authTag || !encrypted) {
      throw new Error('Invalid encrypted token format');
    }

    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.getKey(),
      Buffer.from(iv, 'base64'),
    );

    decipher.setAuthTag(
      Buffer.from(authTag, 'base64'),
    );

    return Buffer.concat([
      decipher.update(Buffer.from(encrypted, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  }
}
