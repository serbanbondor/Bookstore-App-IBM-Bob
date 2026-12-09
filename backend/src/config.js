const env = process.env;

const nodeEnv = env.NODE_ENV ?? 'development';

export const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  // Services bind to loopback only (security policy: never 0.0.0.0).
  host: env.HOST ?? '127.0.0.1',
  port: Number.parseInt(env.PORT ?? '4000', 10),
  databaseUrl: env.DATABASE_URL ?? '',
  demoUserPassword: env.DEMO_USER_PASSWORD ?? '',
  sessionTtlMs: 8 * 60 * 60 * 1000,
  cookieName: 'bw_session',
  // Pricing rules (minor units = euro cents)
  taxRate: 0.12,
  freeDeliveryThresholdMinor: 2500,
  deliveryChargeMinor: 399,
  pointValueMinor: 10, // 1 gift point = EUR 0.10
  pointsEarnedPerMinor: 1000, // 1 point earned per EUR 10 paid
  cancelWindowMs: 48 * 60 * 60 * 1000,
};

if (config.host === '0.0.0.0' || config.host === '::') {
  throw new Error('HOST must not bind to all interfaces');
}
