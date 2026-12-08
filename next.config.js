import { withSentryConfig } from '@sentry/nextjs/config';

const hasSentryAuthToken = Boolean(process.env.SENTRY_AUTH_TOKEN);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  images: {
    qualities: [100, 75],
  },
  // /api/openapi reads openapi.yml off disk at runtime; make sure the build
  // output tracer ships it alongside that route.
  outputFileTracingIncludes: {
    '/api/openapi': ['./openapi.yml'],
  },
};

export default withSentryConfig(nextConfig, {
  org: 'durable-quality',
  project: 'javascript-nextjs',
  sentryUrl: 'https://de.sentry.io',
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  ...(hasSentryAuthToken
    ? { widenClientFileUpload: true }
    : {
        sourcemaps: {
          disable: true,
        },
      }),
});
