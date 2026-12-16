/* Optional local Christmas soundtrack. No third-party music or embeds. */
(function () {
  'use strict';

  if (document.getElementById('kc-christmas-music')) return;

  var ASSET_PATH = 'assets/christmas-music.mp3';
  var MUTE_KEY = 'kcChristmasMusicMuted';
  var SUPPRESS_KEY = 'kcChristmasMusicAutoplaySuppressed';
  var sourceUrl = new URL(ASSET_PATH, document.baseURI);
  var autoplaySuppressed = storageGet('sessionStorage', SUPPRESS_KEY) === '1';
  var playAttemptId = 0;
  var cancelPendingStart = false;
  var available = false;
  var autoplayAttempted = false;
  var audio;
  try {
    audio = new Audio();
  } catch (_) {
    return;
  }

  var root = document.createElement('section');
  root.id = 'kc-christmas-music';
  root.className = 'kc-christmas-music';
  root.hidden = true;
  root.setAttribute('aria-label', 'Christmas music player');
  root.innerHTML = [
    '<button class="kc-christmas-music__toggle" type="button" data-music-toggle aria-expanded="false" aria-controls="kc-christmas-music-panel" aria-label="Open Christmas music controls" title="Christmas music"><span aria-hidden="true">♫</span></button>',
    '<div class="kc-christmas-music__panel" id="kc-christmas-music-panel" data-music-panel hidden>',
    '  <p class="kc-christmas-music__title">Christmas music</p>',
    '  <div class="kc-christmas-music__controls" role="group" aria-label="Christmas music controls">',
    '    <button type="button" data-music-play aria-label="Play music" title="Play music"><span aria-hidden="true">▶</span></button>',
    '    <button type="button" data-music-mute aria-label="Mute music" aria-pressed="false" title="Mute music"><span aria-hidden="true">♫</span></button>',
    '    <button type="button" data-music-stop aria-label="Stop music" title="Stop music"><span aria-hidden="true">■</span></button>',
    '  </div>',
    '  <span class="kc-christmas-music__status" data-music-status role="status" aria-live="polite"></span>',
    '</div>'
  ].join('');
  document.body.appendChild(root);

  var toggle = root.querySelector('[data-music-toggle]');
  var panel = root.querySelector('[data-music-panel]');
  var playButton = root.querySelector('[data-music-play]');
  var muteButton = root.querySelector('[data-music-mute]');
  var stopButton = root.querySelector('[data-music-stop]');
  var status = root.querySelector('[data-music-status]');

  audio.loop = true;
  audio.preload = 'none';
  audio.muted = storageGet('localStorage', MUTE_KEY) === '1';
  syncMuteButton();

  function storageGet(name, key) {
    try { return window[name].getItem(key); } catch (_) { return null; }
  }
  function storageSet(name, key, value) {
    try { window[name].setItem(key, value); } catch (_) { /* Storage can be unavailable. */ }
  }
  function setStatus(text) { status.textContent = text; }
  function rememberSuppressed() {
    autoplaySuppressed = true;
    storageSet('sessionStorage', SUPPRESS_KEY, '1');
  }
  function hasYouTubeFrame() {
    return Array.prototype.some.call(document.querySelectorAll('iframe'), function (frame) {
      var src = frame.getAttribute('src') || '';
      return /(?:youtube(?:-nocookie)?\.com|youtu\.be)/i.test(src);
    });
  }
  function visibleConsentOverlay() {
    return ['kc-consent', 'kc-privacy'].some(function (id) {
      var element = document.getElementById(id);
      if (!element || element.hidden) return false;
      var style;
      try { style = window.getComputedStyle(element); } catch (_) { return true; }
      return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
    });
  }
  function playbackBlocked() {
    return hasYouTubeFrame() || visibleConsentOverlay();
  }
  function syncPlayButton(isPlaying) {
    playButton.setAttribute('aria-label', isPlaying ? 'Pause music' : 'Play music');
    playButton.title = isPlaying ? 'Pause music' : 'Play music';
    playButton.querySelector('[aria-hidden="true"]').textContent = isPlaying ? 'Ⅱ' : '▶';
  }
  function syncMuteButton() {
    var muted = audio.muted;
    muteButton.setAttribute('aria-label', muted ? 'Unmute music' : 'Mute music');
    muteButton.setAttribute('aria-pressed', String(muted));
    muteButton.title = muted ? 'Unmute music' : 'Mute music';
  }
  function pausePlayback(message) {
    cancelPendingStart = true;
    playAttemptId += 1;
    if (!audio.paused) audio.pause();
    syncPlayButton(false);
    if (message) setStatus(message);
  }
  function refreshVisibility() {
    var videoActive = hasYouTubeFrame();
    var overlayActive = visibleConsentOverlay();
    if (videoActive) {
      if (!audio.paused || !cancelPendingStart) {
        rememberSuppressed();
        pausePlayback('Paused while a video is open.');
      }
    } else if (overlayActive && !audio.paused) {
      pausePlayback('Paused while a notice is open.');
    }
    var shouldHide = !available || videoActive || overlayActive;
    if (root.hidden !== shouldHide) root.hidden = shouldHide;
  }
  function playMusic(isAutoplay) {
    if (!available || playbackBlocked()) return;
    if (isAutoplay && autoplaySuppressed) return;
    cancelPendingStart = false;
    if (!isAutoplay) {
      autoplaySuppressed = false;
      storageSet('sessionStorage', SUPPRESS_KEY, '0');
    }
    var attemptId = ++playAttemptId;
    var result;
    try { result = audio.play(); }
    catch (_) {
      if (attemptId === playAttemptId) setStatus('Ready to play.');
      return;
    }
    if (result && typeof result.then === 'function') {
      result.then(function () {
        if (attemptId !== playAttemptId) return;
        if (playbackBlocked() || autoplaySuppressed || cancelPendingStart) {
          audio.pause();
          syncPlayButton(false);
          return;
        }
        syncPlayButton(true);
        setStatus(audio.muted ? 'Playing muted.' : 'Playing.');
      }).catch(function () {
        if (attemptId !== playAttemptId) return;
        syncPlayButton(false);
        setStatus('Ready to play.');
      });
    }
  }

  toggle.addEventListener('click', function () {
    var expanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!expanded));
    toggle.setAttribute('aria-label', expanded ? 'Open Christmas music controls' : 'Close Christmas music controls');
    panel.hidden = expanded;
    if (!expanded) playButton.focus();
  });
  playButton.addEventListener('click', function () {
    if (!available || playbackBlocked()) return;
    if (audio.paused) playMusic(false);
    else pausePlayback('Paused.');
  });
  muteButton.addEventListener('click', function () {
    if (!available) return;
    audio.muted = !audio.muted;
    storageSet('localStorage', MUTE_KEY, audio.muted ? '1' : '0');
    syncMuteButton();
    setStatus(audio.muted ? 'Muted.' : (audio.paused ? 'Unmuted.' : 'Playing.'));
  });
  stopButton.addEventListener('click', function () {
    if (!available) return;
    rememberSuppressed();
    pausePlayback('Stopped.');
    try { audio.currentTime = 0; } catch (_) { /* Metadata may not have loaded. */ }
  });
  audio.addEventListener('play', function () {
    if (playbackBlocked() || autoplaySuppressed || cancelPendingStart) {
      audio.pause();
      syncPlayButton(false);
      return;
    }
    syncPlayButton(true);
    setStatus(audio.muted ? 'Playing muted.' : 'Playing.');
  });
  audio.addEventListener('pause', function () { syncPlayButton(false); });
  audio.addEventListener('error', function () {
    available = false;
    pausePlayback('');
    root.hidden = true;
  });

  // Pause before the existing video click handler inserts its YouTube iframe.
  document.addEventListener('click', function (event) {
    var target = event.target && event.target.closest ? event.target.closest('.kc-load-video, #load-video') : null;
    if (target) {
      rememberSuppressed();
      pausePlayback('Paused while a video is opening.');
    }
  }, true);

  // Watching iframe and consent visibility changes also covers iframe removal:
  // the player returns, but music never resumes on its own.
  if (window.MutationObserver && document.documentElement) {
    new MutationObserver(refreshVisibility).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'hidden', 'style', 'class']
    });
  }

  if (typeof fetch !== 'function') return;
  fetch(sourceUrl.href, { method: 'HEAD', credentials: 'same-origin' }).then(function (response) {
    if (!response.ok) return;
    available = true;
    audio.src = sourceUrl.href;
    refreshVisibility();
  }).catch(function () {
    // Optional media is intentionally silent and invisible when unavailable.
  });
})();
