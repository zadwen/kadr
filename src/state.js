export const storageKey = 'kadr.viewer.v1';
const maxHistory = 100;
const cleanNumber = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;

export function readViewer(raw) {
  let value;
  try { value = JSON.parse(raw); } catch { value = null; }
  return {
    locale: value?.locale === 'ar' ? 'ar' : 'en',
    savedIds: [...new Set(Array.isArray(value?.savedIds) ? value.savedIds.filter((id) => typeof id === 'string') : [])],
    history: (Array.isArray(value?.history) ? value.history : []).slice(0, maxHistory).flatMap((item) => {
      if (typeof item?.id !== 'string' || typeof item.episodeId !== 'string') return [];
      const duration = cleanNumber(item.duration);
      const position = duration ? Math.min(cleanNumber(item.position), duration) : cleanNumber(item.position);
      return [{ id: item.id, episodeId: item.episodeId, position, duration, completed: item.completed === true }];
    }),
  };
}

export function updateProgress(history, id, episodeId, progress) {
  const position = cleanNumber(progress.position);
  const duration = cleanNumber(progress.duration);
  if (!duration || (!progress.completed && position < 0.5)) return history;
  return [{
    id, episodeId, position: Math.min(position, duration), duration, completed: progress.completed === true,
  }, ...history.filter((item) => item.id !== id || item.episodeId !== episodeId)].slice(0, maxHistory);
}

const pages = new Set(['home', 'anime', 'movies', 'series', 'search', 'library', 'profile']);

export function routeFromHash(hash) {
  const [page, marker, id] = hash.replace(/^#\/?/, '').split('/');
  return { page: pages.has(page) ? page : 'home', detail: marker === 'title' && /^[a-z0-9_-]+$/i.test(id || '') ? id : null };
}
