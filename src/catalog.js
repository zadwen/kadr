export const EMPTY_CATALOG = { titles: [], featured: [], sections: [] };

const categories = new Set(['anime', 'movie', 'series']);
const validId = (value) => typeof value === 'string' && /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i.test(value);

export function safeResource(value) {
  if (typeof value !== 'string' || /[\u0000-\u0020\\]/.test(value)) return '';
  if (/^\/(?!\/)/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function normalizeCatalog(data) {
  if (!Array.isArray(data?.titles)) throw new Error('Invalid catalog');
  const ids = new Set();
  const titles = [];
  for (const entry of data.titles) {
    if (!entry || !validId(entry.id) || ids.has(entry.id) || !categories.has(entry.category)
      || typeof entry.title !== 'string' || !Array.isArray(entry.episodes)) continue;
    const episodeIds = new Set();
    const episodes = [];
    for (const episode of entry.episodes) {
      const src = safeResource(episode?.src);
      if (!src || !validId(episode.id) || episodeIds.has(episode.id) || typeof episode.title !== 'string') continue;
      const captions = (Array.isArray(episode.captions) ? episode.captions : []).flatMap((track) => {
        const source = safeResource(track?.src);
        return source && typeof track.lang === 'string' && typeof track.label === 'string'
          ? [{ src: source, lang: track.lang, label: track.label }] : [];
      });
      episodeIds.add(episode.id);
      episodes.push({ ...episode, src, captions });
    }
    if (!episodes.length) continue;
    const poster = safeResource(entry.poster) || '/art/fallback.webp';
    const backdrop = safeResource(entry.backdrop) || poster;
    ids.add(entry.id);
    titles.push({ ...entry, episodes, poster, backdrop, creditUrl: safeResource(entry.creditUrl) });
  }
  const listedIds = (entries) => [...new Set(Array.isArray(entries) ? entries.filter((id) => ids.has(id)) : [])];
  const featured = listedIds(data.featured);
  const sections = (Array.isArray(data.sections) ? data.sections : []).flatMap((section) => {
    if (!validId(section?.id) || typeof section.title !== 'string') return [];
    const sectionIds = listedIds(section.ids);
    return sectionIds.length ? [{ ...section, ids: sectionIds }] : [];
  });
  return { titles, featured, sections };
}

export function selectEpisode(title, requested, history) {
  const exact = title.episodes.find((episode) => episode.id === requested);
  if (exact) return exact;
  const latest = history.find((item) => item.id === title.id);
  const index = title.episodes.findIndex((episode) => episode.id === latest?.episodeId);
  if (index < 0) return title.episodes[0];
  return title.episodes[index + Number(latest.completed)] ?? title.episodes[index];
}
