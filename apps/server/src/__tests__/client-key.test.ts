/**
 * Tests for http/client-key.ts: the rate-limit key behind Cloudflare → Traefik, in the eight
 * scenarios (the hop chain Cloudflare → Traefik → app), edge cases, IPv6 /64 bucketing, and the limiter
 * wired into the app.
 *
 * Responsibility: prove a forged CF-Connecting-IP sent straight to the origin never mints a new
 * bucket, nor does an IPv6 host rotating through its own /64, while real visitors behind one
 * Cloudflare edge get their own. Boundary: in-process Express apps with `trust proxy` = 1,
 * headers set to what Traefik forwards.
 */
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { clientKey, ipv6Bucket, isCloudflareIp, unmapIp } from '../http/client-key.js';
import { AI_REQUESTS_PER_MINUTE } from '../server.js';
import { makeApp } from './helpers.js';

/** Echoes the key the app derives, with Express computing `req.ip` exactly as in production. */
function probeApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.get('/', (req, res) => {
    res.json(clientKey(req.ip, req.get('cf-connecting-ip')));
  });
  return app;
}

const EDGE = '172.70.1.9';
const ATTACKER = '203.0.113.66';
const IPV6_EDGE = '2400:cb00:2049::1';
const IPV6_VISITOR = '2409:4050:2e0b::1';

describe('clientKey in the eight hop-chain scenarios', () => {
  it.each([
    ['1 a visitor through a Cloudflare edge', EDGE, '49.36.10.20', '49.36.10.20', 'cloudflare'],
    ['2 a second visitor through the same edge', EDGE, '106.51.3.4', '106.51.3.4', 'cloudflare'],
    [
      '3 a visitor whose forged header Cloudflare overwrote',
      EDGE,
      '49.36.10.21',
      '49.36.10.21',
      'cloudflare',
    ],
    ['4 a direct hit on the origin with a forged header', ATTACKER, '1.2.3.4', ATTACKER, 'direct'],
    [
      '5 a direct hit with a forged X-Forwarded-For too',
      `5.6.7.8, ${ATTACKER}`,
      '5.6.7.8',
      ATTACKER,
      'direct',
    ],
    [
      '6 a direct hit forging a Cloudflare address',
      `104.16.0.1, ${ATTACKER}`,
      '9.9.9.9',
      ATTACKER,
      'direct',
    ],
    [
      '7 an IPv6 visitor through an IPv6 edge',
      IPV6_EDGE,
      IPV6_VISITOR,
      ipv6Bucket(IPV6_VISITOR),
      'cloudflare',
    ],
    ['8 a Cloudflare edge with a malformed header', EDGE, 'not-an-ip', EDGE, 'direct'],
  ])('%s', async (_label, forwardedFor, cfHeader, key, source) => {
    const res = await request(probeApp())
      .get('/')
      .set('X-Forwarded-For', forwardedFor)
      .set('CF-Connecting-IP', cfHeader);
    expect(JSON.parse(res.text)).toEqual({ key, source });
  });
});

describe('client key edge cases', () => {
  it('unmaps IPv4-mapped peers and keys on the peer for an empty, doubled or missing header', () => {
    expect([unmapIp('::ffff:104.16.0.1'), unmapIp('::ffff:not-ip')]).toEqual([
      '104.16.0.1',
      '::ffff:not-ip',
    ]);
    expect(clientKey('::ffff:104.16.0.1', '::ffff:49.36.10.20')).toEqual({
      key: '49.36.10.20',
      source: 'cloudflare',
    });
    expect(clientKey(EDGE, '')).toEqual({ key: EDGE, source: 'direct' });
    expect(clientKey(EDGE, '1.1.1.1, 2.2.2.2')).toEqual({ key: EDGE, source: 'direct' });
    expect(clientKey(undefined, '1.1.1.1')).toEqual({ key: 'unknown', source: 'direct' });
  });

  it.each([
    ['104.16.0.0', true],
    ['104.23.255.255', true],
    ['2606:4700:ffff:ffff:ffff:ffff:ffff:ffff', true],
    ['2606:4701::', false],
    ['103.21.243.255', false],
    ['garbage', false],
  ])('knows whether %s is a Cloudflare edge (%s)', (ip, edge) => {
    expect(isCloudflareIp(ip)).toBe(edge);
  });

  it.each([
    ['2409:4050:2E0B::1', '2409:4050:2e0b:0000::/64'],
    ['2409:4050:2e0b:0:1::', '2409:4050:2e0b:0000::/64'],
    ['2001:db8:1:2:3:4:5:6', '2001:0db8:0001:0002::/64'],
    ['::', '0000:0000:0000:0000::/64'],
    ['fe80::1%eth0', 'fe80:0000:0000:0000::/64'],
    ['64:ff9b::192.0.2.1', '0064:ff9b:0000:0000::/64'],
    ['1:2:3:4:5:6:192.0.2.1', '0001:0002:0003:0004::/64'],
  ])('buckets %s as %s', (address, bucket) => {
    expect(ipv6Bucket(address)).toBe(bucket);
  });

  it('gives a whole /64 one key, a neighbouring /64 another, and leaves IPv4 keys whole', () => {
    const first = clientKey(IPV6_EDGE, '2409:4050:2e0b:7::1').key;
    expect(clientKey(IPV6_EDGE, '2409:4050:2e0b:7:ffff:ffff:ffff:ffff').key).toBe(first);
    expect(clientKey(IPV6_EDGE, '2409:4050:2e0b:8::1').key).not.toBe(first);
    expect(clientKey('2001:db8:1:2:3:4:5:6', '1.2.3.4').key).toBe(ipv6Bucket('2001:db8:1:2::'));
  });
});

/** Sends one more empty AI request than a full bucket holds; returns every status in order. */
async function burst(
  app: express.Express,
  headers: (index: number) => Record<string, string>,
): Promise<number[]> {
  const statuses: number[] = [];
  for (let index = 0; index <= AI_REQUESTS_PER_MINUTE; index += 1) {
    statuses.push((await request(app).post('/api/ai/ask').set(headers(index)).send({})).status);
  }
  return statuses;
}

describe('the limiter in the app', () => {
  it('gives two visitors behind one Cloudflare edge separate buckets', async () => {
    const { app } = makeApp();
    const first = await burst(app, () => ({
      'X-Forwarded-For': EDGE,
      'CF-Connecting-IP': '49.36.10.20',
    }));
    expect(first.at(-1)).toBe(429);
    const other = await request(app)
      .post('/api/ai/ask')
      .set({ 'X-Forwarded-For': EDGE, 'CF-Connecting-IP': '106.51.3.4' })
      .send({});
    expect(other.status).toBe(400);
  });

  it.each([
    ['forged headers sent straight to the origin', ATTACKER, (i: number) => `1.2.3.${i}`],
    [
      'an IPv6 visitor rotating through its /64',
      IPV6_EDGE,
      (i: number) => `2409:4050:2e0b:0:${i.toString(16)}::1`,
    ],
  ])('puts %s into one bucket', async (_label, peer, claimed) => {
    const statuses = await burst(makeApp().app, (i) => ({
      'X-Forwarded-For': peer,
      'CF-Connecting-IP': claimed(i),
    }));
    expect(statuses.slice(0, AI_REQUESTS_PER_MINUTE).every((status) => status === 400)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});
