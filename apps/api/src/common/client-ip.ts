import { isIPv6 } from 'node:net';
import type { Request } from 'express';

/**
 * An IPv6 subscriber holds a whole /64 and changes address at will: counted
 * together. An IPv4 address written as IPv6 is counted as itself.
 */
function group(ip: string): string {
  const address = ip.replace(/%.*$/, '').toLowerCase();
  if (!isIPv6(address)) return ip;
  const ipv4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(address);
  if (ipv4) return ipv4[1]!;
  // Written in full: "::" stands for the zeros missing from 8 groups.
  const [head = '', tail] = address.split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const zeros = Array<string>(Math.max(0, 8 - start.length - end.length));
  const groups = [...start, ...zeros.fill('0'), ...end];
  // Without leading zeros, which would make two names for one network.
  const network = groups.slice(0, 4).map((part) => parseInt(part, 16));
  return `${network.map((part) => part.toString(16)).join(':')}::/64`;
}

/**
 * Who a request is counted for: the client IP the web app's relay vouches
 * for, else the one seen, down to its network for IPv6.
 */
export const clientIp = (req: Request): string =>
  group(req.relayedClientIp ?? req.ip ?? '');
