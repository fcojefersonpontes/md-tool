import { lookup } from 'node:dns/promises';
import { BlockList, isIP, isIPv4 } from 'node:net';

/** Remote images larger than this are not embedded. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** A single remote image must arrive within this time. */
export const REMOTE_IMAGE_TIMEOUT_MS = 10_000;
/** Redirects followed before a remote image is given up on. */
export const MAX_REDIRECTS = 5;

// Ranges that are not routed on the public Internet. A document must not make the
// exporter reach the loopback interface, the link-local metadata service
// (169.254.169.254) or a machine on the user's private network.
const reserved = new BlockList();
reserved.addSubnet('0.0.0.0', 8, 'ipv4'); // "this" network
reserved.addSubnet('10.0.0.0', 8, 'ipv4'); // private
reserved.addSubnet('100.64.0.0', 10, 'ipv4'); // carrier-grade NAT
reserved.addSubnet('127.0.0.0', 8, 'ipv4'); // loopback
reserved.addSubnet('169.254.0.0', 16, 'ipv4'); // link-local (cloud metadata)
reserved.addSubnet('172.16.0.0', 12, 'ipv4'); // private
reserved.addSubnet('192.0.0.0', 24, 'ipv4'); // IETF protocol assignments
reserved.addSubnet('192.0.2.0', 24, 'ipv4'); // documentation
reserved.addSubnet('192.168.0.0', 16, 'ipv4'); // private
reserved.addSubnet('198.18.0.0', 15, 'ipv4'); // benchmarking
reserved.addSubnet('198.51.100.0', 24, 'ipv4'); // documentation
reserved.addSubnet('203.0.113.0', 24, 'ipv4'); // documentation
reserved.addSubnet('224.0.0.0', 4, 'ipv4'); // multicast
reserved.addSubnet('240.0.0.0', 4, 'ipv4'); // reserved
reserved.addAddress('::', 'ipv6'); // unspecified
reserved.addAddress('::1', 'ipv6'); // loopback
reserved.addSubnet('fc00::', 7, 'ipv6'); // unique local
reserved.addSubnet('fe80::', 10, 'ipv6'); // link-local
reserved.addSubnet('ff00::', 8, 'ipv6'); // multicast

/** False for a loopback, private, link-local or otherwise non-public IP address. */
export function isPublicAddress(address: string): boolean {
  if (isIPv4(address)) return !reserved.check(address, 'ipv4');
  if (isIP(address) === 6) {
    // An IPv4-mapped address (::ffff:a.b.c.d) is really that IPv4 address.
    const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(address);
    if (mapped) return isPublicAddress(mapped[1]);
    return !reserved.check(address, 'ipv6');
  }
  return false;
}

/**
 * True when a URL host is safe to fetch from: a public IP literal, or a name that
 * resolves only to public addresses. A name that resolves to any private address is
 * rejected, so a document cannot reach an internal host through DNS.
 */
export async function isPublicHost(hostname: string): Promise<boolean> {
  const host = hostname.replace(/^\[|\]$/g, ''); // URLs wrap IPv6 in [brackets]
  if (isIP(host)) return isPublicAddress(host);
  if (!host || host.toLowerCase() === 'localhost' || /\.(local|localhost|internal)$/i.test(host)) {
    return false;
  }
  let records: { address: string }[];
  try {
    records = await lookup(host, { all: true });
  } catch {
    return false;
  }
  return records.length > 0 && records.every((record) => isPublicAddress(record.address));
}

/**
 * Fetches the bytes of an http(s) image, enforcing the SSRF, redirect, content-type
 * and size policies. `undefined` when the policy rejects it or the fetch fails.
 */
export async function fetchRemoteImage(
  src: string,
  signal: AbortSignal,
): Promise<Uint8Array | undefined> {
  const abort = AbortSignal.any([signal, AbortSignal.timeout(REMOTE_IMAGE_TIMEOUT_MS)]);
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return undefined;
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    if (!(await isPublicHost(url.hostname))) return undefined;

    // Redirects are followed by hand so each new target passes the same checks.
    const response = await fetch(url, { redirect: 'manual', signal: abort });
    if (response.status >= 300 && response.status < 400 && response.headers.has('location')) {
      try {
        url = new URL(response.headers.get('location')!, url);
      } catch {
        return undefined;
      }
      continue;
    }

    if (!response.ok) return undefined;
    const type = response.headers.get('content-type');
    if (type && !/^image\//i.test(type.trim())) return undefined;
    if (Number(response.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES) return undefined;
    return readCapped(response);
  }
  return undefined; // too many redirects
}

/** Reads a response body, stopping once it passes the size limit even without a length header. */
async function readCapped(response: Response): Promise<Uint8Array | undefined> {
  const body = response.body;
  if (!body) {
    const data = new Uint8Array(await response.arrayBuffer());
    return data.byteLength > MAX_IMAGE_BYTES ? undefined : data;
  }
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_IMAGE_BYTES) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
