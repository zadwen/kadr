import assert from 'node:assert/strict';
import test from 'node:test';
import { FEED_LIMIT, catalogFeedUrl, combineCatalogs, fetchCatalogFeed } from '../src/catalog-feed.js';
import { normalizeCatalog } from '../src/catalog.js';

const url = 'https://provider.example/catalog.json';
const movie = (id, src) => ({
  id, title: id, category: 'movie', episodes: [{ id: 'film', title: id, src }],
});
const payload = (title) => ({ titles: [title], sections: [], featured: [title.id] });

test('provider entries extend the catalog without replacing bundled titles', () => {
  const known = normalizeCatalog(payload(movie('existing', '/media/existing.mp4')));
  const feed = normalizeCatalog({
    titles: [movie('existing', 'https://provider.example/other.mp4'), movie('new', 'https://provider.example/new.mp4')],
    featured: ['new'],
  });
  const merged = combineCatalogs(known, feed);
  assert.deepEqual(merged.featured, ['existing', 'new']);
  assert.equal(merged.titles[0].episodes[0].src, '/media/existing.mp4');
  assert.equal(merged.titles[1].id, 'new');
});

test('automatic feeds accept direct HTTPS media and reject invalid or oversized snapshots', async () => {
  const load = (response) => fetchCatalogFeed(url, { fetcher: async () => response });
  const data = await load(Response.json(payload(movie('new', 'https://media.example/title.mp4'))));
  assert.equal(data.titles[0].episodes[0].src, 'https://media.example/title.mp4');
  await assert.rejects(load(Response.json(payload(movie('bad', '/media/title.mp4')))), /sources must use HTTPS/);
  await assert.rejects(load(new Response('x'.repeat(FEED_LIMIT + 1))), /exceeds the size limit/);
  await assert.rejects(load(new Response(null, { status: 503 })), /unavailable/);
  assert.equal(catalogFeedUrl('https://private@provider.example/catalog.json'), '');
  assert.equal(catalogFeedUrl('http://provider.example/catalog.json'), '');
});

test('the Blender integration accepts licensed videos from its official film channel', async () => {
  const { openMovieRecord } = await import('../src/blender-feed.js');
  const video = {
    uuid: '264ff760-803e-430e-8d81-15648e904183',
    name: 'Open film', duration: 200,
    channel: { name: 'blender_open_movies' }, licence: { id: 1 },
    files: [{ hasVideo: true, resolution: { id: 720 }, fileUrl: 'https://video.blender.org/object-storage/film.mp4' }],
  };
  assert.equal(openMovieRecord(video).episodes[0].src, video.files[0].fileUrl);
  assert.equal(openMovieRecord({ ...video, licence: { id: null } }), null);
  assert.equal(openMovieRecord({ ...video, channel: { name: 'unknown-uploader' } }), null);
  assert.equal(openMovieRecord({ ...video, files: [{ hasVideo: true, fileUrl: 'https://example.test/film.mp4' }] }), null);
});
