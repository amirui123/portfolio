// Entry point: bootstraps fonts, samples «طالٮ» + dot centroid from canvas,
// wires Web Audio toggle, Skip, WebGL stage, and GSAP timeline.

import { detectDeviceProfile, TEXT } from './config.js';
import { waitForFonts, samplePersianWordParticles } from './fonts.js';
import { SoundEngine } from './audio.js';
import { PortfolioStage } from './scene.js';
import { TitleExperience } from './timeline.js';

function getDom() {
  return {
    canvas: document.getElementById('stage'),
    soundToggle: document.getElementById('sound-toggle'),
    skipBtn: document.getElementById('skip-btn'),
    lineGreeting: document.getElementById('line-greeting'),
    lineName: document.getElementById('line-name'),
    lineAlias: document.getElementById('line-alias'),
    nameSrStatus: document.getElementById('name-sr-status'),
    dotSlotRing: document.getElementById('dot-slot-ring'),
    dragGuide: document.getElementById('drag-guide'),
    dragGuidePath: document.getElementById('drag-guide-path'),
    dragPrompt: document.getElementById('drag-prompt'),
    pointHandle: document.getElementById('point-handle'),
    scrollCue: document.getElementById('scroll-cue'),
    scrollTrack: document.getElementById('scroll-track'),
    cursorEcho: document.getElementById('cursor-echo'),
    loaderStatus: document.getElementById('loader-status'),
  };
}

function updateSoundButton(btn, enabled) {
  btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  const label = btn.querySelector('.hud-label');
  if (label) label.textContent = enabled ? 'صدا روشن' : 'صدا خاموش';
}

function exposeDiagnostics(stage, experience, profile, fontInfo, wordData) {
  window.__TALAB__ = {
    getState: () => ({
      phase: experience.phase,
      dropped: experience.dropped,
      scrollUnlocked: experience.scrollUnlocked,
      interactiveReady: experience.interactiveReady,
      isDragging: experience.isDragging,
      idleTimer: +experience.idleTimer.toFixed(2),
      fps: stage.fps,
      avgFrameMs: stage.avgFrameMs,
      wordForm: +stage.state.wordForm.toFixed(3),
      flood: +stage.state.flood.toFixed(3),
      cameraZ: +stage.state.cameraZ.toFixed(3),
      frozen: stage.state.frozen,
      freezeDurationMs: experience.metrics.freezeDurationMs,
      dropTrigger: experience.metrics.dropTrigger,
      timestamps: experience.metrics.timestamps,
      particleCount: wordData.count,
      pixelRatio: stage.pixelRatio,
      pointPx: stage.worldToScreen(stage.pointWorld),
      slotPx: stage.worldToScreen(stage.dotWorldTarget),
      fontInfo,
      wordDiagnostics: wordData.diagnostics,
      profile,
    }),
    // Allow QA to inspect whether the scroll really moves ScrollTrigger after drop
    getScrollProgress: () => +(stage.state.scrollDrift.toFixed(3)),
  };
  // Expose opt-in ?qa=1 dataset mirror for automated tests (zero DOM/visual change normally)
  const qaMode = new URLSearchParams(window.location.search).has('qa');
  if (qaMode) {
    document.body.dataset.qaFontInfo = JSON.stringify(fontInfo);
    document.body.dataset.qaWordDiag = JSON.stringify(wordData.diagnostics);
    document.body.dataset.qaParticleCount = String(wordData.count);
    document.body.dataset.qaPixelRatio = String(stage.pixelRatio);
    setInterval(() => {
      const s = window.__TALAB__.getState();
      document.body.dataset.qaFps = String(s.fps);
      document.body.dataset.qaAvgFrameMs = String(s.avgFrameMs);
      document.body.dataset.qaFreezeMs = String(s.freezeDurationMs);
      document.body.dataset.qaDropTrigger = String(s.dropTrigger || '');
      document.body.dataset.qaWordForm = String(s.wordForm);
      document.body.dataset.qaFlood = String(s.flood);
      document.body.dataset.qaCameraZ = String(s.cameraZ);
      document.body.dataset.qaScrollProgress = String(window.__TALAB__.getScrollProgress());
      document.body.dataset.qaTimestamps = JSON.stringify(s.timestamps);
      document.body.dataset.qaPointPx = `${s.pointPx.x.toFixed(1)},${s.pointPx.y.toFixed(1)}`;
      document.body.dataset.qaSlotPx = `${s.slotPx.x.toFixed(1)},${s.slotPx.y.toFixed(1)}`;
      document.body.dataset.qaDpr = String(window.devicePixelRatio || 1);
      document.body.dataset.qaViewport = `${window.innerWidth}x${window.innerHeight}`;
    }, 150);
  }
}

async function boot() {
  const dom = getDom();
  const profile = detectDeviceProfile();
  const sound = new SoundEngine();

  if (!profile.isMobile && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.body.classList.add('has-custom-cursor');
  }

  let stage;
  try {
    stage = new PortfolioStage(dom.canvas, profile);
  } catch (err) {
    console.warn('WebGL unavailable, falling back to static typography.', err);
    document.body.classList.add('no-webgl', 'is-ready');
    document.body.classList.remove('is-loading', 'is-scroll-locked');
    return;
  }

  const experience = new TitleExperience({
    stage,
    sound,
    profile,
    dom,
    onPhaseChange: (phase) => {
      if (phase === 'scene2_complete' || phase === 'scene2_skipped_complete') {
        dom.loaderStatus.textContent = `${TEXT.fullName} — اسکرول باز شد`;
      }
    },
  });

  // Wire controls immediately (sound off by default!)
  updateSoundButton(dom.soundToggle, false);
  dom.soundToggle.addEventListener('click', () => {
    const next = sound.setEnabled(!sound.enabled);
    updateSoundButton(dom.soundToggle, next);
  });

  dom.skipBtn.addEventListener('click', () => {
    experience.skip();
  });

  // Start rendering loop immediately so the SAME point acts as the loader from frame 1!
  let lastTime = performance.now();
  let rafId = 0;
  let paused = false;

  const tick = (now) => {
    if (paused) return;
    const rawDt = (now - lastTime) * 0.001;
    lastTime = now;
    const dt = Math.min(rawDt, 0.05); // Protect timelines from tab-switch spikes

    experience.update(dt);
    stage.render(dt);
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    if (!paused) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      stage.resize();
      if (experience.dropped) {
        stage.pointWorld.copy(stage.dotWorldTarget);
      } else if (experience.interactiveReady) {
        experience._updateSlotRingAndGuide(stage.state.magnet);
      }
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    }, 120);
  });

  // Wait for fonts (Alexandria & Vazirmatn) while the hero point animates as loader
  const fontInfo = await waitForFonts();
  const wordData = samplePersianWordParticles({
    count: profile.wordParticles,
    isMobile: profile.isMobile,
  });
  stage.setWordParticles(wordData);

  // Brief graceful beat so loader-to-ignition transition feels deliberate, not janky
  await new Promise((r) => setTimeout(r, 120));

  document.body.classList.remove('is-loading');
  document.body.classList.add('is-ready');
  dom.loaderStatus.textContent = 'تجربه آماده است';

  exposeDiagnostics(stage, experience, profile, fontInfo, wordData);
  experience.start();
}

// Wait for deferred GSAP scripts
if (document.readyState === 'complete') {
  boot();
} else {
  window.addEventListener('load', boot, { once: true });
}
