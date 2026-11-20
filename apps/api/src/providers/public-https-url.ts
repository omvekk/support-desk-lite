import { isIP } from 'node:net';

export type PublicHttpsUrlFailure =
  | 'invalid_url'
  | 'insecure_protocol'
  | 'credentials'
  | 'query_or_fragment'
  | 'localhost'
  | 'non_public_host'
  | 'non_public_address';

export type PublicHttpsUrlResult =
  | { ok: true; url: URL }
  | { ok: false; reason: PublicHttpsUrlFailure };

type Ipv4Range = { base: number; prefix: number };

const ipv4NonPublicRanges: readonly Ipv4Range[] = [
  { base: 0x00000000, prefix: 8 }, // "this network"
  { base: 0x0a000000, prefix: 8 }, // RFC 1918
  { base: 0x64400000, prefix: 10 }, // carrier-grade NAT
  { base: 0x7f000000, prefix: 8 }, // loopback
  { base: 0xa9fe0000, prefix: 16 }, // link-local and cloud metadata
  { base: 0xac100000, prefix: 12 }, // RFC 1918
  { base: 0xc0000000, prefix: 24 }, // IETF protocol assignments
  { base: 0xc0000200, prefix: 24 }, // TEST-NET-1
  { base: 0xc0586300, prefix: 24 }, // 6to4 relay anycast
  { base: 0xc0a80000, prefix: 16 }, // RFC 1918
  { base: 0xc6120000, prefix: 15 }, // benchmarking
  { base: 0xc6336400, prefix: 24 }, // TEST-NET-2
  { base: 0xcb007100, prefix: 24 }, // TEST-NET-3
  { base: 0xe0000000, prefix: 4 }, // multicast
  { base: 0xf0000000, prefix: 4 }, // reserved and broadcast
];

function inIpv4Range(value: number, range: Ipv4Range): boolean {
  const mask = range.prefix === 0 ? 0 : (0xffffffff << (32 - range.prefix)) >>> 0;
  return (value & mask) === (range.base & mask);
}

function parseIpv4(address: string): number | null {
  const parts = address.split('.');
  if (parts.length !== 4) return null;

  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = (value * 256 + octet) >>> 0;
  }
  return value;
}

function parseIpv6(address: string): Uint16Array | null {
  let value = address.toLowerCase();
  const zoneIndex = value.indexOf('%');
  if (zoneIndex !== -1) value = value.slice(0, zoneIndex);

  if (value.includes('.')) {
    const lastColon = value.lastIndexOf(':');
    if (lastColon === -1) return null;
    const embedded = parseIpv4(value.slice(lastColon + 1));
    if (embedded === null) return null;
    value = `${value.slice(0, lastColon + 1)}${(embedded >>> 16).toString(16)}:${(
      embedded & 0xffff
    ).toString(16)}`;
  }

  const halves = value.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? (halves[0] ?? '').split(':') : [];
  const tail = halves.length === 2 && halves[1] ? (halves[1] ?? '').split(':') : [];
  const missing = 8 - head.length - tail.length;

  if (halves.length === 2) {
    if (missing < 1) return null;
  } else if (missing !== 0) {
    return null;
  }

  const groups = [...head, ...Array.from({ length: Math.max(missing, 0) }, () => '0'), ...tail];
  if (groups.length !== 8) return null;

  const parsed = new Uint16Array(8);
  for (const [index, group] of groups.entries()) {
    if (!group || !/^[0-9a-f]{1,4}$/.test(group)) return null;
    parsed[index] = Number.parseInt(group, 16);
  }
  return parsed;
}

function groupsAreZero(groups: Uint16Array, start: number, end: number): boolean {
  for (let index = start; index < end; index += 1) {
    if (groups[index] !== 0) return false;
  }
  return true;
}

function ipv4FromGroups(high: number, low: number): number {
  return (((high ?? 0) << 16) | (low ?? 0)) >>> 0;
}

function isPublicIpv6(address: string): boolean {
  const groups = parseIpv6(address);
  if (!groups) return false;

  const first = groups[0] ?? 0;
  const second = groups[1] ?? 0;

  // Unspecified and loopback.
  if (groupsAreZero(groups, 0, 8)) return false;
  if (groupsAreZero(groups, 0, 7) && groups[7] === 1) return false;

  // IPv4-mapped and IPv4-compatible addresses inherit the IPv4 policy.
  if (groupsAreZero(groups, 0, 5) && groups[5] === 0xffff) {
    return isPublicIpv4(ipv4FromGroups(groups[6] ?? 0, groups[7] ?? 0));
  }
  if (groupsAreZero(groups, 0, 6)) return false;

  // Well-known NAT64 embeds an IPv4 destination and inherits IPv4 policy.
  // NAT64 local-use (64:ff9b:1::/48) and other non-global forms are denied.
  if (first === 0x0064 && second === 0xff9b && groupsAreZero(groups, 2, 6)) {
    return isPublicIpv4(ipv4FromGroups(groups[6] ?? 0, groups[7] ?? 0));
  }
  // 6to4 embeds an IPv4 destination and inherits IPv4 policy.
  if (first === 0x2002) {
    return isPublicIpv4(ipv4FromGroups(second, groups[2] ?? 0));
  }

  // Default-deny: only global unicast 2000::/3 may be public. This excludes
  // ULA, link-local, multicast, loopback, unspecified, NAT64 local-use,
  // discard-only, and other non-global ranges.
  if ((first & 0xe000) !== 0x2000) return false;

  // IANA special-purpose ranges inside global unicast.
  // 2001::/23 IETF protocol assignments (Teredo, benchmarking, ORCHID, etc.).
  if (first === 0x2001 && (second & 0xfe00) === 0x0000) return false;
  // 2001:db8::/32 documentation.
  if (first === 0x2001 && second === 0x0db8) return false;
  // 3fff::/20 documentation.
  if (first === 0x3fff && (second & 0xf000) === 0x0000) return false;

  return true;
}

function isPublicIpv4(value: number): boolean {
  return !ipv4NonPublicRanges.some((range) => inIpv4Range(value, range));
}

/**
 * Classifies a literal IP address for public outbound use. Invalid values are
 * treated as non-public. IPv4-mapped IPv6 addresses inherit IPv4 policy.
 */
export function isPublicIpAddress(address: string): boolean {
  const normalized =
    address.startsWith('[') && address.endsWith(']') ? address.slice(1, -1) : address;

  const family = isIP(normalized);
  if (family === 4) {
    const value = parseIpv4(normalized);
    return value !== null && isPublicIpv4(value);
  }
  if (family === 6) return isPublicIpv6(normalized);
  return false;
}

/**
 * Synchronous API-boundary validation for an Admin-supplied provider Base URL.
 * DNS resolution and connect-time pinning belong to the runtime outbound guard.
 */
export function validatePublicHttpsUrl(value: string): PublicHttpsUrlResult {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return { ok: false, reason: 'invalid_url' };
  }

  if (url.protocol !== 'https:') return { ok: false, reason: 'insecure_protocol' };
  if (url.username || url.password) return { ok: false, reason: 'credentials' };
  if (url.search || url.hash) return { ok: false, reason: 'query_or_fragment' };
  if (!url.hostname) return { ok: false, reason: 'invalid_url' };

  const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) {
    return { ok: false, reason: 'localhost' };
  }
  if (hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return { ok: false, reason: 'non_public_host' };
  }

  const address =
    hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
  if (isIP(address) !== 0 && !isPublicIpAddress(address)) {
    return { ok: false, reason: 'non_public_address' };
  }

  return { ok: true, url };
}

/** Stores a Base URL consistently without a trailing slash. */
export function normalizePublicHttpsBaseUrl(url: URL): string {
  return url.toString().replace(/\/+$/, '');
}
