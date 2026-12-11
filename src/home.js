const glyphs = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/>',
  library: '<path d="M5 5h11v16l-5.5-3.5L5 21zM9 2h10v16"/>',
  profile: '<circle cx="12" cy="8" r="3.2"/><path d="M4.8 21v-2a5 5 0 0 1 5-5h4.4a5 5 0 0 1 5 5v2"/>',
  play: '<path fill="currentColor" stroke-linejoin="round" d="M8 5v14l11-7z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  left: '<path d="m14.5 6-6 6 6 6"/>',
  right: '<path d="m9.5 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="3.5" ry="9"/><path d="M3 12h18"/>',
  film: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4m-4 8h4m10-8h4m-4 8h4"/>',
  captions: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10a2 2 0 1 0 0 4m6-4a2 2 0 1 0 0 4"/>',
  sparkle: '<path fill="currentColor" d="M12 3c0 6-3 9-9 9 6 0 9 3 9 9 0-6 3-9 9-9-6 0-9-3-9-9z"/>',
};

const escapeMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => escapeMap[character]);
}

export function icon(name) {
  const glyph = glyphs[name];
  return glyph ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyph}</svg>` : '';
}

const t = (locale, en, ar) => locale === 'ar' ? ar : en;
const titleText = (title, locale) => t(locale, title.title, title.titleAr || title.title);
const eps = title => title.episodes || [];
const categoryText = (category, locale) => ({
  anime: t(locale, 'Anime', 'أنمي'),
  movie: t(locale, 'Movie', 'فيلم'),
  series: t(locale, 'Series', 'مسلسل'),
})[category] || t(locale, 'Film', 'فيلم');

function safeArt(path) {
  if (typeof path !== 'string') return '';
  if (/^\/(?!\/)[\w./-]+$/.test(path)) return escapeHTML(path);
  try {
    const url = new URL(path);
    return url.protocol === 'https:' ? escapeHTML(url.href) : '';
  } catch {
    return '';
  }
}

function safeLink(path) {
  if (typeof path !== 'string') return '';
  try {
    const url = new URL(path);
    return url.protocol === 'https:' ? escapeHTML(url.href) : '';
  } catch {
    return '';
  }
}

const label = (locale, en, ar) => escapeHTML(t(locale, en, ar));
const sitePages = {
  home: ['Home', 'الرئيسية', 'home'],
  anime: ['Anime', 'أنمي', 'film'],
  movies: ['Movies', 'الأفلام', 'film'],
  series: ['TV Series', 'المسلسلات', 'film'],
  search: ['Search', 'بحث', 'search'],
  library: ['Library', 'مكتبتي', 'library'],
  profile: ['Profile', 'ملفي', 'profile'],
};

const logoMark = '<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><rect x="1" y="1" width="34" height="34" rx="9" fill="currentColor"/><path d="M14 10.5 25 18l-11 7.5z" fill="#17120a"/></svg>';

function artwork(path, classes, { eager = false, priority = false } = {}) {
  const url = safeArt(path);
  return url
    ? `<img class="${classes}" src="${url}" alt="" ${eager ? 'loading="eager"' : 'loading="lazy"'}${priority ? ' fetchpriority="high"' : ''} decoding="async" draggable="false">`
    : `<span class="${classes} artwork-placeholder" aria-hidden="true">${icon('film')}</span>`;
}

function navButton(id, active, locale, extra = '') {
  const [en, ar, glyph] = sitePages[id];
  const name = label(locale, en, ar);
  return `<button type="button" class="${extra}" data-action="navigate" data-page="${id}" ${active === id ? 'aria-current="page"' : ''} aria-label="${name}">
    ${icon(glyph)}<span>${name}</span>
  </button>`;
}

function header(page, locale) {
  const browse = ['home', 'anime', 'movies', 'series'];
  return `<header class="app-header">
    <div class="app-header__inner">
      <button type="button" class="wordmark" data-action="navigate" data-page="home" aria-label="KADR · ${label(locale, ...sitePages.home)}">${logoMark}<span dir="ltr">KADR<span class="wordmark__period">.</span></span></button>
      <nav class="primary-nav" aria-label="${label(locale, 'Browse', 'تصفّح')}">
        ${browse.map(id => navButton(id, page, locale, 'primary-nav__button')).join('')}
      </nav>
      <div class="header-actions">
        ${navButton('search', page, locale, 'header-action header-search')}
        ${navButton('library', page, locale, 'header-action header-library')}
        <span class="header-divider" aria-hidden="true"></span>
        <button type="button" class="header-action language-button" data-action="locale" data-locale="${t(locale, 'ar', 'en')}" aria-label="${label(locale, 'Switch language to Arabic', 'التبديل إلى الإنجليزية')}">${icon('globe')}<span>${t(locale, '<span lang="ar">عربي</span>', '<span lang="en">EN</span>')}</span></button>
        <button type="button" class="header-avatar" data-action="navigate" data-page="profile" aria-label="${label(locale, ...sitePages.profile)}" ${page === 'profile' ? 'aria-current="page"' : ''}>${icon('profile')}</button>
      </div>
    </div>
    <nav class="mobile-categories" aria-label="${label(locale, 'Browse', 'تصفّح')}">
      ${browse.map(id => navButton(id, page, locale, 'mobile-categories__button')).join('')}
    </nav>
  </header>`;
}

function mobileNav(page, locale) {
  return `<nav class="mobile-nav" aria-label="${label(locale, 'Main navigation', 'القائمة الرئيسية')}">
    ${['home', 'search', 'library', 'profile'].map(id => navButton(id, ['anime', 'movies', 'series'].includes(page) ? 'home' : page, locale, 'mobile-nav__button')).join('')}
  </nav>`;
}

function durationText(duration, locale) {
  return t(locale, duration, typeof duration === 'string' ? duration.replace(/\bmin\b/g, 'دقيقة').replace(/\bh\b/g, 'ساعة') : duration);
}

function genreText(title, locale) {
  const genre = t(locale, title.genre, title.genreAr || title.genre);
  return Array.isArray(genre) ? genre.join(t(locale, ', ', '، ')) : genre;
}

function hasArabic(title) {
  return eps(title).some(episode => (episode.captions || []).some?.(track => (track.language || track.lang || track.srclang) === 'ar'));
}

function meta(title, locale, includeGenre = true) {
  const episodes = eps(title).length;
  const runTime = title.category === 'series' && episodes > 1
    ? t(locale, `${episodes} episodes`, title.durationAr || `${episodes} حلقات`)
    : t(locale, title.duration, title.durationAr || durationText(title.duration, locale));
  return `<div class="title-meta">
    ${[title.year, includeGenre ? genreText(title, locale) : '', runTime, title.rating].filter(Boolean).map(value => `<span>${escapeHTML(value)}</span>`).join('')}
  </div>`;
}

function playButton(title, locale, episodeId = '', name = label(locale, 'Watch now', 'شاهد الآن')) {
  return `<button type="button" class="button button--primary" data-action="play" data-id="${escapeHTML(title.id)}"${episodeId ? ` data-episode="${escapeHTML(episodeId)}"` : ''}>${icon('play')}<span>${name}</span></button>`;
}

function saveButton(title, locale, saved, showLabel = false) {
  const text = saved
    ? label(locale, 'Saved to library', 'محفوظ في مكتبتي')
    : label(locale, 'Add to library', 'أضف إلى مكتبتي');
  return `<button type="button" class="button button--quiet ${showLabel ? '' : 'button--icon'}" data-action="save" data-id="${escapeHTML(title.id)}" aria-label="${text}" aria-pressed="${saved}" title="${text}">${icon(saved ? 'check' : 'plus')}${showLabel ? `<span>${text}</span>` : ''}</button>`;
}

function hero(title, featured, locale, activeIndex, saved) {
  const titleName = escapeHTML(titleText(title, locale));
  const sub = label(locale, title.description, title.descriptionAr || title.description);
  return `<section class="hero" aria-labelledby="hero-title">
    ${artwork(title.backdrop || title.poster, 'hero__art', { eager: true, priority: true })}
    <div class="hero__shadow" aria-hidden="true"></div>
    <div class="hero__body">
      <div class="hero__copy">
        <div class="hero__spotlight">${icon('sparkle')}${label(locale, 'Featured', 'مختارات')}</div>
        <h1 id="hero-title">${titleName}</h1>
        ${meta(title, locale)}
        <p class="hero__description">${sub}</p>
        <div class="hero__actions">
          ${playButton(title, locale)}
          <button type="button" class="button button--quiet" data-action="detail" data-id="${escapeHTML(title.id)}">${icon('info')}<span>${label(locale, 'More info', 'التفاصيل')}</span></button>
          ${saveButton(title, locale, saved)}
        </div>
      </div>
      ${featured.length > 1 ? `<div class="hero-featured" aria-label="${label(locale, 'Featured titles', 'العناوين المختارة')}">
        <div class="hero-featured__images">
          ${featured.map((entry, index) => {
            const name = escapeHTML(titleText(entry, locale));
            return `<button type="button" class="hero-featured__button" data-action="feature" data-index="${index}" aria-label="${name}" title="${name}" aria-pressed="${index === activeIndex}">
              ${artwork(entry.backdrop || entry.poster, 'hero-featured__art', { eager: true })}
              ${index === activeIndex ? `<span class="hero-featured__play">${icon('play')}</span>` : ''}
            </button>`;
          }).join('')}
        </div>
      </div>` : ''}
    </div>
  </section>`;
}

function poster(title, locale, savedIds) {
  const name = escapeHTML(titleText(title, locale));
  const type = escapeHTML(categoryText(title.category, locale));
  const genre = escapeHTML(genreText(title, locale));
  const saved = savedIds.includes(title.id);
  return `<article class="poster-card">
    <button type="button" class="poster-card__button" data-action="detail" data-id="${escapeHTML(title.id)}" aria-label="${name}">
      <span class="poster-card__media">
        ${artwork(title.poster || title.backdrop, 'poster-card__image')}
        <span class="poster-card__badge">${type}</span>
        ${saved ? `<span class="poster-card__saved" aria-label="${label(locale, 'Saved', 'محفوظ')}">${icon('check')}</span>` : ''}
        <span class="poster-card__hover">${icon('play')}</span>
      </span>
      <span class="poster-card__title">${name}</span>
      <span class="poster-card__meta">${genre && genre !== type ? genre : type}${title.year ? `<span aria-hidden="true"> · </span>${escapeHTML(title.year)}` : ''}</span>
    </button>
  </article>`;
}

function railControl(direction, locale) {
  const back = direction === -1;
  return `<button type="button" class="rail-arrow" data-action="rail" data-direction="${direction}" aria-label="${back ? label(locale, 'Scroll back', 'السابق') : label(locale, 'Scroll forward', 'التالي')}">${icon(back ? 'left' : 'right')}</button>`;
}

function rail(section, titles, locale, savedIds) {
  if (!titles.length) return '';
  const heading = label(locale, section.title, section.titleAr || section.title);
  return `<section class="rail" aria-label="${heading}">
    <div class="rail__heading">
      <h2>${heading}</h2>
      ${titles.length > 2 ? `<div class="rail__actions">${railControl(-1, locale)}${railControl(1, locale)}</div>` : ''}
    </div>
    <div class="rail__track" data-rail>
      ${titles.map(title => poster(title, locale, savedIds)).join('')}
    </div>
  </section>`;
}

export function scrollRail(button) {
  const track = button.closest('.rail')?.querySelector('.rail__track');
  if (!track) return;
  const direction = Number(button.dataset.direction);
  const rtl = getComputedStyle(track).direction === 'rtl';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollBy({ left: direction * track.clientWidth * (rtl ? -0.86 : 0.86), behavior: reducedMotion ? 'auto' : 'smooth' });
}

function formatTime(seconds) {
  const sec = Math.floor(Number(seconds));
  const minutes = Math.floor(sec / 60);
  return `${minutes}:${String(sec % 60).padStart(2, '0')}`;
}

function progressRail(history, titles, locale) {
  const entries = history.reduce((items, entry) => {
    const title = titles.get(entry.id || entry.titleId);
    const episodeId = entry.episodeId || entry.episode;
    const episode = title && (eps(title).find(item => item.id === episodeId) || (!episodeId ? eps(title)[0] : null));
    const seconds = Number(entry.position);
    const length = Number(entry.duration);
    if (title && episode && !entry.completed && seconds > 0 && !items.some(item => item.title.id === title.id)) {
      items.push({ title, episode, seconds, length });
    }
    return items;
  }, []);
  if (!entries.length) return '';
  return `<section class="rail continue-rail" aria-label="${label(locale, 'Continue watching', 'متابعة المشاهدة')}">
    <div class="rail__heading"><h2>${label(locale, 'Continue watching', 'متابعة المشاهدة')}</h2></div>
    <div class="rail__track" data-rail>
      ${entries.map(({ title, episode, seconds, length }) => `<article class="resume-card">
        <button type="button" class="resume-card__button" data-action="play" data-id="${escapeHTML(title.id)}" data-episode="${escapeHTML(episode.id)}">
          <span class="resume-card__artbox">${artwork(title.backdrop || title.poster, 'resume-card__art')}<span class="resume-card__play">${icon('play')}</span></span>
          <span class="resume-card__copy">
            <span class="resume-card__title">${escapeHTML(titleText(title, locale))}</span>
            ${title.category === 'series' ? `<span class="resume-card__episode">${escapeHTML(titleText(episode, locale))}</span>` : ''}
            <span class="resume-card__time" dir="ltr">${formatTime(seconds)}${length > 0 ? ` / ${formatTime(length)}` : ''}</span>
            <progress aria-label="${label(locale, 'Playback progress', 'تقدّم المشاهدة')}" value="${Math.min(seconds, length > 0 ? length : seconds)}" max="${length > 0 ? length : seconds}"></progress>
          </span>
        </button>
        <button type="button" class="resume-card__dismiss" data-action="dismiss-history" data-id="${escapeHTML(title.id)}" data-episode="${escapeHTML(episode.id)}" aria-label="${label(locale, 'Remove from continue watching', 'حذف من متابعة المشاهدة')}">${icon('close')}</button>
      </article>`).join('')}
    </div>
  </section>`;
}

function emptyState(kind, locale) {
  const messages = {
    search: ['No matches found', 'لا توجد نتائج', 'Try a different title or genre.', 'جرّب البحث بعنوان أو تصنيف مختلف.', 'search'],
    library: ['Your library is empty', 'مكتبتك فارغة', 'Save titles to find them here later.', 'احفظ العناوين لتجدها هنا لاحقًا.', 'library'],
    category: ['No titles available', 'لا توجد عناوين', '', '', 'film'],
  };
  const [en, ar, bodyEn, bodyAr, glyph] = messages[kind];
  return `<div class="empty-state"><div class="empty-state__icon">${icon(glyph)}</div><h2>${label(locale, en, ar)}</h2>${bodyEn ? `<p>${label(locale, bodyEn, bodyAr)}</p>` : ''}${kind === 'library' ? `<button type="button" class="button button--primary" data-action="navigate" data-page="home">${label(locale, 'Browse titles', 'تصفّح العناوين')}</button>` : ''}</div>`;
}

function grid(titles, locale, savedIds, empty = 'category') {
  return titles.length
    ? `<div class="poster-grid">${titles.map(title => poster(title, locale, savedIds)).join('')}</div>`
    : emptyState(empty, locale);
}

export function renderSearchResults({ catalog, locale = 'en', query = '', savedIds = [] }) {
  const normalized = text => String(text ?? '').normalize('NFKD').replace(/\p{Mark}/gu, '').toLocaleLowerCase();
  const tokens = normalized(query).trim().split(/\s+/).filter(Boolean);
  const matches = (catalog?.titles || []).filter(title => {
    const words = [title.title, title.titleAr, title.genre, title.genreAr, title.year, title.category, categoryText(title.category, locale)].map(normalized).join(' ');
    return tokens.every(token => words.includes(token));
  });
  return grid(matches, locale, savedIds, 'search');
}

function searchView(catalog, locale, savedIds, query) {
  return `<div class="screen-wrap search-screen">
    <h1>${label(locale, 'Search', 'بحث')}</h1>
    <div class="search-box">${icon('search')}
      <input id="search-input" type="search" enterkeyhint="search" autocomplete="off" placeholder="${label(locale, 'Search titles, genres, or years', 'ابحث بالعنوان أو التصنيف أو السنة')}" aria-label="${label(locale, 'Search catalog', 'بحث في الكتالوج')}" value="${escapeHTML(query)}">
    </div>
    <div id="search-results" role="region" aria-label="${label(locale, 'Search results', 'نتائج البحث')}">${renderSearchResults({ catalog, locale, query, savedIds })}</div>
  </div>`;
}

function profileView(locale) {
  return `<div class="screen-wrap profile-screen">
    <h1>${label(locale, 'Profile', 'ملفي')}</h1>
    <div class="profile-card">
      <div class="profile-avatar">${icon('profile')}</div>
      <p>${label(locale, 'Library and playback progress are saved on this device.', 'تُحفَظ مكتبتك وتقدّم المشاهدة على هذا الجهاز.')}</p>
    </div>
    <h2>${label(locale, 'Settings', 'الإعدادات')}</h2>
    <div class="profile-settings">
      <div class="profile-settings__row">
        <span>${icon('globe')}${label(locale, 'App language', 'لغة التطبيق')}</span>
        <div class="language-options" aria-label="${label(locale, 'App language', 'لغة التطبيق')}">
          <button type="button" data-action="locale" data-locale="en" aria-pressed="${locale === 'en'}" lang="en">English</button>
          <button type="button" data-action="locale" data-locale="ar" aria-pressed="${locale === 'ar'}" lang="ar">العربية</button>
        </div>
      </div>
    </div>
  </div>`;
}

function detailModal(title, locale, savedIds, history) {
  if (!title) return '';
  const titleId = escapeHTML(title.id);
  const resume = history.find(entry => (entry.id || entry.titleId) === title.id && !entry.completed && entry.position > 0);
  const episodeId = resume?.episodeId || resume?.episode;
  const credit = typeof title.credit === 'string' ? title.credit : title.credit?.name;
  const license = typeof title.license === 'string' ? title.license : title.license?.name;
  const creditLink = safeLink(title.creditUrl || title.source || title.credit?.url);
  const licenseLink = safeLink(title.licenseUrl || title.license?.url);
  return `<dialog class="title-detail" id="title-detail" data-detail-backdrop aria-modal="true" aria-labelledby="detail-title">
    <section class="title-detail__surface">
      <button type="button" class="detail-close" data-action="close-detail" aria-label="${label(locale, 'Close details', 'إغلاق التفاصيل')}">${icon('close')}</button>
      <div class="detail-art">
        ${artwork(title.backdrop || title.poster, 'detail-art__image', { eager: true })}
      </div>
      <div class="detail-copy">
        <span class="detail-category">${escapeHTML(categoryText(title.category, locale))}</span>
        <h2 id="detail-title">${escapeHTML(titleText(title, locale))}</h2>
        ${meta(title, locale)}
        <p class="detail-description">${label(locale, title.description, title.descriptionAr || title.description)}</p>
        <div class="detail-buttons">
          ${playButton(title, locale, episodeId, resume ? label(locale, 'Resume', 'متابعة') : label(locale, 'Watch now', 'شاهد الآن'))}
          ${saveButton(title, locale, savedIds.includes(title.id), true)}
        </div>
        ${hasArabic(title) ? `<p class="detail-caption-info">${icon('captions')}${label(locale, 'Arabic subtitles available', 'تتوفر ترجمة عربية')}</p>` : ''}
        ${title.category === 'series' || eps(title).length > 1 ? `<div class="detail-episodes">
          <h3>${label(locale, 'Episodes', 'الحلقات')}</h3>
          ${eps(title).map((episode, index) => `<button type="button" class="episode-button" data-action="play" data-id="${titleId}" data-episode="${escapeHTML(episode.id)}">
            <span class="episode-button__number">${index + 1}</span>
            <span class="episode-button__title">${escapeHTML(titleText(episode, locale))}</span>
            <span class="episode-button__duration">${escapeHTML(t(locale, episode.duration, episode.durationAr || durationText(episode.duration, locale)))}</span>
            ${icon('play')}
          </button>`).join('')}
        </div>` : ''}
        ${credit || license ? `<div class="detail-credit">${creditLink && credit ? `<a href="${creditLink}" target="_blank" rel="noopener noreferrer">${escapeHTML(credit)}</a>` : escapeHTML(credit)}${credit && license ? ' <span>·</span> ' : ''}${licenseLink && license ? `<a href="${licenseLink}" target="_blank" rel="noopener noreferrer">${escapeHTML(license)}</a>` : escapeHTML(license)}</div>` : ''}
      </div>
    </section>
  </dialog>`;
}

export function renderApp({
  catalog, locale = 'en', page = 'home', featuredIndex = 0, query = '', savedIds = [], history = [], detail = null,
} = {}) {
  const entries = catalog?.titles || [];
  const titles = new Map(entries.map(title => [title.id, title]));
  const featured = (catalog?.featured || []).map(id => titles.get(id)).filter(Boolean);
  const index = featured[featuredIndex] ? featuredIndex : 0;
  const selected = featured[index] || entries[0];
  const layout = page === 'home' && selected ? ' app-shell--home' : '';
  let view;
  switch (page) {
    case 'home': {
      const rails = (catalog?.sections || []).map(section => rail(section, section.ids.map(id => titles.get(id)).filter(Boolean), locale, savedIds)).join('');
      view = selected ? `${hero(selected, featured, locale, index, savedIds.includes(selected.id))}
        <div class="home-content">${progressRail(history, titles, locale)}${rails}</div>`
        : `<div class="screen-wrap">${emptyState('category', locale)}</div>`;
      break;
    }
    case 'search':
      view = searchView(catalog, locale, savedIds, query);
      break;
    case 'library':
      view = `<div class="screen-wrap"><h1>${label(locale, 'Library', 'مكتبتي')}</h1>${progressRail(history, titles, locale)}${grid(savedIds.map(id => titles.get(id)).filter(Boolean), locale, savedIds, 'library')}</div>`;
      break;
    case 'profile':
      view = profileView(locale);
      break;
    default: {
      const current = sitePages[page] || sitePages.home;
      const filtered = entries.filter(title => title.category === (page === 'movies' ? 'movie' : page));
      view = `<div class="screen-wrap"><h1>${label(locale, ...current)}</h1>${grid(filtered, locale, savedIds)}</div>`;
    }
  }
  const openTitle = typeof detail === 'string' ? titles.get(detail) : detail;
  return `<div class="app-shell${layout}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}" lang="${locale === 'ar' ? 'ar' : 'en'}">
    ${header(page, locale)}
    <main id="main-content">${view}</main>
    ${mobileNav(page, locale)}
    ${detailModal(openTitle, locale, savedIds, history)}
  </div>`;
}
