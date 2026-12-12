import { normalizeCatalog, safeResource } from './catalog.js';

export const CATALOG_REFRESH_MS = 15 * 60 * 1000;
export const FEED_LIMIT = 2 * 1024 * 1024;

export function catalogFeedUrl(value) {
  const clean = safeResource(value);
  return clean.startsWith('https://') ? clean : '';
}

export function combineCatalogs(base, feed) {
  return normalizeCatalog({
    titles: [...base.titles, ...feed.titles],
    featured: [...base.featured, ...feed.featured],
    sections: [...base.sections, ...feed.sections.filter((section) =>
      !base.sections.some((existing) => existing.id === section.id))],
  });
}

export async function fetchCatalogJson(value, { fetcher = fetch, timeout = 8000 } = {}) {
  const url = catalogFeedUrl(value);
  if (!url) throw new Error('The provider catalog must use HTTPS');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetcher(url, { cache: 'no-cache', redirect: 'error', signal: controller.signal });
    if (!response.ok || !response.body) throw new Error('Provider catalog unavailable');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let total = 0;
    let payload = '';
    while (true) {
      const { value: chunk, done } = await reader.read();
      if (done) break;
      total += chunk.byteLength;
      if (total > FEED_LIMIT) {
        void reader.cancel();
        throw new Error('Provider catalog exceeds the size limit');
      }
      payload += decoder.decode(chunk, { stream: true });
    }
    return JSON.parse(payload + decoder.decode());
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCatalogFeed(value, options) {
  const catalog = normalizeCatalog(await fetchCatalogJson(value, options));
  if (!catalog.titles.length) throw new Error('Provider catalog has no playable titles');
  for (const title of catalog.titles) {
    for (const episode of title.episodes) {
      if (!catalogFeedUrl(episode.src)) throw new Error('Provider playback sources must use HTTPS');
    }
  }
  return catalog;
}
