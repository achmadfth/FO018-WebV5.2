import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { db } from './db';

const configuredURL = process.env.BETTER_AUTH_URL;
const configuredSecret = process.env.BETTER_AUTH_SECRET;
if (!configuredURL || !configuredSecret) {
  throw new Error('BETTER_AUTH_URL dan BETTER_AUTH_SECRET wajib dikonfigurasi.');
}
const url = new URL(configuredURL);
if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
  throw new Error('BETTER_AUTH_URL harus berupa origin tanpa kredensial, path, atau query.');
}
const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
if (url.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && loopback && url.protocol === 'http:')) {
  throw new Error('HTTPS wajib digunakan di produksi; HTTP pengembangan hanya untuk loopback.');
}
if (configuredSecret.length < 32 || new Set(configuredSecret).size < 10 || /^(change|replace|example|your[-_ ]|better-auth-secret)/i.test(configuredSecret)) {
  throw new Error('Gunakan BETTER_AUTH_SECRET acak yang kuat (minimal 32 karakter).');
}
if (process.env.AUTH_ALLOW_SIGNUP && !['true', 'false'].includes(process.env.AUTH_ALLOW_SIGNUP)) {
  throw new Error('AUTH_ALLOW_SIGNUP harus true atau false.');
}
export const authOrigin = url.origin;
export const authSecret = configuredSecret;
export const allowSignup = process.env.AUTH_ALLOW_SIGNUP === 'true';

export const auth = betterAuth({
  appName: 'FO018',
  baseURL: authOrigin,
  basePath: '/api/auth',
  secret: authSecret,
  trustedOrigins: [authOrigin],
  database: prismaAdapter(db, { provider: 'postgresql' }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: !allowSignup,
    requireEmailVerification: false,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    autoSignIn: true,
    revokeSessionsOnPasswordReset: true,
  },
  session: {
    expiresIn: 8 * 60 * 60,
    disableSessionRefresh: true,
    deferSessionRefresh: true,
    cookieCache: { enabled: false },
  },
  user: { changeEmail: { enabled: false }, deleteUser: { enabled: false } },
  account: { accountLinking: { enabled: false } },
  // Our route applies atomic PostgreSQL limits without trusting client IP headers.
  rateLimit: { enabled: false },
  advanced: {
    useSecureCookies: url.protocol === 'https:',
    disableCSRFCheck: false,
    disableOriginCheck: false,
    ipAddress: { disableIpTracking: true },
    defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', path: '/' },
  },
  logger: { disabled: true },
});
