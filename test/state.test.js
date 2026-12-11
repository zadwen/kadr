import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCatalog, safeResource, selectEpisode } from '../src/catalog.js';
import { readViewer, routeFromHash, updateProgress } from '../src/state.js';

test('viewer recovery preserves valid local history and preferences', () => {
  assert.deepEqual(readViewer('{'), { locale: 'en', savedIds: [], history: [] });
  const viewer = readViewer(JSON.stringify({
    locale: 'ar', savedIds: ['film', 'film', 42],
    history: [{ id: 'film', episodeId: 'part-1', position: 120, duration: 90, completed: true }, null],
  }));
  assert.deepEqual(viewer, {
    locale: 'ar', savedIds: ['film'], history: [
      { id: 'film', episodeId: 'part-1', position: 90, duration: 90, completed: true },
    ],
  });
});

test('progress is per episode and a completed episode advances playback', () => {
  const title = { id: 'series', episodes: [{ id: 'one' }, { id: 'two' }] };
  let history = updateProgress([], title.id, 'one', { position: 8, duration: 30 });
  assert.equal(selectEpisode(title, null, history).id, 'one');
  history = updateProgress(history, title.id, 'one', { position: 30, duration: 30, completed: true });
  assert.equal(history.length, 1);
  assert.equal(selectEpisode(title, null, history).id, 'two');
  assert.equal(selectEpisode(title, 'one', history).id, 'one');
  assert.equal(updateProgress(history, title.id, 'two', { position: 0, duration: 30 }), history);
});

test('catalog drops unplayable records and keeps curated lists consistent', () => {
  const catalog = normalizeCatalog({
    titles: [
      { id: 'valid', title: 'Valid', category: 'movie', episodes: [{ id: 'one', title: 'First', src: '/media/test.mp4' }] },
      { id: 'bad', title: 'Missing stream', category: 'movie', episodes: [{ id: 'two', title: 'Second', src: 'http://example.test' }] },
    ],
    featured: ['valid', 'bad', 'valid'],
    sections: [{ id: 'first', title: 'First', ids: ['valid', 'bad'] }, { id: 'empty', title: 'Empty', ids: ['bad'] }],
  });
  assert.deepEqual(catalog.featured, ['valid']);
  assert.equal(catalog.titles.length, 1);
  assert.deepEqual(catalog.sections.map((section) => section.ids), [['valid']]);
  assert.equal(safeResource('//example.test/video.mp4'), '');
  assert.equal(safeResource('https://private@example.test/video.mp4'), '');
  assert.equal(safeResource('https://example.test/video.mp4'), 'https://example.test/video.mp4');
});

test('hash routes resolve only supported screens and identifier formats', () => {
  assert.deepEqual(routeFromHash('#anime/title/kobutori'), { page: 'anime', detail: 'kobutori' });
  assert.deepEqual(routeFromHash('#unknown/title/invalid%20id'), { page: 'home', detail: null });
});
