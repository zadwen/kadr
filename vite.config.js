import { defineConfig, loadEnv } from 'vite';
import { BLENDER_ORIGIN } from './src/blender-feed.js';
import { catalogFeedUrl } from './src/catalog-feed.js';
import { documentPolicy } from './security-policy.js';

export default defineConfig(({ mode }) => {
  const rawFeed = loadEnv(mode, process.cwd(), 'VITE_').VITE_KADR_CATALOG_URL;
  const feed = catalogFeedUrl(rawFeed);
  if (rawFeed && !feed) throw new Error('VITE_KADR_CATALOG_URL must use HTTPS');
  const origins = feed ? [BLENDER_ORIGIN, new URL(feed).origin] : [BLENDER_ORIGIN];
  const policy = documentPolicy.replace("connect-src 'self'", `connect-src 'self' ${origins.join(' ')}`);
  return {
    base: './',
    plugins: [{
      name: 'kadr-content-policy',
      apply: 'build',
      transformIndexHtml: () => [{
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      }],
    }],
  };
});
