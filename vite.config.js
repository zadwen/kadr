import { defineConfig } from 'vite';
import { documentPolicy } from './security-policy.js';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'kadr-content-policy',
    apply: 'build',
    transformIndexHtml: () => [{
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: documentPolicy },
      injectTo: 'head-prepend',
    }],
  }],
});
