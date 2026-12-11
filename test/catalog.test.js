import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { normalizeCatalog } from '../src/catalog.js';
import { createServer } from '../server.js';

const jsonPath = new URL('../public/data/catalog.json', import.meta.url);
const catalog = JSON.parse(await readFile(jsonPath, 'utf8'));

test('every published title and episode survives catalog normalization with its assets', async () => {
  const normalized = normalizeCatalog(catalog);
  assert.deepEqual(new Set(normalized.titles.map((title) => title.category)), new Set(['anime', 'movie', 'series']));
  assert.equal(normalized.titles.length, catalog.titles.length);
  let arabicTracks = 0;
  for (const [index, title] of normalized.titles.entries()) {
    assert.ok(title.credit && title.license && title.titleAr && title.descriptionAr, title.id);
    assert.ok(title.episodes.length === catalog.titles[index].episodes.length, title.id);
    for (const asset of [title.poster, title.backdrop, ...title.episodes.map((episode) => episode.src)]) {
      if (asset.startsWith('/')) await access(new URL(`../public${asset}`, import.meta.url));
    }
    for (const episode of title.episodes) {
      for (const track of episode.captions) {
        const contents = await readFile(new URL(`../public${track.src}`, import.meta.url), 'utf8');
        assert.match(contents, /^WEBVTT/);
        assert.match(contents, / --> /);
        arabicTracks += Number(track.lang === 'ar');
      }
    }
  }
  assert.ok(arabicTracks >= 2);
  assert.ok(normalized.titles.some((title) => title.category === 'series' && title.episodes.length > 1));
});

test('API serves catalog, range media and a strict production policy', async () => {
  const server = await createServer({ dist: new URL('../public/', import.meta.url).pathname });
  try {
    const health = await server.inject('/health');
    assert.equal(health.statusCode, 200);
    assert.deepEqual(health.json(), { status: 'ok' });
    assert.match(health.headers['content-security-policy'], /frame-ancestors 'none'/);
    const response = await server.inject('/api/catalog');
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().titles.length, catalog.titles.length);
    assert.equal((await server.inject('/api/titles/no-such-title')).statusCode, 404);
    const stream = await server.inject({ url: '/media/kobutori.mp4', headers: { range: 'bytes=0-1023' } });
    assert.equal(stream.statusCode, 206);
    assert.equal(stream.headers['content-type'], 'video/mp4');
    assert.equal(stream.rawPayload.length, 1024);
  } finally {
    await server.close();
  }
});
