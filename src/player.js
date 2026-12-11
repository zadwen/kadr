import { safeResource } from './catalog.js'

const copy = {
  en: {
    close: 'Close player',
    fullscreen: 'Full screen',
    captions: 'Subtitles',
    off: 'Off',
    next: 'Next episode',
    loading: 'Loading video…',
    unavailable: 'This video is currently unavailable.',
    error: 'Playback failed. Check your connection and try again.',
    captionsError: 'This subtitle track could not be loaded.',
    play: 'Play',
    retry: 'Try again',
  },
  ar: {
    close: 'إغلاق المشغّل',
    fullscreen: 'ملء الشاشة',
    captions: 'الترجمة',
    off: 'إيقاف',
    next: 'الحلقة التالية',
    loading: 'جارٍ تحميل الفيديو…',
    unavailable: 'هذا الفيديو غير متاح حاليًا.',
    error: 'تعذّر تشغيل الفيديو. تحقّق من الاتصال ثم أعد المحاولة.',
    captionsError: 'تعذّر تحميل ملف الترجمة.',
    play: 'تشغيل',
    retry: 'إعادة المحاولة',
  },
}

function createElement(tag, className, text) {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text) element.textContent = text
  return element
}

function createButton(label, className = 'watch-button') {
  const button = createElement('button', className, label)
  button.type = 'button'
  return button
}

function mediaUrl(value, localOnly = false) {
  const source = safeResource(value)
  if (!source) return ''
  const url = new URL(source, document.baseURI)
  const sameOrigin = url.protocol === location.protocol && url.host === location.host
  return !localOnly || sameOrigin ? url.href : ''
}

function canFullscreen(video, dialog) {
  return typeof video.webkitEnterFullscreen === 'function' ||
    (typeof dialog.requestFullscreen === 'function' && document.fullscreenEnabled)
}

let playerCount = 0

export function mountPlayer({ title, episode, onClose, onProgress, startAt = 0, onNext, locale = 'en' }) {
  const isArabic = locale.toLowerCase().split('-')[0] === 'ar'
  const ui = isArabic ? copy.ar : copy.en
  const titleText = isArabic ? title.titleAr || title.title : title.title
  const episodeText = isArabic ? episode.titleAr || episode.title : episode.title
  const source = mediaUrl(episode.src)
  const dialog = createElement('dialog', 'watch-player')
  dialog.dir = isArabic ? 'rtl' : 'ltr'
  dialog.lang = isArabic ? 'ar' : 'en'

  const header = createElement('header', 'watch-header')
  const heading = createElement('div', 'watch-heading')
  const titleElement = createElement('h2', 'watch-title', titleText)
  titleElement.id = `watch-title-${++playerCount}`
  titleElement.dir = 'auto'
  dialog.setAttribute('aria-labelledby', titleElement.id)
  heading.append(titleElement)
  if (episodeText && episodeText !== titleText && episodeText !== title.title) {
    const subtitle = createElement('p', 'watch-episode', episodeText)
    subtitle.dir = 'auto'
    heading.append(subtitle)
  }
  const closeButton = createButton('×', 'watch-button watch-close')
  closeButton.setAttribute('aria-label', ui.close)
  closeButton.autofocus = true
  header.append(heading, closeButton)

  const stage = createElement('div', 'watch-stage')
  const video = createElement('video', 'watch-video')
  video.controls = true
  video.playsInline = true
  video.preload = 'metadata'
  video.setAttribute('aria-label', [titleText, episodeText === titleText ? '' : episodeText].filter(Boolean).join(' · '))
  const poster = mediaUrl(title.backdrop || title.poster)
  if (poster) video.poster = poster
  const overlay = createElement('div', 'watch-overlay')
  const status = createElement('p', 'watch-status')
  status.setAttribute('role', 'status')
  const action = createButton(ui.play, 'watch-button watch-primary')
  action.hidden = true
  overlay.append(status, action)
  stage.append(video, overlay)

  const footer = createElement('footer', 'watch-footer')
  const controls = createElement('div', 'watch-actions')
  const captionError = createElement('p', 'watch-caption-error', ui.captionsError)
  captionError.setAttribute('role', 'status')
  captionError.hidden = true
  const captions = []
  const selector = createElement('select', 'watch-select')
  selector.setAttribute('aria-label', ui.captions)
  selector.append(new Option(ui.off, ''))
  const tracks = Array.isArray(episode.captions) ? episode.captions : []
  tracks.forEach(({ src, lang, label }, index) => {
    const trackUrl = mediaUrl(src, true)
    if (!trackUrl || typeof lang !== 'string' || !lang.trim()) return
    const track = createElement('track')
    track.kind = 'subtitles'
    track.srclang = lang
    track.label = label || lang
    track.src = trackUrl
    track.addEventListener('error', () => {
      if (selector.value === String(index)) captionError.hidden = false
    })
    const value = String(index)
    captions.push({ track, value })
    selector.append(new Option(track.label, value))
    video.append(track)
  })

  let captionsReady = false
  if (captions.length) {
    const captionLabel = createElement('label', 'watch-caption-label', ui.captions)
    captionLabel.append(selector)
    controls.append(captionLabel)
    const arabic = isArabic && captions.find(({ track }) => /^ar(-|$)/i.test(track.srclang))
    if (arabic) {
      selector.value = arabic.value
      arabic.track.default = true
    }
    selector.addEventListener('change', () => {
      captionError.hidden = true
      applyCaptions()
    })
    video.textTracks.addEventListener('change', () => {
      if (!captionsReady) return
      const selected = captions.find(({ track }) => track.track.mode === 'showing')
      selector.value = selected?.value ?? ''
      captionError.hidden = !selected || selected.track.readyState !== HTMLTrackElement.ERROR
    })
  }
  const fullscreen = createButton(ui.fullscreen)
  fullscreen.hidden = !canFullscreen(video, dialog)
  controls.append(fullscreen)
  if (onNext) {
    const next = createButton(ui.next, 'watch-button watch-primary')
    next.addEventListener('click', () => dialog.close('next'))
    controls.append(next)
  }
  footer.append(controls, captionError)
  footer.hidden = !captions.length && fullscreen.hidden && !onNext
  dialog.append(header, stage, footer)

  let disposed = false
  let completed = false
  let resumeAt = Number.isFinite(startAt) ? Math.max(0, startAt) : 0
  let lastPosition = null
  let lastCompleted = false
  let lastSavedAt = 0
  let retrying = false
  let startupTimeout
  const lifetime = new AbortController()

  function applyCaptions() {
    const active = selector.value
    for (const { track, value } of captions) {
      track.track.mode = value === active ? 'showing' : 'disabled'
    }
  }

  function reportProgress(force = false) {
    if (!Number.isFinite(video.duration) || video.duration <= 0 || !Number.isFinite(video.currentTime)) return
    if (resumeAt > 0 && video.currentTime === 0) return
    const position = video.currentTime
    if (position === lastPosition && completed === lastCompleted) return
    const now = performance.now()
    if (!force && now - lastSavedAt < 3000) return
    lastPosition = position
    lastCompleted = completed
    lastSavedAt = now
    onProgress?.({ position, duration: video.duration, completed })
  }

  function showOverlay(message = '', actionLabel = '') {
    overlay.hidden = !message && !actionLabel
    status.textContent = message
    status.hidden = !message
    action.textContent = actionLabel
    action.hidden = !actionLabel
  }

  function handleError() {
    if (disposed) return
    clearTimeout(startupTimeout)
    retrying = true
    showOverlay(ui.error, ui.retry)
  }

  function play() {
    clearTimeout(startupTimeout)
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      startupTimeout = setTimeout(() => {
        handleError()
        video.pause()
      }, 20_000)
    }
    video.play()?.catch((error) => {
      if (disposed || error.name === 'AbortError') return
      if (error.name === 'NotAllowedError') {
        clearTimeout(startupTimeout)
        showOverlay('', ui.play)
      } else {
        handleError()
      }
    })
  }

  action.addEventListener('click', () => {
    if (retrying) {
      retrying = false
      captionsReady = false
      resumeAt = video.currentTime || lastPosition || resumeAt
      video.load()
      showOverlay(ui.loading)
    }
    play()
  })
  closeButton.addEventListener('click', () => dialog.close())
  fullscreen.addEventListener('click', () => {
    if (dialog.requestFullscreen && document.fullscreenEnabled) {
      dialog.requestFullscreen().catch(() => {
        if (video.webkitSupportsFullscreen) video.webkitEnterFullscreen()
      })
    } else if (video.webkitSupportsFullscreen) {
      video.webkitEnterFullscreen()
    }
  })

  video.addEventListener('loadedmetadata', () => {
    applyCaptions()
    captionsReady = true
    if (resumeAt > 0 && Number.isFinite(video.duration)) {
      const end = Math.max(0, video.duration - 0.25)
      video.currentTime = Math.min(resumeAt, end)
    }
    resumeAt = 0
  })
  video.addEventListener('loadeddata', () => {
    clearTimeout(startupTimeout)
    if (!retrying && action.hidden) showOverlay()
  })
  video.addEventListener('waiting', () => {
    if (!video.paused && action.hidden && !retrying) showOverlay(ui.loading)
  })
  video.addEventListener('playing', () => {
    clearTimeout(startupTimeout)
    if (video.currentTime < video.duration) completed = false
    showOverlay()
  })
  video.addEventListener('pause', () => {
    if (video.readyState >= 2 && action.hidden && !retrying) showOverlay()
    reportProgress(true)
  })
  video.addEventListener('error', handleError)
  video.addEventListener('timeupdate', () => reportProgress())
  video.addEventListener('seeked', () => reportProgress(true))
  video.addEventListener('ended', () => {
    completed = true
    reportProgress(true)
  })
  window.addEventListener('pagehide', () => reportProgress(true), { signal: lifetime.signal })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') reportProgress(true)
  }, { signal: lifetime.signal })

  dialog.addEventListener('close', () => {
    disposed = true
    clearTimeout(startupTimeout)
    lifetime.abort()
    reportProgress(true)
    video.pause()
    video.removeAttribute('src')
    video.load()
    if (document.fullscreenElement === dialog) document.exitFullscreen().catch(() => {})
    const playNext = dialog.returnValue === 'next'
    onClose?.()
    if (playNext) onNext?.()
  }, { once: true })

  function initialize() {
    if (!dialog.open || disposed) return
    opened.disconnect()
    if (!source) {
      showOverlay(ui.unavailable)
      return
    }
    showOverlay(ui.loading)
    video.src = source
    applyCaptions()
    play()
  }

  const opened = new MutationObserver(initialize)
  opened.observe(dialog, { attributes: true, attributeFilter: ['open'] })
  return dialog
}
