import { fetchCatalogJson } from './catalog-feed.js';
import { normalizeCatalog, safeResource } from './catalog.js';

export const BLENDER_ORIGIN = 'https://video.blender.org';
const playlist = 'd75ffe5c-d9a4-4aa8-b77a-7b2f17ba0972';
const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const licenses = new Map([[1, 'Creative Commons Attribution'], [2, 'Creative Commons Attribution–ShareAlike']]);

function blenderResource(value) {
  const path = safeResource(value);
  if (!path) return '';
  const url = new URL(path, BLENDER_ORIGIN);
  return url.origin === BLENDER_ORIGIN ? url.href : '';
}

export function openMovieRecord(video) {
  if (video?.channel?.name !== 'blender_open_movies' || !uuidPattern.test(video.uuid)
    || !licenses.has(video.licence?.id) || typeof video.name !== 'string' || !Number.isFinite(video.duration)) return null;
  const files = (Array.isArray(video.files) ? video.files : []).filter((file) => file.hasVideo && blenderResource(file.fileUrl)
    && new URL(file.fileUrl, BLENDER_ORIGIN).pathname.endsWith('.mp4'));
  const file = files.find((option) => option.resolution?.id === 720) || files.at(-1);
  if (!file) return null;
  const src = blenderResource(file.fileUrl);
  const id = `blender-${video.uuid}`;
  return {
    id, title: video.name, titleAr: video.name, category: 'movie',
    description: '', genre: 'Open film', genreAr: 'فيلم مفتوح الترخيص',
    duration: `${Math.max(1, Math.round(video.duration / 60))} min`,
    poster: blenderResource(video.thumbnailPath), backdrop: blenderResource(video.previewPath),
    credit: 'Blender Foundation', creditUrl: `${BLENDER_ORIGIN}/videos/watch/${video.uuid}`,
    license: licenses.get(video.licence.id),
    episodes: [{ id: 'film', title: video.name, duration: video.duration, src }],
  };
}

export async function fetchOpenMovies(base) {
  const options = { timeout: 3500 };
  const index = await fetchCatalogJson(`${BLENDER_ORIGIN}/api/v1/video-playlists/${playlist}/videos?count=50`, options);
  if (!Array.isArray(index?.data)) throw new Error('Invalid Blender playlist response');
  const sourceKey = (url) => url.replace(/-\d+\.mp4$/, '.mp4');
  const entries = base.titles.flatMap((title) => title.episodes).map((episode) => episode.src);
  const candidates = index.data.map((item) => item.video).filter((video) =>
    uuidPattern.test(video?.uuid) && !entries.some((src) => src.includes(video.uuid))
      && typeof video.name === 'string' && !video.name.startsWith('Big Buck Bunny 60fps'));
  const results = await Promise.allSettled(candidates.slice(0, 10).map(({ uuid }) =>
    fetchCatalogJson(`${BLENDER_ORIGIN}/api/v1/videos/${uuid}`, options).then(openMovieRecord)));
  const knownSources = new Set(entries.map(sourceKey));
  const titles = results.flatMap((result) => {
    const title = result.status === 'fulfilled' && result.value;
    if (!title) return [];
    const key = sourceKey(title.episodes[0].src);
    if (knownSources.has(key)) return [];
    knownSources.add(key);
    return [title];
  });
  if (results.length && results.every((result) => result.status === 'rejected')) {
    throw new Error('Blender video details unavailable');
  }
  return normalizeCatalog({
    titles, featured: [],
    sections: [{ id: 'blender-open-movies', title: 'Blender Open Movies', titleAr: 'أفلام بلندر المفتوحة', ids: titles.map(({ id }) => id) }],
  });
}
