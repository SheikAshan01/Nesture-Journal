/**
 * Server-Side Request Forgery (SSRF) protection for external HTTP(S) URLs.
 * Blocks private, loopback, link-local, metadata, multicast, and reserved IP ranges
 * as well as non-HTTP(S) schemes and embedded credentials.
 */

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
  'instance-data',
]);

function parseIpv4Octets(host: string): number[] | null {
  // Dotted-quad decimal / octal / hex or single integer IPv4 (e.g. 2130706433, 0x7f000001)
  if (/^\d+$/.test(host)) {
    const num = Number(host);
    if (!Number.isInteger(num) || num < 0 || num > 0xffffffff) return null;
    return [(num >>> 24) & 0xff, (num >>> 16) & 0xff, (num >>> 8) & 0xff, num & 0xff];
  }
  if (/^0x[0-9a-f]+$/i.test(host)) {
    const num = parseInt(host, 16);
    if (!Number.isInteger(num) || num < 0 || num > 0xffffffff) return null;
    return [(num >>> 24) & 0xff, (num >>> 16) & 0xff, (num >>> 8) & 0xff, num & 0xff];
  }

  const parts = host.split('.');
  if (parts.length !== 4) return null;

  const octets: number[] = [];
  for (const p of parts) {
    if (!p) return null;
    let val: number;
    if (/^0x[0-9a-f]+$/i.test(p)) {
      val = parseInt(p, 16);
    } else if (/^0[0-7]+$/.test(p)) {
      val = parseInt(p, 8);
    } else if (/^\d+$/.test(p)) {
      val = Number(p);
    } else {
      return null;
    }
    if (!Number.isInteger(val) || val < 0 || val > 255) return null;
    octets.push(val);
  }
  return octets;
}

export function isPrivateOrReservedIp(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;

  // Check IPv4 (including decimal/hex/octal obfuscations)
  const v4 = parseIpv4Octets(host);
  if (v4) {
    const [a, b] = v4;
    if (a === 0) return true; // 0.0.0.0/8 ("this" network)
    if (a === 10) return true; // 10.0.0.0/8 (RFC1918 private)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918 private)
    if (a === 192 && b === 0 && v4[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918 private)
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
    if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved
    return false;
  }

  // Check IPv6 literals
  if (host.includes(':')) {
    const noZone = host.split('%')[0];
    if (noZone === '::' || noZone === '::1' || noZone === '0:0:0:0:0:0:0:1' || noZone === '0:0:0:0:0:0:0:0') {
      return true;
    }
    // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1
    const mappedV4 = noZone.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (mappedV4) {
      return isPrivateOrReservedIp(mappedV4[1]);
    }
    const mappedHex = noZone.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      const dotted = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIp(dotted);
    }
    // Unique local address (fc00::/7 -> fc.. or fd..)
    if (/^f[cd][0-9a-f]{2}:/i.test(noZone)) return true;
    // Link-local (fe80::/10 -> fe80..febf)
    if (/^fe[89ab][0-9a-f]:/i.test(noZone)) return true;
    // Multicast (ff00::/8)
    if (/^ff[0-9a-f]{2}:/i.test(noZone)) return true;
  }

  return false;
}

export interface UrlValidationResult {
  valid: boolean;
  url?: string;
  reason?: string;
}

/**
 * Validates that a user-supplied URL is a safe public http(s) URL (or relative path if permitted).
 */
export function validateExternalHttpUrl(
  rawUrl: string,
  options: { allowRelativePath?: boolean } = {}
): UrlValidationResult {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, reason: 'URL is required' };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { valid: false, reason: 'URL length is invalid' };
  }

  // Reject ASCII control characters
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return { valid: false, reason: 'URL contains illegal control characters' };
  }

  if (options.allowRelativePath && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { valid: true, url: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Malformed URL' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only http:// and https:// URLs are permitted' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Embedded credentials in URL are not permitted' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    return { valid: false, reason: 'Missing hostname' };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return { valid: false, reason: 'Local or internal hostnames are blocked' };
  }

  if (isPrivateOrReservedIp(hostname)) {
    return { valid: false, reason: 'Private, loopback, link-local, or reserved IP addresses are blocked' };
  }

  // Require public domain with dot (unless already passed IP check above, which means public IP)
  if (!hostname.includes('.') && !hostname.includes(':')) {
    return { valid: false, reason: 'Single-label internal hostnames are blocked' };
  }

  return { valid: true, url: parsed.toString() };
}
