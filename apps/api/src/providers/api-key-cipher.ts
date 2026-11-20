import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { ProviderType } from '@repo/contracts';

const cipherVersion = 'v1';
const cipherAlgorithm = 'aes-256-gcm';
const keyByteLength = 32;
const ivByteLength = 12;
const authTagByteLength = 16;
const base64UrlPattern = /^[A-Za-z0-9_-]+$/;
const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;

export type ApiKeyCipher = {
  encrypt(apiKey: string, providerType: ProviderType): string;
  decrypt(envelope: string, providerType: ProviderType): string;
};

function authenticationData(providerType: ProviderType): Buffer {
  return Buffer.from(`provider-configuration:${cipherVersion}:${providerType}`, 'utf8');
}

function decodeBase64UrlPart(value: string, expectedLength?: number): Buffer {
  if (!base64UrlPattern.test(value)) throw new Error('Invalid ciphertext envelope');
  const decoded = Buffer.from(value, 'base64url');
  if (expectedLength !== undefined && decoded.length !== expectedLength) {
    throw new Error('Invalid ciphertext envelope');
  }
  return decoded;
}

/**
 * Parses the server-only base64 encryption key. The key never appears in
 * responses, diagnostics, or provider metadata.
 */
export function decodeApiKeyEncryptionKey(encoded: string): Buffer {
  const value = encoded.trim();
  if (!base64Pattern.test(value)) {
    throw new Error('AI_PROVIDER_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
  }

  const key = Buffer.from(value, 'base64');
  if (key.length !== keyByteLength) {
    throw new Error('AI_PROVIDER_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
  }

  return key;
}

export function isApiKeyEncryptionKey(value: string): boolean {
  try {
    decodeApiKeyEncryptionKey(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * AES-256-GCM cipher for write-only provider API keys. The versioned envelope
 * is `v1.<iv>.<tag>.<ciphertext>` with base64url parts. A fresh IV is generated
 * for every write and authenticated data binds the ciphertext to its provider
 * type. The same module is importable by the writable Worker for decryption.
 */
export function createApiKeyCipher(key: Buffer): ApiKeyCipher {
  if (key.length !== keyByteLength) {
    throw new Error('Provider encryption key must be exactly 32 bytes');
  }

  return {
    encrypt(apiKey, providerType) {
      const iv = randomBytes(ivByteLength);
      const cipher = createCipheriv(cipherAlgorithm, key, iv, {
        authTagLength: authTagByteLength,
      });
      cipher.setAAD(authenticationData(providerType));
      const ciphertext = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()]);
      const authTag = cipher.getAuthTag();

      return [
        cipherVersion,
        iv.toString('base64url'),
        authTag.toString('base64url'),
        ciphertext.toString('base64url'),
      ].join('.');
    },

    decrypt(envelope, providerType) {
      try {
        const parts = envelope.split('.');
        if (parts.length !== 4) throw new Error('Invalid ciphertext envelope');
        const [version, ivPart, authTagPart, ciphertextPart] = parts;
        if (version !== cipherVersion || !ivPart || !authTagPart || !ciphertextPart) {
          throw new Error('Invalid ciphertext envelope');
        }

        const iv = decodeBase64UrlPart(ivPart, ivByteLength);
        const authTag = decodeBase64UrlPart(authTagPart, authTagByteLength);
        const ciphertext = decodeBase64UrlPart(ciphertextPart);
        if (ciphertext.length === 0) throw new Error('Invalid ciphertext envelope');

        const decipher = createDecipheriv(cipherAlgorithm, key, iv, {
          authTagLength: authTagByteLength,
        });
        decipher.setAAD(authenticationData(providerType));
        decipher.setAuthTag(authTag);
        return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
      } catch {
        throw new Error('Unable to decrypt provider API key');
      }
    },
  };
}
