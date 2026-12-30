// Entry point: bootstraps fonts, samples «طالٮ» + dot centroid from canvas,
// wires Web Audio toggle, Skip->Scene 5, single-pass WebGL stage, and full S1–S6 experience.

import { detectDeviceProfile, TEXT, PROJECTS } from './config.js';
import { waitForFonts, samplePersianWordParticles } from './fonts.js';
import { SoundEngine } from './audio.js';
import { PortfolioStage } from './scene.js';
import { TitleExperience } from './timeline.js';

function getDom() {
  return {
    canvas: document.getElementById('stage'),
    soundToggle: document.getElementById('sound-toggle'),
    skipBtn: document.getElementById('skip-btn'),
    // Kinetic Opening Shot 1–4 DOM refs
    sliceTop: document.getElementById('slice-top'),
    sliceBottom: document.getElementById('slice-bottom'),
    blueSlice: document.getElementById('blue-slice'),
    shot2Stage: document.getElementById('shot2-stage'),
    wordSalam: document.getElementById('word-salam'),
    wordChetori: document.getElementById('word-chetori'),
    shot3Stage: document.getElementById('shot3-stage'),
    wordMan: document.getElementById('word-man'),
    wordAmirali: document.getElementById('word-amirali'),
    outlines: [
      document.querySelector('.k-outline-1'),
      document.querySelector('.k-outline-2'),
      document.querySelector('.k-outline-3'),
    ],
    shot4Stage: document.getElementById('shot4-stage'),
    wordVali: document.getElementById('word-vali'),
    wordMikonan: document.getElementById('word-mikonan'),
    dropKinetic: document.getElementById('drop-kinetic'),
    giantTalab: document.getElementById('giant-talab'),
    marqueeR1: document.getElementById('marquee-r1'),
    marqueeR2: document.getElementById('marquee-r2'),
    marqueeR3: document.getElementById('marquee-r3'),
    impactFlash: document.getElementById('impact-flash'),
    nameSrStatus: document.getElementById('name-sr-status'),
    dotSlotRing: document.getElementById('dot-slot-ring'),
    dragGuide: document.getElementById('drag-guide'),
    dragGuidePath: document.getElementById('drag-guide-path'),
    ghostHintTrail: document.getElementById('ghost-hint-trail'),
    ghostHintBead: document.getElementById('ghost-hint-bead'),
    touchFingerHint: document.getElementById('touch-finger-hint'),
    dragPrompt: document.getElementById('drag-prompt'),
    pointHandle: document.getElementById('point-handle'),
    scrollCue: document.getElementById('scroll-cue'),
    scrollTrack: document.getElementById('scroll-track'),
    sceneJourney: document.getElementById('scene-3-4'),
    s3Labels: [...document.querySelectorAll('.s3-label')],
    s4GridStage: document.getElementById('s4-grid-stage'),
    s4GridRules: document.getElementById('s4-grid-rules'),
    s4Words: [...document.querySelectorAll('.s4-word')],
    s5Layer: document.getElementById('s5-layer'),
    s5Lines: document.getElementById('s5-lines'),
    s5Spine: document.getElementById('s5-spine'),
    s5SpineBg: document.getElementById('s5-spine-bg'),
    s5SpineGlow: document.getElementById('s5-spine-glow'),
    s5SpineProgress: document.getElementById('s5-spine-progress'),
    s5SpineHalo: document.getElementById('s5-spine-halo'),
    s5SpineNodes: [...document.querySelectorAll('#s5-spine .s5-spine-node')],
    s5Constellation: document.getElementById('s5-constellation'),
    s5Hint: document.getElementById('s5-hint'),
    s5ProgressDots: [...document.querySelectorAll('#s5-progress-dots i')],
    s5ReplayBtn: document.getElementById('s5-replay-btn'),
    s5Questions: document.getElementById('s5-questions'),
    s5DotHandle: document.getElementById('s5-dot-handle'),
    projectPanel: document.getElementById('project-panel'),
    panelExpand: document.getElementById('panel-expand'),
    panelClose: document.getElementById('panel-close'),
    panelTitleFa: document.getElementById('panel-title-fa'),
    panelTitleEn: document.getElementById('panel-title-en'),
    panelQuestion: document.getElementById('panel-question'),
    panelDesc: document.getElementById('panel-desc'),
    panelMeta: document.getElementById('panel-meta'),
    panelLink: document.getElementById('panel-link'),
    s6Layer: document.getElementById('s6-layer'),
    contactGithub: document.getElementById('contact-github'),
    loaderStatus: document.getElementById('loader-status'),
  };
}

function updateSoundButton(btn, enabled) {
  btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  const label = btn.querySelector('.hud-label');
  if (label) label.textContent = enabled ? 'صدا روشن' : 'صدا خاموش';
}

function exposeDiagnostics(stage, experience, profile, fontInfo, wordData) {
  const ptOut = { x: 0, y: 0 };
  const slOut = { x: 0, y: 0 };

  window.__TALAB__ = {
    getState: () => ({
      phase: experience.phase,
      dropped: experience.dropped,
      scrollUnlocked: experience.scrollUnlocked,
      interactiveReady: experience.interactiveReady,
      isDragging: experience.isDragging,
      idleTimer: +experience.idleTimer.toFixed(2),
      ghostHintActive: experience.ghostHintActive,
      ghostHintsShown: experience.metrics.ghostHintsShown,
      springBacks: experience.metrics.springBacks,
      fps: stage.fps,
      avgFrameMs: stage.avgFrameMs,
      qualityTier: stage.qualityTier,
      wordForm: +stage.state.wordForm.toFixed(3),
      flood: +stage.state.flood.toFixed(3),
      cameraZ: +stage.state.cameraZ.toFixed(3),
      frozen: stage.state.frozen,
      freezeDurationMs: experience.metrics.freezeDurationMs,
      hapticFired: Boolean(experience.metrics.hapticFired),
      dropTrigger: experience.metrics.dropTrigger,
      scrollStage: experience.metrics.scrollStage,
      sculptMix: +stage.state.sculptMix.toFixed(3),
      morphPhase: +stage.state.morphPhase.toFixed(3),
      fallScatter: +stage.state.fallScatter.toFixed(3),
      cameraX: +stage.state.cameraX.toFixed(3),
      cameraY: +stage.state.cameraY.toFixed(3),
      s5Opacity: +stage.state.s5Opacity.toFixed(3),
      s5Collapse: +stage.state.s5Collapse.toFixed(3),
      exploredProjects: [...experience.s5State.openedIds],
      finaleDone: experience.s5State.finaleDone,
      finalePhase: experience.s5State.finalePhase,
      inScene5: experience.s5State.inScene,
      scene5Paused: stage.scene5Paused,
      allExploredConstellation: experience.s5State.finalePhase === 'form' || experience.s5State.finalePhase === 'hold',
      activeProjectId: experience.s5State.activePanelId,
      swarm: stage.swarm ? stage.swarm.getDiagnostics() : null,
      timestamps: experience.metrics.timestamps,
      particleCount: wordData.count,
      dustCount: stage.dustMaxCount,
      pixelRatio: stage.pixelRatio,
      canvasBuf: `${stage.canvas.width}x${stage.canvas.height}`,
      pointPx: { ...stage.worldToScreen(stage.pointWorld, ptOut) },
      slotPx: { ...stage.worldToScreen(stage.dotWorldTarget, slOut) },
      fontInfo,
      wordDiagnostics: wordData.diagnostics,
      profile,
    }),
    getScrollProgress: () => +(stage.state.scrollDrift.toFixed(3)),
  };
}

async function boot() {
  const dom = getDom();
  const profile = detectDeviceProfile();
  const sound = new SoundEngine();

  let stage;
  try {
    stage = new PortfolioStage(dom.canvas, profile);
  } catch (err) {
    console.warn('WebGL unavailable.', err);
    document.body.classList.add('is-ready');
    document.body.classList.remove('is-loading', 'is-scroll-locked');
    return;
  }

  const experience = new TitleExperience({
    stage,
    sound,
    profile,
    dom,
    projects: PROJECTS,
    onPhaseChange: (phase) => {
      if (phase === 'scene2_complete' || phase === 'scene5_projects_skipped') {
        dom.loaderStatus.textContent = `${TEXT.fullName} — اسکرول باز شد`;
      }
    },
  });

  updateSoundButton(dom.soundToggle, false);
  dom.soundToggle.addEventListener('click', () => {
    const next = sound.setEnabled(!sound.enabled);
    updateSoundButton(dom.soundToggle, next);
  });

  dom.skipBtn.addEventListener('click', () => {
    experience.skip();
  });

  let lastTime = performance.now();
  let rafId = 0;
  let paused = false;

  const tick = (now) => {
    if (paused) return;
    const rawDt = (now - lastTime) * 0.001;
    lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    experience.update(dt);
    stage.render(dt);
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    if (window.gsap) window.gsap.globalTimeline.paused(paused);
    if (!paused) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  });

  let resizeTimer = 0;
  let lastLayoutW = window.innerWidth;
  let lastLayoutH = window.innerHeight;
  let lastIsLandscape = window.innerWidth > window.innerHeight;
  const handleLayoutChange = (force = false) => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      const isLand = nw > nh;
      // Ignore vertical-only mobile address-bar show/hide resizes so nothing jumps!
      if (!force && profile.isMobile && nw === lastLayoutW && isLand === lastIsLandscape && Math.abs(nh - lastLayoutH) < 130) {
        return;
      }
      lastLayoutW = nw;
      lastLayoutH = nh;
      lastIsLandscape = isLand;

      stage.resize();
      if (experience.dropped) {
        if (stage.state.scrollDrift <= 0.002) {
          stage.pointWorld.copy(stage.dotWorldTarget);
        } else {
          experience._applyContinuousScroll(stage.state.scrollDrift);
          if (experience.s5State.inScene) experience._syncQuestionOverlays();
        }
      } else if (experience.interactiveReady) {
        experience._syncInteractiveOverlay(false);
      }
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    }, 120);
  };
  window.addEventListener('resize', () => handleLayoutChange(false), { passive: true });
  window.addEventListener('orientationchange', () => handleLayoutChange(true), { passive: true });

  const fontInfo = await waitForFonts();
  const wordData = samplePersianWordParticles({
    count: profile.wordParticles,
    isMobile: profile.isMobile,
  });
  stage.setWordParticles(wordData);

  await new Promise((r) => setTimeout(r, 80));

  document.body.classList.remove('is-loading');
  document.body.classList.add('is-ready');
  dom.loaderStatus.textContent = 'تجربه آماده است';

  exposeDiagnostics(stage, experience, profile, fontInfo, wordData);
  experience.start();
}

if (document.readyState === 'complete') {
  boot();
} else {
  window.addEventListener('load', boot, { once: true });
}
