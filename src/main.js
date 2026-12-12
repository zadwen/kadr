import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { fetchOpenMovies } from './blender-feed.js';
import { CATALOG_REFRESH_MS, combineCatalogs, fetchCatalogFeed } from './catalog-feed.js';
import { EMPTY_CATALOG, normalizeCatalog, selectEpisode } from './catalog.js';
import { readViewer, routeFromHash, storageKey, updateProgress } from './state.js';
import { renderApp, renderSearchResults, scrollRail } from './home.js';
import { mountPlayer } from './player.js';
import './base.css';
import './styles.css';
import './player.css';

const app = document.querySelector('#app');
const notice = document.querySelector('#app-notice');
const native = Capacitor.isNativePlatform();
let catalog = EMPTY_CATALOG;
let viewer = readViewer(null);
let route = routeFromHash(location.hash);
let featuredIndex = 0;
let query = '';
let activePlayer = null;
let detailOrigin = null;
let noticeTimer;
let pendingPersist = Promise.resolve();
let previousValue = '';
let ready = false;
let lastCatalogCheck = 0;
let refreshingCatalog = false;
let nativeProviderCatalog;
let nativeBlenderCatalog;

const translate = (en, ar) => viewer.locale === 'ar' ? ar : en;

async function loadViewer() {
  try {
    return native ? (await Preferences.get({ key: storageKey })).value : localStorage.getItem(storageKey);
  } catch { return null; }
}

function persist() {
  const value = JSON.stringify(viewer);
  if (value === previousValue) return;
  previousValue = value;
  if (native) {
    pendingPersist = pendingPersist.then(() => Preferences.set({ key: storageKey, value })).catch(() => {
      if (previousValue === value) previousValue = '';
    });
    return;
  }
  try { localStorage.setItem(storageKey, value); } catch { previousValue = ''; }
}

async function getCatalog({ allowBundled = true } = {}) {
  const local = new URL('./data/catalog.json', document.baseURI);
  const sources = native || import.meta.env.DEV ? [local] : [new URL('./api/catalog', document.baseURI)];
  if (allowBundled && !native && !import.meta.env.DEV) sources.push(local);
  let error;
  for (const url of sources) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 6500);
    try {
      const response = await fetch(url, { cache: 'no-cache', signal: timeout.signal });
      if (!response.ok) throw new Error('Catalog unavailable');
      const incoming = normalizeCatalog(await response.json());
      if (!incoming.titles.length) throw new Error('Catalog is empty');
      return incoming;
    } catch (failure) { error = failure; } finally { clearTimeout(timer); }
  }
  throw error;
}

function showNotice(text) {
  clearTimeout(noticeTimer);
  notice.textContent = text;
  notice.hidden = false;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 2300);
}

function setLocale() {
  document.documentElement.lang = viewer.locale;
  document.documentElement.dir = viewer.locale === 'ar' ? 'rtl' : 'ltr';
  document.title = translate('KADR — Independent streaming', 'كادر — بث مستقل');
}

function activeButton(action, data, value, episode) {
  return [...app.querySelectorAll(`[data-action="${action}"]`)].find((button) =>
    button.dataset[data] === value && (!episode || button.dataset.episode === episode));
}

function render() {
  const x = window.scrollX;
  const y = window.scrollY;
  const scrolls = [...app.querySelectorAll('.rail__track')].map((rail) => rail.scrollLeft);
  setLocale();
  app.innerHTML = renderApp({ catalog, ...viewer, query, featuredIndex, ...route });
  [...app.querySelectorAll('.rail__track')].forEach((rail, index) => { rail.scrollLeft = scrolls[index] || 0; });
  const detail = app.querySelector('#title-detail');
  if (detail instanceof HTMLDialogElement) {
    detail.showModal();
    detail.addEventListener('cancel', (event) => {
      event.preventDefault();
      go(route.page);
    });
    detail.addEventListener('click', (event) => {
      if (event.target === detail) go(route.page);
    });
  }
  window.scrollTo(x, y);
}

function go(page, id) {
  const next = { page, detail: id || null };
  if (route.page === next.page && route.detail === next.detail) {
    if (page === 'search') app.querySelector('#search-input')?.focus();
    return;
  }
  const target = `#${page}${id ? `/title/${id}` : ''}`;
  if (!id && route.detail && route.page === page) {
    if (history.state?.kadrDetail) {
      history.back();
      return;
    }
    history.replaceState(null, '', target);
  } else {
    history.pushState({ kadrDetail: Boolean(id) }, '', target);
  }
  updateRoute(next);
}

function updateRoute(next) {
  if (!ready || (route.page === next.page && route.detail === next.detail)) return;
  const previous = route;
  if (activePlayer) closePlayer(false);
  route = next;
  if (route.page !== previous.page) window.scrollTo(0, 0);
  render();
  if (route.detail) return;
  if (previous.detail && detailOrigin) {
    activeButton('detail', 'id', detailOrigin)?.focus({ preventScroll: true });
    detailOrigin = null;
  } else if (route.page === 'search') {
    app.querySelector('#search-input')?.focus();
  } else {
    const main = app.querySelector('#main-content');
    if (main) {
      main.tabIndex = -1;
      main.focus({ preventScroll: true });
    }
  }
}

function closePlayer(rerender = true) {
  if (!activePlayer) return;
  const { dialog, id, episodeId } = activePlayer;
  activePlayer = null;
  dialog.querySelector('video')?.pause();
  if (dialog.open) dialog.close();
  dialog.remove();
  persist();
  if (rerender) {
    render();
    const origin = activeButton('play', 'id', id, episodeId)
      || activeButton('play', 'id', id) || activeButton('detail', 'id', id);
    origin?.focus({ preventScroll: true });
  }
}

function play(id, requestedEpisode) {
  const title = catalog.titles.find((item) => item.id === id);
  if (!title) return;
  const episode = selectEpisode(title, requestedEpisode, viewer.history);
  const marker = viewer.history.find((item) => item.id === id && item.episodeId === episode.id);
  const next = title.episodes[title.episodes.indexOf(episode) + 1];
  closePlayer(false);
  const dialog = mountPlayer({
    title, episode, locale: viewer.locale,
    startAt: marker?.completed ? 0 : marker?.position || 0,
    onClose: () => { if (activePlayer?.dialog === dialog) closePlayer(); },
    onProgress: (progress) => {
      viewer.history = updateProgress(viewer.history, id, episode.id, progress);
      persist();
    },
    onNext: next ? () => play(id, next.id) : undefined,
  });
  activePlayer = { dialog, id, episodeId: episode.id };
  document.body.append(dialog);
  if (!dialog.open) dialog.showModal();
}

app.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, page, id, index, episode, locale } = button.dataset;
  switch (action) {
    case 'retry':
      void load();
      break;
    case 'navigate':
      event.preventDefault();
      go(page);
      break;
    case 'feature':
      featuredIndex = Number(index) || 0;
      render();
      activeButton('feature', 'index', index)?.focus({ preventScroll: true });
      break;
    case 'detail':
      detailOrigin = id;
      go(route.page, id);
      break;
    case 'close-detail':
      go(route.page);
      break;
    case 'play':
      play(id, episode);
      break;
    case 'save': {
      const saved = viewer.savedIds.includes(id);
      viewer.savedIds = saved ? viewer.savedIds.filter((value) => value !== id) : [...viewer.savedIds, id];
      persist();
      render();
      const surface = route.detail ? app.querySelector('#title-detail') : app;
      [...(surface?.querySelectorAll('[data-action="save"]') || [])]
        .find((item) => item.dataset.id === id)?.focus({ preventScroll: true });
      showNotice(saved ? translate('Removed from library', 'تمت الإزالة من مكتبتي')
        : translate('Added to library', 'تمت الإضافة إلى مكتبتي'));
      break;
    }
    case 'dismiss-history':
      viewer.history = viewer.history.filter((item) => item.id !== id || (episode && item.episodeId !== episode));
      persist();
      render();
      break;
    case 'locale':
      if (locale !== viewer.locale && ['ar', 'en'].includes(locale)) {
        viewer.locale = locale;
        notice.hidden = true;
        persist();
        render();
        activeButton('locale', 'locale', locale)?.focus({ preventScroll: true });
      }
      break;
    case 'rail':
      scrollRail(button);
      break;
  }
});

app.addEventListener('input', (event) => {
  if (event.target.id !== 'search-input') return;
  query = event.target.value;
  const results = app.querySelector('#search-results');
  if (results) results.innerHTML = renderSearchResults({ catalog, ...viewer, query });
});

const syncRoute = () => updateRoute(routeFromHash(location.hash));
window.addEventListener('popstate', syncRoute);
window.addEventListener('hashchange', syncRoute);
window.addEventListener('pagehide', persist);
document.addEventListener('keydown', (event) => {
  if (ready && event.key === '/' && !activePlayer && !route.detail
    && !event.target.closest('input, textarea, [contenteditable]')) {
    event.preventDefault();
    go('search');
  }
});

if (native) {
  void App.addListener('backButton', ({ canGoBack }) => {
    if (activePlayer) closePlayer();
    else if (route.detail) go(route.page);
    else if (canGoBack) history.back();
    else if (route.page !== 'home') go('home');
    else if (Capacitor.getPlatform() === 'android') void App.minimizeApp();
  });
  void App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) void refreshCatalog();
    else persist();
  });
}

async function refreshCatalog() {
  if (!ready || refreshingCatalog || document.visibilityState === 'hidden'
    || Date.now() - lastCatalogCheck < CATALOG_REFRESH_MS) return;
  refreshingCatalog = true;
  try {
    let next = await getCatalog({ allowBundled: false });
    const feed = import.meta.env.VITE_KADR_CATALOG_URL;
    if (native) {
      await Promise.all([
        feed && fetchCatalogFeed(feed).then((value) => { nativeProviderCatalog = value; })
          .catch((error) => console.warn('KADR kept the last available provider catalog', error)),
        fetchOpenMovies(next).then((value) => { nativeBlenderCatalog = value; })
          .catch((error) => console.warn('KADR kept the last available Blender catalog', error)),
      ]);
      next = [nativeProviderCatalog, nativeBlenderCatalog].filter(Boolean).reduce(combineCatalogs, next);
    }
    if (JSON.stringify(next) !== JSON.stringify(catalog)) {
      catalog = next;
      if (!activePlayer && !route.detail) {
        if (document.activeElement?.id === 'search-input') {
          const results = app.querySelector('#search-results');
          if (results) results.innerHTML = renderSearchResults({ catalog, ...viewer, query });
        } else render();
      }
    }
  } catch (error) {
    console.warn('KADR kept the last available catalog', error);
  } finally {
    lastCatalogCheck = Date.now();
    refreshingCatalog = false;
  }
}

document.addEventListener('visibilitychange', () => { void refreshCatalog(); });
window.addEventListener('online', () => { void refreshCatalog(); });
setInterval(() => { void refreshCatalog(); }, 60_000);

async function load() {
  app.innerHTML = `<p class="initial-status" role="status">${translate('Loading KADR…', 'جارٍ تحميل كادر…')}</p>`;
  try {
    const [loadedCatalog, rawViewer] = await Promise.all([getCatalog(), loadViewer()]);
    catalog = loadedCatalog;
    viewer = readViewer(rawViewer);
    previousValue = JSON.stringify(viewer);
    route = routeFromHash(location.hash);
    ready = true;
    render();
    if (native) void refreshCatalog();
    else lastCatalogCheck = Date.now();
  } catch (error) {
    console.error('KADR could not load', error);
    app.innerHTML = `<div class="initial-status"><p role="alert">${translate('KADR couldn’t load the catalog.', 'تعذّر تحميل الكتالوج.')}</p><button type="button" data-action="retry">${translate('Try again', 'حاول مجددًا')}</button></div>`;
  }
}

void load();
