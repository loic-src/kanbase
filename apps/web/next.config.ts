import type { NextConfig } from 'next';
import { hostname, networkInterfaces } from 'node:os';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // `next dev` only serves its scripts to localhost: also to this machine's
  // own network addresses, to try the app from a phone on the same network.
  allowedDevOrigins: ownHostnames(),
  // No AGENTS.md written by `next dev`: CLAUDE.md holds the project's rules.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

/** This machine's name and its network IPv4 addresses (read at startup: they change). */
function ownHostnames(): string[] {
  const addresses = Object.values(networkInterfaces())
    .flatMap((nets) => nets ?? [])
    .filter((net) => net.family === 'IPv4' && !net.internal)
    .map((net) => net.address);
  return [hostname(), ...addresses];
}

// Loads src/i18n/request.ts, the language of each request.
export default createNextIntlPlugin()(nextConfig);
