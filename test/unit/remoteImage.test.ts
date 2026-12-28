import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_IMAGE_BYTES,
  fetchRemoteImage,
  isPublicAddress,
  isPublicHost,
} from '../../src/core/net/remoteImage';

vi.mock('node:dns/promises', () => ({ lookup: vi.fn() }));
import { lookup } from 'node:dns/promises';

const resolvesTo = (...addresses: string[]) =>
  vi
    .mocked(lookup)
    .mockResolvedValue(addresses.map((address) => ({ address, family: 0 })) as never);

interface FakeInit {
  status?: number;
  headers?: Record<string, string>;
  bytes?: Uint8Array;
  stream?: Uint8Array[];
}

function fakeResponse({ status = 200, headers = {}, bytes, stream }: FakeInit): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: new Headers(headers),
    body: stream
      ? new ReadableStream<Uint8Array>({
          start(controller) {
            for (const chunk of stream) controller.enqueue(chunk);
            controller.close();
          },
        })
      : null,
    arrayBuffer: async () => (bytes ?? new Uint8Array()).buffer,
  } as unknown as Response;
}

const fetchMock = vi.fn();
const signal = new AbortController().signal;

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  vi.mocked(lookup).mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe('isPublicAddress', () => {
  it('rejects loopback, private, link-local and reserved ranges', () => {
    for (const ip of [
      '127.0.0.1',
      '10.1.2.3',
      '172.16.0.1',
      '172.31.255.255',
      '192.168.1.1',
      '169.254.169.254', // cloud metadata
      '100.64.0.1',
      '0.0.0.0',
      '224.0.0.1',
      '::1',
      'fe80::1',
      'fc00::1',
      'fd12:3456::1',
      '::ffff:10.0.0.1', // IPv4-mapped private
    ]) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
  });

  it('accepts routable public addresses', () => {
    for (const ip of ['93.184.216.34', '8.8.8.8', '172.32.0.1', '2606:2800:220:1::1']) {
      expect(isPublicAddress(ip), ip).toBe(true);
    }
  });
});

describe('isPublicHost', () => {
  it('rejects IP literals in a private range without a DNS lookup', async () => {
    expect(await isPublicHost('127.0.0.1')).toBe(false);
    expect(await isPublicHost('[::1]')).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
  });

  it('rejects localhost and *.local / *.internal names', async () => {
    expect(await isPublicHost('localhost')).toBe(false);
    expect(await isPublicHost('printer.local')).toBe(false);
    expect(await isPublicHost('db.internal')).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
  });

  it('rejects a name that resolves to any private address', async () => {
    resolvesTo('93.184.216.34', '10.0.0.5');
    expect(await isPublicHost('rebind.example')).toBe(false);
  });

  it('accepts a name that resolves only to public addresses', async () => {
    resolvesTo('93.184.216.34');
    expect(await isPublicHost('example.com')).toBe(true);
  });
});

describe('fetchRemoteImage', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

  it('does not fetch a URL whose host is private', async () => {
    expect(
      await fetchRemoteImage('http://169.254.169.254/latest/meta-data', signal),
    ).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not fetch a host that resolves to a private address', async () => {
    resolvesTo('10.0.0.5');
    expect(await fetchRemoteImage('http://intranet.example/logo.png', signal)).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns the bytes of a public image', async () => {
    resolvesTo('93.184.216.34');
    fetchMock.mockResolvedValue(
      fakeResponse({ headers: { 'content-type': 'image/png' }, bytes: png }),
    );
    const data = await fetchRemoteImage('https://example.com/logo.png', signal);
    expect(data && Array.from(data)).toEqual(Array.from(png));
  });

  it('does not follow a redirect to a private host', async () => {
    resolvesTo('93.184.216.34');
    fetchMock.mockResolvedValue(
      fakeResponse({ status: 302, headers: { location: 'http://169.254.169.254/' } }),
    );
    expect(await fetchRemoteImage('https://example.com/logo.png', signal)).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1); // the redirect target is never fetched
  });

  it('rejects a response that is not an image', async () => {
    resolvesTo('93.184.216.34');
    fetchMock.mockResolvedValue(
      fakeResponse({ headers: { 'content-type': 'text/html' }, bytes: png }),
    );
    expect(await fetchRemoteImage('https://example.com/page', signal)).toBeUndefined();
  });

  it('rejects a response that declares more than the size limit', async () => {
    resolvesTo('93.184.216.34');
    fetchMock.mockResolvedValue(
      fakeResponse({
        headers: { 'content-type': 'image/png', 'content-length': String(MAX_IMAGE_BYTES + 1) },
        bytes: png,
      }),
    );
    expect(await fetchRemoteImage('https://example.com/big.png', signal)).toBeUndefined();
  });

  it('stops reading a body that passes the size limit without a length header', async () => {
    resolvesTo('93.184.216.34');
    const chunk = new Uint8Array(2 * 1024 * 1024);
    fetchMock.mockResolvedValue(
      fakeResponse({ headers: { 'content-type': 'image/png' }, stream: Array(6).fill(chunk) }),
    );
    expect(await fetchRemoteImage('https://example.com/stream.png', signal)).toBeUndefined();
  });

  it('gives up after too many redirects', async () => {
    resolvesTo('93.184.216.34');
    fetchMock.mockResolvedValue(
      fakeResponse({ status: 302, headers: { location: 'https://example.com/next' } }),
    );
    expect(await fetchRemoteImage('https://example.com/start', signal)).toBeUndefined();
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(6); // MAX_REDIRECTS + 1
  });
});
