import type { Request } from 'express';
import { clientIp } from './client-ip.js';

const seenAs = (ip: string) => clientIp({ ip } as Request);

describe('clientIp', () => {
  // One subscriber holds a whole /64: each address must not count apart.
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2::/64'],
    ['2001:DB8:1:2::1', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
    ['fe80::1%eth0', 'fe80:0:0:0::/64'],
  ])('counts %s as %s', (ip, expected) => {
    expect(seenAs(ip)).toBe(expected);
  });
});
