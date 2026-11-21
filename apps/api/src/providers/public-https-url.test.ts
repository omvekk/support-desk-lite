import { describe, expect, it } from 'vitest';
import {
  isPublicIpAddress,
  normalizePublicHttpsBaseUrl,
  validatePublicHttpsUrl,
} from './public-https-url.js';

describe('public HTTPS Base URL validation', () => {
  it('accepts public HTTPS Base URLs with a path and normalizes the trailing slash', () => {
    const result = validatePublicHttpsUrl('https://api.example.com/v1/');

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected valid URL');
    expect(normalizePublicHttpsBaseUrl(result.url)).toBe('https://api.example.com/v1');
  });

  it.each([
    ['http://api.example.com/v1', 'insecure_protocol'],
    ['ftp://api.example.com/v1', 'insecure_protocol'],
    ['https://user:secret@api.example.com/v1', 'credentials'],
    ['https://api.example.com/v1?token=secret', 'query_or_fragment'],
    ['https://api.example.com/v1#fragment', 'query_or_fragment'],
    ['not-a-url', 'invalid_url'],
    ['https://localhost/v1', 'localhost'],
    ['https://api.localhost/v1', 'localhost'],
    ['https://LOCALHOST./v1', 'localhost'],
    ['https://api.local/v1', 'non_public_host'],
    ['https://API.INTERNAL./v1', 'non_public_host'],
    ['https://127.0.0.1/v1', 'non_public_address'],
    ['https://[::1]/v1', 'non_public_address'],
    ['https://169.254.169.254/latest/meta-data', 'non_public_address'],
    ['https://10.0.0.5/v1', 'non_public_address'],
    ['https://[::ffff:127.0.0.1]/v1', 'non_public_address'],
  ])('rejects %s', (value, reason) => {
    expect(validatePublicHttpsUrl(value)).toEqual({ ok: false, reason });
  });

  it('allows public literal IP addresses', () => {
    expect(validatePublicHttpsUrl('https://8.8.8.8/v1').ok).toBe(true);
    expect(validatePublicHttpsUrl('https://[2606:4700:4700::1111]/v1').ok).toBe(true);
  });
});

describe('public IP classification', () => {
  it.each(['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700:4700::1111', '2001:4860:4860::8888'])(
    'accepts public address %s',
    (address) => {
      expect(isPublicIpAddress(address)).toBe(true);
    },
  );

  it.each([
    '0.0.0.0',
    '10.0.0.5',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '192.0.2.1',
    '192.168.1.1',
    '198.18.0.1',
    '198.51.100.1',
    '203.0.113.9',
    '224.0.0.1',
    '240.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
    '2001:db8::1',
    '::ffff:127.0.0.1',
    '::ffff:10.0.0.5',
    '::ffff:169.254.169.254',
  ])('rejects non-public address %s', (address) => {
    expect(isPublicIpAddress(address)).toBe(false);
  });

  it.each([
    '::ffff:8.8.8.8',
    '64:ff9b::8.8.8.8',
    '2002:0808:0808::1',
    '2001:4860:4860::8888',
    '2606:4700:4700::1111',
    '3fff:1000::1',
  ])('accepts global public IPv6 address %s', (address) => {
    expect(isPublicIpAddress(address)).toBe(true);
  });

  it.each([
    '::',
    '::1',
    '::ffff:192.0.2.1',
    '::ffff:10.0.0.1',
    '::ffff:169.254.169.254',
    '64:ff9b::10.0.0.1',
    '64:ff9b:1::8.8.8.8',
    '100::1',
    '2001::1',
    '2001:2::1',
    '2001:3::1',
    '2001:10::1',
    '2001:20::1',
    '2001:db8::1',
    '2002:0a00:0001::1',
    '3fff::1',
    '3fff:0fff::1',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
  ])('rejects non-global or special IPv6 address %s', (address) => {
    expect(isPublicIpAddress(address)).toBe(false);
  });

  it('rejects values that are not IP addresses', () => {
    expect(isPublicIpAddress('api.example.com')).toBe(false);
    expect(isPublicIpAddress('999.1.1.1')).toBe(false);
    expect(isPublicIpAddress('::gggg')).toBe(false);
  });
});
