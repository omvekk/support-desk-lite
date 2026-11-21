import { describe, expect, it } from 'vitest';
import {
  type ApiKeyCipher,
  createApiKeyCipher,
  decodeApiKeyEncryptionKey,
} from './api-key-cipher.js';

const encryptionKey = Buffer.alloc(32, 7);
const encodedEncryptionKey = encryptionKey.toString('base64');
const plaintext = 'sk-provider-secret-value';

function envelopeParts(
  cipher: ApiKeyCipher,
  apiKey = plaintext,
  type: 'analysis' | 'embedding' = 'analysis',
) {
  const envelope = cipher.encrypt(apiKey, type);
  const [version, iv, authTag, ciphertext, ...rest] = envelope.split('.');
  if (!version || !iv || !authTag || !ciphertext || rest.length > 0) {
    throw new Error('Unexpected ciphertext envelope');
  }
  return { envelope, version, iv, authTag, ciphertext };
}

describe('provider API key cipher', () => {
  it('round-trips a key per provider type without exposing plaintext in the envelope', () => {
    const cipher = createApiKeyCipher(encryptionKey);
    const { envelope, version } = envelopeParts(cipher);

    expect(version).toBe('v1');
    expect(envelope).not.toContain(plaintext);
    expect(cipher.decrypt(envelope, 'analysis')).toBe(plaintext);
    expect(cipher.decrypt(cipher.encrypt('embedding-key', 'embedding'), 'embedding')).toBe(
      'embedding-key',
    );
  });

  it('uses a fresh IV for every write', () => {
    const cipher = createApiKeyCipher(encryptionKey);
    const first = envelopeParts(cipher);
    const second = envelopeParts(cipher);

    expect(first.iv).not.toBe(second.iv);
    expect(first.envelope).not.toBe(second.envelope);
    expect(cipher.decrypt(first.envelope, 'analysis')).toBe(plaintext);
    expect(cipher.decrypt(second.envelope, 'analysis')).toBe(plaintext);
  });

  it('binds ciphertext to the provider type through authenticated data', () => {
    const cipher = createApiKeyCipher(encryptionKey);
    const analysisEnvelope = cipher.encrypt(plaintext, 'analysis');

    expect(() => cipher.decrypt(analysisEnvelope, 'embedding')).toThrow(
      'Unable to decrypt provider API key',
    );
  });

  it('rejects tampered envelope parts without leaking the key', () => {
    type EnvelopeParts = ReturnType<typeof envelopeParts>;
    const tampers: Array<{ label: string; apply: (parts: EnvelopeParts) => EnvelopeParts }> = [
      { label: 'version', apply: (parts) => ({ ...parts, version: 'v2' }) },
      {
        label: 'IV',
        apply: (parts) => ({ ...parts, iv: Buffer.alloc(12, 1).toString('base64url') }),
      },
      {
        label: 'authentication tag',
        apply: (parts) => ({ ...parts, authTag: Buffer.alloc(16, 2).toString('base64url') }),
      },
      {
        label: 'ciphertext',
        apply: (parts) => ({
          ...parts,
          ciphertext: Buffer.from('tampered').toString('base64url'),
        }),
      },
    ];

    for (const { label, apply } of tampers) {
      const cipher = createApiKeyCipher(encryptionKey);
      const tampered = apply(envelopeParts(cipher));
      const envelope = [tampered.version, tampered.iv, tampered.authTag, tampered.ciphertext].join(
        '.',
      );

      try {
        cipher.decrypt(envelope, 'analysis');
        throw new Error(`expected ${label} rejection`);
      } catch (error) {
        expect(String(error), label).toContain('Unable to decrypt provider API key');
        expect(String(error), label).not.toContain(plaintext);
      }
    }
  });

  it('rejects malformed envelopes', () => {
    const cipher = createApiKeyCipher(encryptionKey);

    for (const envelope of ['', 'v1', 'v1.only.two', 'v1.a.b.c.d', 'v1.!.?.=']) {
      expect(() => cipher.decrypt(envelope, 'analysis'), envelope).toThrow(
        'Unable to decrypt provider API key',
      );
    }
  });

  it('requires an exact 32-byte base64 key', () => {
    expect(decodeApiKeyEncryptionKey(encodedEncryptionKey)).toHaveLength(32);
    expect(() => decodeApiKeyEncryptionKey(Buffer.alloc(16, 1).toString('base64'))).toThrow(
      'AI_PROVIDER_ENCRYPTION_KEY must be a base64-encoded 32-byte key',
    );
    expect(() => decodeApiKeyEncryptionKey('not base64!')).toThrow(
      'AI_PROVIDER_ENCRYPTION_KEY must be a base64-encoded 32-byte key',
    );
    expect(() => createApiKeyCipher(Buffer.alloc(16, 1))).toThrow(
      'Provider encryption key must be exactly 32 bytes',
    );
  });
});
