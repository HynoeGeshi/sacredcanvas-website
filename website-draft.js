(() => {
  const $ = selector => document.querySelector(selector);
  const music = $('#lounge-music'), toggle = $('#music-toggle'), status = $('#music-status');
  const enter = $('#enter-vibe'), mute = $('#master-mute');
  const sliders = { music: $('#music-volume'), rain: $('#rain-volume'), fire: $('#fire-volume'), ui: $('#ui-volume') };
  const level = name => Math.max(0, Math.min(1, Number(sliders[name]?.value || 0) / 100));
  let activeVideo = null;
  let soundContext, musicGain, layers = [];
  let muted = false, playing = false, starting = false, request = 0;

  function updateVolumes() {
    const volume = level('music');
    if (music) {
      // Some phones ignore or reject programmatic media volume changes.
      music.muted = muted || volume === 0;
      if (musicGain) musicGain.gain.value = volume;
      else try { music.volume = volume; } catch {}
    }
    for (const {kind, gain} of layers) gain.gain.value = muted ? 0 : level(kind) * .1;
    for (const [name, slider] of Object.entries(sliders)) {
      slider?.setAttribute('aria-valuetext', Math.round(level(name) * 100) + ' percent');
    }
    if (mute) {
      mute.setAttribute('aria-pressed', String(muted));
      mute.textContent = muted ? 'Unmute lounge' : 'Mute lounge';
    }
  }

  function stopAtmosphere() {
    for (const {source, filter, gain} of layers) {
      source.stop();
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    }
    layers = [];
  }

  // Open the audio context directly during the tap, before waiting for the file.
  function prepareSound() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      soundContext ||= new Audio();
      void soundContext.resume().catch(() => {});
      if (!musicGain && Math.abs(music.volume - level('music')) > .01) {
        const gain = soundContext.createGain();
        gain.gain.value = level('music');
        gain.connect(soundContext.destination);
        soundContext.createMediaElementSource(music).connect(gain);
        musicGain = gain;
      }
    } catch { /* Keep the native player available without the optional mixer. */ }
  }

  function startAtmosphere() {
    if (layers.length || !soundContext) return;
    try {
      for (const [kind, frequency] of [['rain', 1800], ['fire', 240]]) {
        const buffer = soundContext.createBuffer(1, soundContext.sampleRate * 4, soundContext.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) {
          const intensity = kind === 'fire' ? (Math.random() < .0015 ? 1 : .08) : .28;
          samples[i] = (Math.random() * 2 - 1) * intensity;
        }
        const source = soundContext.createBufferSource(), filter = soundContext.createBiquadFilter();
        const gain = soundContext.createGain();
        source.buffer = buffer;
        source.loop = true;
        filter.type = 'lowpass';
        filter.frequency.value = frequency;
        gain.gain.value = 0;
        source.connect(filter).connect(gain).connect(soundContext.destination);
        source.start();
        layers.push({kind, source, filter, gain});
      }
      updateVolumes();
    } catch { stopAtmosphere(); }
  }

  function updateButtons() {
    const on = playing || starting;
    for (const [button, play, pause] of [[toggle, 'Play lounge music', 'Pause lounge music'], [enter, 'Enter the Vibe', 'Pause the Vibe']]) {
      if (!button) continue;
      button.textContent = on ? pause : play;
      button.setAttribute('aria-pressed', String(on));
    }
  }

  function pauseSound(message = 'Sound paused') {
    ++request;
    starting = playing = false;
    music?.pause();
    stopAtmosphere();
    updateButtons();
    if (status) status.textContent = message;
  }

  async function playSound() {
    if (!music) return;
    closeVideo(false);
    const attempt = ++request;
    starting = true;
    updateButtons();
    updateVolumes();
    prepareSound();
    try {
      await music.play();
      if (attempt !== request) return;
      if (music.paused || document.hidden) return pauseSound();
      starting = false;
      playing = true;
      startAtmosphere();
      if (status) status.textContent = muted ? 'Playing, muted' : layers.length ?
        'Lounge music and ambience playing. Adjust each layer below.' : 'Music playing. Ambience is unavailable in this browser.';
    } catch {
      if (attempt === request) pauseSound('Audio could not start. Tap play to try again.');
    }
  }

  function toggleSound() {
    if (playing || starting) pauseSound('Music off');
    else void playSound();
  }
  toggle?.addEventListener('click', toggleSound);
  enter?.addEventListener('click', toggleSound);
  mute?.addEventListener('click', () => {
    muted = !muted;
    updateVolumes();
    if (status) status.textContent = muted ? 'Lounge muted' : playing ? 'Sound restored' : 'Tap play to start the music.';
  });
  for (const slider of Object.values(sliders)) slider?.addEventListener('input', updateVolumes);
  music?.addEventListener('error', () => pauseSound('Music is unavailable. Please try again later.'));
  music?.addEventListener('pause', () => {
    if (music.paused && (playing || starting)) pauseSound();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (playing || starting)) pauseSound('Sound paused while this page is hidden');
  });
  updateVolumes();

  // Interaction sounds remain off until the visitor turns them up.
  document.addEventListener('click', event => {
    if (!playing || muted || !soundContext || !level('ui') || !event.target?.closest?.('button,a,summary')) return;
    try {
      const oscillator = soundContext.createOscillator(), gain = soundContext.createGain();
      const now = soundContext.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.value = 540;
      gain.gain.setValueAtTime(level('ui') * .025, now);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .09);
      oscillator.connect(gain).connect(soundContext.destination);
      oscillator.start();
      oscillator.stop(now + .1);
    } catch {}
  });

  function closeVideo(returnFocus) {
    if (!activeVideo) return;
    const {frame, close, button} = activeVideo;
    activeVideo = null;
    frame.remove();
    close.remove();
    button.hidden = false;
    if (returnFocus) button.focus();
  }

  function openVideo(button) {
    const player = button.closest('.clip-player');
    if (!player || !/^\d+$/.test(button.dataset.video)) return;
    closeVideo(false);
    if (playing || starting) pauseSound('Music paused for video');
    const frame = document.createElement('iframe');
    const close = document.createElement('button');
    frame.src = 'https://www.tiktok.com/player/v1/' + button.dataset.video + '?autoplay=0&controls=1&description=1&rel=0';
    frame.title = button.dataset.title;
    frame.allow = 'autoplay; fullscreen';
    frame.setAttribute('allowfullscreen', '');
    close.type = 'button';
    close.className = 'moment-close';
    close.textContent = 'Close video';
    close.addEventListener('click', () => closeVideo(true));
    button.hidden = true;
    player.append(frame);
    player.after(close);
    activeVideo = {frame, close, button};
    frame.focus({preventScroll:true});
    player.scrollIntoView({block:'nearest', behavior:'instant'});
  }

  // No third-party player or media connection until a visitor selects a video.
  for (const button of document.querySelectorAll('button.video-load[data-video]')) {
    button.addEventListener('click', () => openVideo(button));
  }
  document.addEventListener('keydown', event => {
    if (activeVideo && event.key === 'Escape' && !event.defaultPrevented &&
        activeVideo.button.closest('.clip')?.contains(event.target)) closeVideo(true);
  });
  window.addEventListener('pagehide', () => closeVideo(false));

  const hero = $('.hero'), motion = $('#motion-toggle');
  if (!hero || !motion) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false, visible = true, queued = null;
  function updateScene() {
    queued = null;
    const progress = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    hero.style.setProperty('--scene-progress', String(Math.min(1, Math.max(0, progress))));
  }
  function queueScene() {
    if (queued === null) queued = requestAnimationFrame(updateScene);
  }
  function syncScene() {
    if (visible && !document.hidden && !reduced.matches && !paused) {
      window.addEventListener('scroll', queueScene, {passive:true});
      window.addEventListener('resize', queueScene);
      queueScene();
    } else {
      window.removeEventListener('scroll', queueScene);
      window.removeEventListener('resize', queueScene);
      if (queued !== null) cancelAnimationFrame(queued);
      queued = null;
    }
  }
  function updateMotion() {
    const still = reduced.matches || paused;
    document.body.dataset.motion = still ? 'paused' : 'scroll';
    motion.disabled = reduced.matches;
    motion.setAttribute('aria-pressed', String(still));
    motion.textContent = reduced.matches ? 'Reduced motion enabled' : paused ? 'Resume scenery' : 'Pause scenery';
    syncScene();
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      syncScene();
    });
    observer.observe(hero);
  }
  if (reduced.addEventListener) reduced.addEventListener('change', updateMotion);
  else reduced.addListener(updateMotion);
  motion.addEventListener('click', () => {
    paused = !paused;
    updateMotion();
  });
  document.addEventListener('visibilitychange', syncScene);
  updateMotion();
})();
