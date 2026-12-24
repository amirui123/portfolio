// Complete continuous choreography (Scenes 1–6) with upgraded kinetic typography opening (< 7s before drag!):
//   Shot 1 (0.00–0.85s): Point ignites -> thin blue line shoots out & slices black screen open
//   Shot 2 (0.85–2.55s): «سلام» slams from right; «چطوری؟» drops from top, bounces & knocks «سلام»; both whip left
//   Shot 3 (2.52–4.28s): «من» rises from floor mask; «امیرعلی‌ام» rushes from Z-depth w/ 3 hollow outline trails
//   Shot 4 (4.24–5.98s): Screen splits -> «ولی صدام» top + «می‌کنن…» bottom -> collide & shatter into «طالٮ»
//   Shot 5 (5.98–6.45s): Settles calm -> pointer-captured drag («نقطه رو بگیر و بذار اینجا», finger hint on touch)
//   On Drop: 120ms impact frame, giant «طالب» punches forward, opposing marquee «طالب» lines race behind it
//   Scroll (Scenes 3–6): Unchanged continuous single-take camera journey!

import { TIMING, INTERACTION, TEXT, WORLD } from './config.js';

function smooth01(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function easeOutQuint(t) {
  const c = Math.max(0, Math.min(1, t));
  const inv = 1 - c;
  return 1 - inv * inv * inv * inv * inv;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const LOOSE_OFFSETS = [
  { x: 260, y: -210, rot: -16, s: 0.9 },
  { x: -195, y: -150, rot: 14, s: 1.12 },
  { x: 110, y: -260, rot: -11, s: 0.85 },
  { x: -290, y: -35, rot: 19, s: 1.06 },
  { x: 295, y: 120, rot: -14, s: 0.94 },
  { x: -120, y: 190, rot: 13, s: 1.14 },
  { x: 210, y: 240, rot: -18, s: 0.88 },
  { x: -260, y: 210, rot: 12, s: 1.08 },
  { x: 40, y: 175, rot: -15, s: 0.96 },
];

export class TitleExperience {
  constructor({ stage, sound, profile, dom, projects, onPhaseChange }) {
    this.stage = stage;
    this.sound = sound;
    this.profile = profile;
    this.dom = dom;
    this.projects = projects || [];
    this.onPhaseChange = onPhaseChange || (() => {});

    this.phase = 'loading';
    this.dropped = false;
    this.scrollUnlocked = false;
    this.interactiveReady = false;
    this.isDragging = false;
    this.activePointerId = null;

    this.idleTimer = 0;
    this.ghostHintActive = false;
    this.ghostHintTl = null;
    this.touchHintTl = null;
    this.springTween = null;

    this.activeProjectId = null;
    this.panelHovering = false;
    this.panelTween = null;
    this.panelLeaveTimer = 0;
    this.planetButtons = [];

    this._pointPx = { x: 0, y: 0 };
    this._slotPx = { x: 0, y: 0 };
    this._planetPx = { x: 0, y: 0 };
    this._dragWorld = stage.pointWorld.clone();
    this._grabOffsetPx = { x: 0, y: 0 };
    this._lastTrailPos = { x: 0, y: 0 };
    this._parallaxTargetX = 0;
    this._parallaxTargetY = 0;
    this._lastMorphIdx = -1;
    this._gridSnapAudioFired = false;

    this.metrics = {
      sceneStartPerf: 0,
      timestamps: {},
      freezeDurationMs: 0,
      dropTrigger: null,
      springBacks: 0,
      ghostHintsShown: 0,
      scrollStage: 's2_complete',
    };

    this._initEases();
    this._buildPlanetOverlays();
    this._bindEvents();
  }

  _initEases() {
    window.gsap.registerPlugin(window.ScrollTrigger, window.CustomEase);
    this.gsap = window.gsap;
    this.ScrollTrigger = window.ScrollTrigger;

    this.easeSlam = window.CustomEase.create('slam', 'M0,0 C0.12,1.14 0.22,1.0 1,1');
    this.easeWhipOut = window.CustomEase.create('whipOut', 'M0,0 C0.78,0 0.94,0.18 1,1');
    this.easeRush = window.CustomEase.create('depthRush', 'M0,0 C0.72,0 0.16,1.08 1,1');
    this.easeCollide = window.CustomEase.create('collide', 'M0,0 C0.85,0 0.96,0.22 1,1');
    this.easeArc = window.CustomEase.create('pointArc', 'M0,0 C0.42,0 0.14,1 1,1');
    this.easeImpact = window.CustomEase.create('impactOut', 'M0,0 C0.06,0.95 0.18,1 1,1');
    this.easeLiquid = window.CustomEase.create('liquidMorph', 'M0,0 C0.22,1.12 0.36,1.0 1,1');
  }

  _buildPlanetOverlays() {
    const container = this.dom.s5Planets;
    if (!container) return;
    container.innerHTML = '';
    this.planetButtons = [];

    for (const proj of this.projects) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'planet-hit';
      btn.dataset.projectId = proj.id;
      btn.setAttribute('aria-label', `${proj.titleFa} — ${proj.titleEn}`);
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'project-panel');
      btn.innerHTML = `<span class="planet-caption" aria-hidden="true"><span class="planet-caption-fa">${proj.titleFa}</span><span class="planet-caption-en" dir="ltr">${proj.titleEn}</span></span>`;

      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse' && this.stage.state.s5Opacity > 0.35 && this.stage.state.s5Collapse < 0.2) {
          clearTimeout(this.panelLeaveTimer);
          this.openProjectPanel(proj.id, btn);
        }
      });
      btn.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') this._schedulePanelClose();
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.stage.state.s5Opacity < 0.35 || this.stage.state.s5Collapse > 0.2) return;
        if (this.activeProjectId === proj.id) this.closeProjectPanel();
        else this.openProjectPanel(proj.id, btn);
      });
      btn.addEventListener('focus', () => {
        if (this.stage.state.s5Opacity > 0.35 && this.stage.state.s5Collapse < 0.2) {
          clearTimeout(this.panelLeaveTimer);
          this.openProjectPanel(proj.id, btn);
        }
      });
      btn.addEventListener('blur', () => this._schedulePanelClose());

      container.appendChild(btn);
      this.planetButtons.push({ id: proj.id, el: btn });
    }

    const panel = this.dom.projectPanel;
    panel.addEventListener('pointerenter', () => { this.panelHovering = true; clearTimeout(this.panelLeaveTimer); });
    panel.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') { this.panelHovering = false; this._schedulePanelClose(); }
    });
    panel.addEventListener('focusin', () => clearTimeout(this.panelLeaveTimer));
    panel.addEventListener('focusout', () => this._schedulePanelClose());

    this.dom.panelClose.addEventListener('click', () => {
      const prevId = this.activeProjectId;
      this.closeProjectPanel();
      const hit = this.planetButtons.find((b) => b.id === prevId);
      if (hit) hit.el.focus();
    });

    window.addEventListener('pointerdown', (e) => {
      if (!this.activeProjectId) return;
      if (e.target.closest('.project-panel') || e.target.closest('.planet-hit')) return;
      this.closeProjectPanel();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.activeProjectId) {
        const prevId = this.activeProjectId;
        this.closeProjectPanel();
        const hit = this.planetButtons.find((b) => b.id === prevId);
        if (hit) hit.el.focus();
      }
    });
  }

  _schedulePanelClose() {
    clearTimeout(this.panelLeaveTimer);
    this.panelLeaveTimer = setTimeout(() => {
      if (this.panelHovering) return;
      const activeEl = document.activeElement;
      if (activeEl && (this.dom.projectPanel.contains(activeEl) || activeEl.classList.contains('planet-hit'))) return;
      this.closeProjectPanel();
    }, 180);
  }

  openProjectPanel(projectId, anchorBtn) {
    const proj = this.projects.find((p) => p.id === projectId);
    if (!proj) return;

    this.activeProjectId = projectId;
    this.stage.state.focusedProjectId = projectId;
    this.sound.playSphereMorph(true);

    this.dom.panelTitleFa.textContent = proj.titleFa;
    this.dom.panelTitleEn.textContent = proj.titleEn;
    this.dom.panelDesc.textContent = proj.description;

    const meta = this.dom.panelMeta;
    meta.innerHTML = '';
    const appendMeta = (label, value, ltr = false) => {
      if (!value) return;
      const row = document.createElement('div');
      row.className = 'panel-meta-row';
      const dt = document.createElement('dt');
      dt.textContent = `${label}:`;
      const dd = document.createElement('dd');
      if (ltr) dd.setAttribute('dir', 'ltr');
      dd.textContent = value;
      row.append(dt, dd);
      meta.appendChild(row);
    };
    appendMeta('وضعیت', proj.status);
    appendMeta('میزبانی', proj.hosting, true);
    appendMeta('ابزارها', proj.tools, true);

    if (proj.link) {
      this.dom.panelLink.href = proj.link;
      this.dom.panelLink.hidden = false;
    } else {
      this.dom.panelLink.removeAttribute('href');
      this.dom.panelLink.hidden = true;
    }

    this.dom.s5Layer.classList.add('has-panel-open');
    for (const b of this.planetButtons) {
      b.el.setAttribute('aria-expanded', b.id === projectId ? 'true' : 'false');
      b.el.classList.toggle('is-dimmed', b.id !== projectId);
    }

    const rect = anchorBtn ? anchorBtn.getBoundingClientRect() : null;
    const startX = rect ? rect.left + rect.width * 0.5 - window.innerWidth * 0.5 : 0;
    const startY = rect ? rect.top + rect.height * 0.5 - window.innerHeight * 0.5 : 0;

    const panel = this.dom.projectPanel;
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    if (this.panelTween) this.panelTween.kill();

    if (this.profile.reducedMotion) {
      this.panelTween = this.gsap.fromTo(
        panel,
        { x: 0, y: 0, scale: 0.94, opacity: 0, borderRadius: '22px' },
        { x: 0, y: 0, scale: 1, opacity: 1, borderRadius: '22px', duration: 0.2, ease: 'power2.out' }
      );
    } else {
      this.panelTween = this.gsap.timeline()
        .fromTo(
          panel,
          { x: startX, y: startY, scale: 0.16, opacity: 0.25, borderRadius: '50%' },
          { x: startX * 0.25, y: startY * 0.25, scale: 0.72, opacity: 0.92, borderRadius: '38% 62% 54% 46% / 44% 52% 48% 56%', duration: 0.22, ease: 'power2.out' }
        )
        .to(panel, { x: 0, y: 0, scale: 1, opacity: 1, borderRadius: '22px', duration: 0.36, ease: this.easeLiquid });
    }
  }

  closeProjectPanel() {
    if (!this.activeProjectId) return;
    const prevId = this.activeProjectId;
    this.activeProjectId = null;
    this.stage.state.focusedProjectId = null;
    this.panelHovering = false;
    this.sound.playSphereMorph(false);

    const hit = this.planetButtons.find((b) => b.id === prevId);
    const rect = hit ? hit.el.getBoundingClientRect() : null;
    const endX = rect ? rect.left + rect.width * 0.5 - window.innerWidth * 0.5 : 0;
    const endY = rect ? rect.top + rect.height * 0.5 - window.innerHeight * 0.5 : 0;

    this.dom.s5Layer.classList.remove('has-panel-open');
    for (const b of this.planetButtons) {
      b.el.setAttribute('aria-expanded', 'false');
      b.el.classList.remove('is-dimmed');
    }

    const panel = this.dom.projectPanel;
    panel.setAttribute('aria-hidden', 'true');
    if (this.panelTween) this.panelTween.kill();

    if (this.profile.reducedMotion) {
      this.panelTween = this.gsap.to(panel, { opacity: 0, duration: 0.16, onComplete: () => panel.classList.remove('is-open') });
    } else {
      this.panelTween = this.gsap.to(panel, { x: endX, y: endY, scale: 0.14, opacity: 0, borderRadius: '50%', duration: 0.30, ease: 'power3.in', onComplete: () => panel.classList.remove('is-open') });
    }
  }

  _mark(name) {
    const t = this.metrics.sceneStartPerf
      ? +(performance.now() - this.metrics.sceneStartPerf).toFixed(1)
      : 0;
    this.metrics.timestamps[name] = t;
  }

  setPhase(next) {
    this.phase = next;
    document.body.dataset.phase = next;
    this.onPhaseChange(next);
  }

  start() {
    this.metrics.sceneStartPerf = performance.now();
    this._mark('sequence_start');
    this._setScrollLocked(true);

    if (this.profile.reducedMotion) {
      this._startReducedMotion();
      return;
    }

    const d = this.dom;
    const s = this.stage.state;

    // Reset all kinetic stages cleanly
    this.gsap.set([d.sliceTop, d.sliceBottom], { opacity: 1, yPercent: 0 });
    this.gsap.set(d.blueSlice, { opacity: 0, scaleX: 0, scaleY: 1 });
    this.gsap.set(d.shot2Stage, { autoAlpha: 1, visibility: 'visible' });
    this.gsap.set(d.wordSalam, { x: '115vw', y: 0, rotate: 0, skewX: -12, opacity: 1 });
    this.gsap.set(d.wordChetori, { x: 0, y: '-68vh', rotate: 0, skewX: 0, opacity: 1 });

    this.gsap.set(d.shot3Stage, { autoAlpha: 1, visibility: 'visible' });
    this.dom.wordMan.parentElement.classList.remove('is-open');
    this.gsap.set(d.wordMan, { yPercent: 120, y: 0, opacity: 1 });
    this.gsap.set(d.wordAmirali, { y: 0, scale: 0.14, opacity: 0 });
    this.gsap.set(d.outlines, { scale: 0.14, opacity: 0 });

    this.gsap.set(d.shot4Stage, { autoAlpha: 1, visibility: 'visible' });
    this.gsap.set(d.wordVali, { y: '-58vh', scaleX: 1, scaleY: 1, opacity: 1 });
    this.gsap.set(d.wordMikonan, { y: '58vh', scaleX: 1, scaleY: 1, opacity: 1 });

    s.loaderAmt = 0;
    s.pointIntensity = 0;
    s.pointScaleCore = 0.25;
    s.pointStreak = 0;
    s.wordForm = 0;
    this.stage.pointWorld.set(0, 0, 0.25);
    this.stage.clearTrail();

    const tl = this.gsap.timeline({ defaults: { overwrite: 'auto' } });
    this.introTl = tl;

    // ------------------------------------------------------------------
    // SHOT 1 (0.00–0.85s): Point ignites -> thin blue line shoots & slices screen open
    // ------------------------------------------------------------------
    tl.call(() => {
      this.setPhase('shot1_ignite_slice');
      this._mark('shot1_ignite');
      this.sound.playIgnite();
    }, [], 0.0);

    tl.to(s, { pointIntensity: 1.0, pointScaleCore: 1.38, pointStreak: 0.95, duration: 0.26, ease: this.easeSlam }, 0.04);
    tl.to(s, { pointScaleCore: 0.94, pointStreak: 0.22, dustReveal: 0.34, duration: 0.28, ease: 'power3.out' }, 0.30);

    // Thin electric-blue line shoots straight outward from the point!
    tl.set(d.blueSlice, { opacity: 1 }, 0.28);
    tl.to(d.blueSlice, { scaleX: 1, duration: 0.36, ease: 'power4.out' }, 0.28);

    // Slices black curtains apart vertically revealing a bright slit for Shot 2
    tl.to(d.sliceTop, { yPercent: -102, duration: 0.38, ease: 'power3.inOut' }, 0.56);
    tl.to(d.sliceBottom, { yPercent: 102, duration: 0.38, ease: 'power3.inOut' }, 0.56);
    tl.to(d.blueSlice, { opacity: 0, scaleY: 3.5, duration: 0.26, ease: 'power2.out' }, 0.72);
    tl.to(this.stage.pointWorld, { x: 1.6, y: -0.78, duration: 0.42, ease: this.easeArc }, 0.56);

    // ------------------------------------------------------------------
    // SHOT 2 (0.85–2.55s): «سلام» slams right -> «چطوری؟» drops, bounces & knocks «سلام» -> whip left!
    // ------------------------------------------------------------------
    tl.call(() => {
      this.setPhase('shot2_salam_chetori');
      this._mark('shot2_salam');
      this.sound.playBeat(293.66);
    }, [], TIMING.greetingStart);

    // «سلام» slams huge from the right
    tl.to(d.wordSalam, { x: 0, skewX: 0, duration: 0.34, ease: this.easeSlam }, 0.85);
    tl.to(this.stage.pointWorld, { x: -1.35, y: -0.78, duration: 0.48, ease: this.easeArc }, 0.85);

    // «چطوری؟» drops steeply from above with elastic bounce
    tl.to(d.wordChetori, { y: 0, duration: 0.46, ease: 'bounce.out' }, 1.20);
    // Physical knock on «سلام» right as «چطوری؟» hits baseline (~1.37s!)
    tl.to(d.wordSalam, { x: 30, rotate: -3.2, duration: 0.08, ease: 'power2.out' }, 1.36);
    tl.to(d.wordSalam, { x: 0, rotate: 0, duration: 0.42, ease: 'elastic.out(1, 0.48)' }, 1.44);
    tl.call(() => this.sound.playGridSnap(), [], 1.36);

    // Hold cleanly until 2.22s (~0.65s read hold!), then whip BOTH left w/ motion blur
    tl.call(() => {
      d.wordSalam.classList.add('is-whip-left');
      d.wordChetori.classList.add('is-whip-left');
    }, [], 2.22);
    tl.to([d.wordSalam, d.wordChetori], {
      x: '-115vw',
      skewX: 18,
      duration: 0.34,
      stagger: 0.04,
      ease: this.easeWhipOut,
      onComplete: () => {
        d.wordSalam.classList.remove('is-whip-left');
        d.wordChetori.classList.remove('is-whip-left');
        d.shot2Stage.style.visibility = 'hidden';
      },
    }, 2.22);
    tl.to(this.stage.pointWorld, { x: 1.55, y: 0.15, duration: 0.34, ease: this.easeWhipOut }, 2.22);

    // ------------------------------------------------------------------
    // SHOT 3 (2.52–4.28s): «من» rises from floor mask -> «امیرعلی‌ام» depth rush w/ 3 outline trails!
    // ------------------------------------------------------------------
    tl.call(() => {
      this.setPhase('shot3_man_amirali');
      this._mark('shot3_man');
      this.sound.playBeat(349.23);
    }, [], TIMING.nameStart);

    tl.to(d.wordMan, {
      yPercent: 0,
      duration: 0.34,
      ease: this.easeSlam,
      onComplete: () => d.wordMan.parentElement.classList.add('is-open'),
    }, 2.52);

    // Solid «امیرعلی‌ام» rushes forward from deep behind camera and stops dead sharp
    tl.set(d.wordAmirali, { opacity: 1 }, 2.74);
    tl.to(d.wordAmirali, { scale: 1.0, duration: 0.48, ease: this.easeRush }, 2.74);

    // 3 staggered hollow outline copies trail dramatically behind, then collapse into solid word!
    d.outlines.forEach((el, idx) => {
      const lag = 0.045 * (idx + 1);
      tl.set(el, { opacity: 0.88 - idx * 0.18 }, 2.74 + lag);
      tl.to(el, { scale: 1.0 + (idx + 1) * 0.22, duration: 0.32, ease: 'power3.out' }, 2.74 + lag);
      tl.to(el, { scale: 1.0, opacity: 0, duration: 0.22, ease: 'power3.in' }, 3.16 + idx * 0.02);
    });

    tl.to(this.stage.pointWorld, { x: -0.95, y: -0.82, duration: 0.56, ease: this.easeArc }, 2.74);

    // Clean full-word vertical split (zero mask sliver!)
    tl.set(d.blueSlice, { opacity: 0, scaleX: 0, scaleY: 1 }, 3.98);
    tl.to(d.blueSlice, { opacity: 1, scaleX: 1, duration: 0.20, ease: 'power4.out' }, 3.98);
    tl.to(d.wordMan, { y: '-52vh', opacity: 0, duration: 0.24, ease: this.easeWhipOut }, 4.02);
    tl.to(d.wordAmirali, { y: '52vh', opacity: 0, duration: 0.24, ease: this.easeWhipOut, onComplete: () => { d.shot3Stage.style.visibility = 'hidden'; } }, 4.02);
    tl.to(d.blueSlice, { opacity: 0, duration: 0.16 }, 4.22);

    // ------------------------------------------------------------------
    // SHOT 4 (4.24–5.98s): Screen split -> «ولی صدام» top + «می‌کنن…» bottom -> collide & shatter into «طالٮ»!
    // ------------------------------------------------------------------
    tl.call(() => {
      this.setPhase('shot4_split_collide');
      this._mark('shot4_split');
      this.sound.playBeat(392.0);
    }, [], TIMING.aliasStart);

    tl.to(d.wordVali, { y: 0, duration: 0.42, ease: this.easeSlam }, 4.24);
    tl.to(d.wordMikonan, { y: 0, duration: 0.42, ease: this.easeSlam }, 4.28);

    // Collide tightly at exact center (~5.14s)!
    tl.to(d.wordVali, { y: 26, scaleX: 1.18, scaleY: 0.72, duration: 0.16, ease: this.easeCollide }, 5.04);
    tl.to(d.wordMikonan, { y: -26, scaleX: 1.18, scaleY: 0.72, duration: 0.16, ease: this.easeCollide }, 5.04);

    // Shatter straight into the Three.js particle cloud -> «طالٮ» (U+066E)!
    tl.call(() => {
      this._mark('shot4_collide');
      this.sound.playParticleGather();
    }, [], 5.20);
    tl.to([d.wordVali, d.wordMikonan], {
      scaleX: 1.45, scaleY: 0.12, opacity: 0, duration: 0.12, ease: 'power3.in',
      onComplete: () => { d.shot4Stage.style.visibility = 'hidden'; },
    }, 5.20);

    // Particles burst outward and speed-ramp straight into razor-sharp «طالٮ»!
    tl.to(s, { wordForm: 0.28, dustReveal: 0.56, duration: 0.16, ease: 'power2.out' }, 5.20);
    tl.to(s, { wordForm: 1.0, duration: 0.88, ease: this.easeSlam }, 5.36);

    // Point descends calmly to resting anchor ready for drag
    tl.to(this.stage.pointWorld, {
      x: () => this.stage.restPointWorld.x,
      y: () => this.stage.restPointWorld.y,
      z: 0.28,
      duration: 0.92,
      ease: this.easeArc,
    }, 5.38);

    // ------------------------------------------------------------------
    // SHOT 5 (6.45s < 7.0s!): Calm settle -> Drag Ready!
    // ------------------------------------------------------------------
    tl.call(() => this._enterDragReady(), [], TIMING.dragReadyAt);
  }

  _startReducedMotion() {
    const d = this.dom;
    const s = this.stage.state;
    this.gsap.set([d.sliceTop, d.sliceBottom, d.blueSlice], { opacity: 0 });
    this.gsap.set(d.shot2Stage, { autoAlpha: 1, visibility: 'visible' });
    this.gsap.set([d.wordSalam, d.wordChetori], { x: 0, y: 0, opacity: 0 });
    this.gsap.set(d.shot3Stage, { autoAlpha: 1, visibility: 'visible' });
    this.gsap.set([d.wordMan, d.wordAmirali], { x: 0, y: 0, scale: 1, yPercent: 0, opacity: 0 });
    this.gsap.set(d.shot4Stage, { autoAlpha: 1, visibility: 'visible' });
    this.gsap.set([d.wordVali, d.wordMikonan], { y: 0, opacity: 0 });

    s.loaderAmt = 0;
    s.pointIntensity = 1.0;
    s.dustReveal = 0.25;
    this.stage.pointWorld.set(0, 0, 0.25);

    const tl = this.gsap.timeline();
    this.introTl = tl;
    tl.to([d.wordSalam, d.wordChetori], { opacity: 1, duration: 0.25 }, 0.3)
      .to([d.wordSalam, d.wordChetori], { opacity: 0, duration: 0.2 }, 1.8)
      .to([d.wordMan, d.wordAmirali], { opacity: 1, duration: 0.25 }, 2.1)
      .to([d.wordMan, d.wordAmirali], { opacity: 0, duration: 0.2 }, 3.4)
      .to([d.wordVali, d.wordMikonan], { opacity: 1, duration: 0.25 }, 3.7)
      .to([d.wordVali, d.wordMikonan], { opacity: 0, duration: 0.2 }, 4.7)
      .to(s, { wordForm: 1.0, duration: 0.35 }, 4.8)
      .call(() => {
        this.stage.pointWorld.copy(this.stage.restPointWorld);
        this._enterDragReady();
      }, [], 5.3);
  }

  _enterDragReady() {
    if (this.dropped) return;
    this.setPhase('scene2_drag_ready');
    this._mark('drag_ready');
    this.interactiveReady = true;
    this.idleTimer = 0;

    const h = this.dom.pointHandle;
    h.disabled = false;
    h.setAttribute('aria-hidden', 'false');
    h.setAttribute('tabindex', '0');
    h.classList.add('is-active');

    this.gsap.set([this.dom.dotSlotRing, this.dom.dragGuide, this.dom.dragPrompt], { visibility: 'visible' });
    this._syncInteractiveOverlay(false);

    this.gsap.to(this.dom.dragPrompt, { opacity: 1, duration: 0.42, ease: this.easeSlam });
    this.gsap.to(this.dom.dotSlotRing, { opacity: 1, duration: 0.42, ease: 'power2.out' });
    this.gsap.to(this.dom.dragGuide, { opacity: 1, duration: 0.48, ease: 'power2.out' });

    // Start gliding finger hint on touch screens!
    if (this.profile.isMobile && !this.profile.reducedMotion) {
      this._startTouchFingerHint();
    }
  }

  _startTouchFingerHint() {
    const finger = this.dom.touchFingerHint;
    const pathEl = this.dom.dragGuidePath;
    if (!finger || !pathEl) return;
    this.gsap.set(finger, { visibility: 'visible', opacity: 0 });
    const play = () => {
      if (this.dropped || this.isDragging) return;
      const proxy = { t: 0 };
      if (this.touchHintTl) this.touchHintTl.kill();
      this.touchHintTl = this.gsap.timeline({
        onComplete: () => {
          if (!this.dropped && !this.isDragging) this.touchHintTl = this.gsap.delayedCall(1.2, play);
        },
      }).to(proxy, {
        t: 1, duration: 1.25, ease: this.easeArc,
        onUpdate: () => {
          const len = Math.max(10, pathEl.getTotalLength());
          const pt = pathEl.getPointAtLength(proxy.t * len);
          finger.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
          finger.style.opacity = String(Math.sin(proxy.t * Math.PI) * 0.92);
        },
      });
    };
    play();
  }

  _stopTouchFingerHint() {
    if (this.touchHintTl) { this.touchHintTl.kill(); this.touchHintTl = null; }
    if (this.dom.touchFingerHint) {
      this.dom.touchFingerHint.style.opacity = '0';
      this.dom.touchFingerHint.style.visibility = 'hidden';
    }
  }

  _showGhostHint() {
    if (this.dropped || this.isDragging || this.ghostHintActive) return;
    this.ghostHintActive = true;
    this.metrics.ghostHintsShown++;

    const hintPath = this.dom.ghostHintTrail;
    const bead = this.dom.ghostHintBead;
    const pathLen = Math.max(10, hintPath.getTotalLength());
    hintPath.style.strokeDasharray = `${pathLen} ${pathLen}`;
    hintPath.style.strokeDashoffset = `${pathLen}`;
    hintPath.style.opacity = '0.88';

    const playOnce = () => {
      if (this.dropped || this.isDragging) { this._hideGhostHint(); return; }
      const proxy = { t: 0 };
      if (this.ghostHintTl) this.ghostHintTl.kill();
      this.ghostHintTl = this.gsap.timeline({
        onComplete: () => {
          if (!this.dropped && !this.isDragging) {
            this.ghostHintTl = this.gsap.delayedCall(1.3, playOnce);
          }
        },
      });
      this.ghostHintTl
        .to(proxy, {
          t: 1, duration: 1.05, ease: this.easeArc,
          onUpdate: () => {
            const pLen = Math.max(10, hintPath.getTotalLength());
            const pt = hintPath.getPointAtLength(proxy.t * pLen);
            bead.setAttribute('cx', pt.x.toFixed(1));
            bead.setAttribute('cy', pt.y.toFixed(1));
            bead.setAttribute('opacity', Math.sin(proxy.t * Math.PI).toFixed(2));
            hintPath.style.strokeDashoffset = `${(1 - proxy.t) * pLen}`;
          },
        })
        .to(hintPath, { opacity: 0, duration: 0.36, ease: 'power2.out' })
        .set(bead, { opacity: 0 })
        .set(hintPath, { opacity: 0.88 });
    };
    playOnce();
  }

  _hideGhostHint() {
    this.ghostHintActive = false;
    if (this.ghostHintTl) { this.ghostHintTl.kill(); this.ghostHintTl = null; }
    this.dom.ghostHintTrail.style.opacity = '0';
    this.dom.ghostHintBead.setAttribute('opacity', '0');
  }

  _springBackToRest() {
    this.metrics.springBacks++;
    this.idleTimer = 0;
    this.sound.stopMagneticHum();
    if (this.springTween) this.springTween.kill();

    const rest = this.stage.restPointWorld;
    this.dom.dotSlotRing.classList.remove('is-armed');
    this.springTween = this.gsap.to(this.stage.pointWorld, { x: rest.x, y: rest.y, z: 0.28, duration: 0.62, ease: 'elastic.out(1, 0.56)' });
    this.gsap.to(this.stage.state, { pointScaleCore: 0.92, pointStreak: 0.12, duration: 0.32, ease: 'power2.out' });
  }

  _executeDrop(trigger) {
    if (this.dropped) return;
    this.dropped = true;
    this.interactiveReady = false;
    this.isDragging = false;
    this.activePointerId = null;
    document.body.classList.remove('is-grabbing');
    this.metrics.dropTrigger = trigger;
    this._mark('drop_impact');

    this._hideGhostHint();
    this._stopTouchFingerHint();
    if (this.springTween) this.springTween.kill();

    const h = this.dom.pointHandle;
    h.classList.remove('is-active', 'is-dragging');
    h.disabled = true;
    h.setAttribute('aria-hidden', 'true');
    h.setAttribute('tabindex', '-1');
    this.dom.nameSrStatus.textContent = TEXT.fullName;
    this.dom.dotSlotRing.classList.remove('is-armed');

    this.stage.pointWorld.copy(this.stage.dotWorldTarget);

    this.gsap.killTweensOf([this.dom.dotSlotRing, this.dom.dragGuide, this.dom.dragPrompt, this.dom.scrollCue]);
    this.gsap.to([this.dom.dotSlotRing, this.dom.dragGuide, this.dom.dragPrompt], {
      opacity: 0, duration: 0.18, ease: 'power2.out',
      onComplete: () => this.gsap.set([this.dom.dotSlotRing, this.dom.dragGuide, this.dom.dragPrompt], { visibility: 'hidden' }),
    });

    this.sound.playDropImpact();

    if (this.profile.reducedMotion) {
      this.stage.state.flood = 1.0;
      this.stage.state.dustReveal = 0.8;
      this.stage.state.hoverBreath = 1.0;
      this._mark('drop_complete');
      this._unlockScroll();
      this.setPhase('scene2_complete');
      return;
    }

    const s = this.stage.state;
    const d = this.dom;
    const dotPx = this.stage.worldToScreen(this.stage.dotWorldTarget, this._slotPx);
    d.impactFlash.style.setProperty('--ix', `${dotPx.x.toFixed(0)}px`);
    d.impactFlash.style.setProperty('--iy', `${dotPx.y.toFixed(0)}px`);

    const freezeStart = performance.now();
    this.setPhase('scene2_freeze');
    s.frozen = true;
    s.impactFlash = 1.0;
    s.pointScaleCore = 1.24;
    s.pointStreak = 1.0;
    d.impactFlash.style.opacity = '1';

    window.setTimeout(() => {
      s.frozen = false;
      this.metrics.freezeDurationMs = +(performance.now() - freezeStart).toFixed(1);
      this._mark('freeze_released');
      this.setPhase('scene2_shockwave');

      this.gsap.to(d.impactFlash, { opacity: 0, duration: 0.24, ease: 'power3.out' });
      this.gsap.to(s, { impactFlash: 0, duration: 0.22, ease: 'power2.out' });

      // Giant «طالب» punch forward + opposing repeated «طالب» marquee lines behind it!
      this.gsap.set(d.dropKinetic, { visibility: 'visible', opacity: 1 });
      this.gsap.set(d.marqueeR1, { xPercent: -18, opacity: 0 });
      this.gsap.set(d.marqueeR2, { xPercent: 18, opacity: 0 });
      this.gsap.set(d.marqueeR3, { xPercent: -14, opacity: 0 });

      s.shockActive = 1.0;
      s.shockProgress = 0.0;
      s.shockParticleTime = 0.01;

      const dropTl = this.gsap.timeline({
        onComplete: () => {
          s.shockActive = 0;
          s.shockParticleTime = 0;
          s.hoverBreath = 1.0;
          this.gsap.set(d.dropKinetic, { visibility: 'hidden', opacity: 0 });
          this._mark('drop_complete');
          this._unlockScroll();
          this.setPhase('scene2_complete');
        },
      });

      dropTl.to(s, { shockProgress: 1.0, duration: 0.9, ease: 'power2.out' }, 0);
      dropTl.to(s, { shockParticleTime: 1.35, duration: 1.1, ease: 'none' }, 0);
      dropTl.to(s, { cameraZ: 5.45, duration: 0.22, ease: this.easeImpact }, 0);
      dropTl.to(s, { cameraZ: 6.08, duration: 0.86, ease: 'power3.out' }, 0.22);
      dropTl.to(s, { flood: 1.0, dustReveal: 0.92, duration: 0.92, ease: 'power2.out' }, 0.02);
      dropTl.to(s, { pointScaleCore: 0.96, pointStreak: 0.14, duration: 0.64, ease: 'power3.out' }, 0.04);

      // Giant «طالب» punches forward then hands smoothly back to the serene particle «طالب»!
      dropTl.fromTo(d.giantTalab, { scale: 0.58, opacity: 0 }, { scale: 1.14, opacity: 1, duration: 0.24, ease: this.easeSlam }, 0.02);
      dropTl.to(d.giantTalab, { scale: 1.0, duration: 0.22, ease: 'power2.out' }, 0.26);
      dropTl.to(d.giantTalab, { scale: 1.32, opacity: 0, duration: 0.42, ease: 'power3.in' }, 0.72);

      // Opposing «طالب» marquee lines race swiftly behind it!
      dropTl.to(d.marqueeR1, { xPercent: 18, opacity: 0.82, duration: 0.88, ease: 'power2.out' }, 0.0);
      dropTl.to(d.marqueeR2, { xPercent: -18, opacity: 0.92, duration: 0.88, ease: 'power2.out' }, 0.0);
      dropTl.to(d.marqueeR3, { xPercent: 16, opacity: 0.76, duration: 0.88, ease: 'power2.out' }, 0.0);
      dropTl.to([d.marqueeR1, d.marqueeR2, d.marqueeR3], { opacity: 0, duration: 0.34, ease: 'power2.in' }, 0.86);
    }, TIMING.freezeMs);
  }

  skip() {
    if (this.introTl) this.introTl.kill();
    if (this.springTween) this.springTween.kill();
    this._hideGhostHint();
    this._stopTouchFingerHint();
    document.body.classList.remove('is-grabbing');

    const d = this.dom;
    const s = this.stage.state;
    this.dropped = true;
    this.interactiveReady = false;
    this.isDragging = false;
    this.activePointerId = null;
    s.frozen = false;
    s.loaderAmt = 0;
    s.pointIntensity = 1.0;
    s.pointScaleCore = 0.96;
    s.pointStreak = 0.14;
    s.wordForm = 1.0;
    s.flood = 0.46;
    s.dustReveal = 0.92;
    s.impactFlash = 0;
    s.shockActive = 0;
    s.shockParticleTime = 0;
    s.hoverBreath = 1.0;

    this.metrics.dropTrigger = 'skip';
    this._mark('skipped_to_scene5');

    this.gsap.killTweensOf([
      d.sliceTop, d.sliceBottom, d.blueSlice,
      d.wordSalam, d.wordChetori, d.wordMan, d.wordAmirali, ...d.outlines,
      d.wordVali, d.wordMikonan, d.dropKinetic, d.giantTalab,
      d.marqueeR1, d.marqueeR2, d.marqueeR3,
      d.dotSlotRing, d.dragGuide, d.dragPrompt, d.impactFlash, d.scrollCue,
    ]);
    this.gsap.set([
      d.sliceTop, d.sliceBottom, d.blueSlice,
      d.shot2Stage, d.shot3Stage, d.shot4Stage, d.dropKinetic,
      d.dotSlotRing, d.dragGuide, d.dragPrompt, d.impactFlash,
    ], { opacity: 0, visibility: 'hidden' });

    const h = d.pointHandle;
    h.classList.remove('is-active', 'is-dragging');
    h.disabled = true;
    h.setAttribute('aria-hidden', 'true');
    h.setAttribute('tabindex', '-1');
    d.nameSrStatus.textContent = TEXT.fullName;

    this._unlockScroll(false);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: Math.round(maxScroll * WORLD.s5SkipProgress), behavior: 'instant' });
    this._applyContinuousScroll(WORLD.s5SkipProgress);
    this.setPhase('scene5_projects_skipped');
    window.dispatchEvent(new CustomEvent('talab:skip-to-projects'));
  }

  _setScrollLocked(locked) {
    this.scrollUnlocked = !locked;
    document.documentElement.classList.toggle('is-scroll-locked', locked);
    document.body.classList.toggle('is-scroll-locked', locked);
    document.body.classList.toggle('is-scroll-unlocked', !locked);
    document.body.dataset.scrollUnlocked = locked ? 'false' : 'true';
    if (locked) window.scrollTo(0, 0);
  }

  _unlockScroll(showCue = true) {
    this._setScrollLocked(false);
    this.dom.skipBtn.classList.add('is-hidden');
    if (showCue) {
      this.gsap.to(this.dom.scrollCue, { opacity: 0.92, duration: 0.6, ease: this.easeSlam });
    } else {
      this.gsap.killTweensOf(this.dom.scrollCue);
      this.dom.scrollCue.style.opacity = '0';
    }

    if (this.scrollTrigger) this.scrollTrigger.kill();
    this.ScrollTrigger.refresh();
    this.scrollTrigger = this.ScrollTrigger.create({
      trigger: this.dom.scrollTrack,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
      onUpdate: (self) => this._applyContinuousScroll(self.progress),
    });
  }

  _applyContinuousScroll(p) {
    const s = this.stage.state;
    s.scrollDrift = p;

    // Make sure giant drop kinetic layer stays cleared if user scrolls early
    if (p > 0.01) {
      this.gsap.killTweensOf(this.dom.dropKinetic);
      this.dom.dropKinetic.style.opacity = '0';
      this.dom.dropKinetic.style.visibility = 'hidden';
      this.gsap.killTweensOf(this.dom.scrollCue);
      this.dom.scrollCue.style.opacity = String(Math.max(0, 0.92 * (1 - p * 18)));
    }

    const dx = this.stage.dotWorldTarget.x;
    const dy = this.stage.dotWorldTarget.y;
    const s3x = WORLD.s3CenterX;
    const s4y = WORLD.s4CenterY;
    const s5x = WORLD.s5CenterX;
    const s5y = WORLD.s5CenterY;

    const journeyActive = p > 0.05;
    this.dom.sceneJourney.classList.toggle('is-visible', journeyActive);
    this.dom.sceneJourney.setAttribute('aria-hidden', journeyActive ? 'false' : 'true');

    if (p < 0.025) this.metrics.scrollStage = 's2_complete';
    else if (p < 0.11) this.metrics.scrollStage = 's2_dot_dive';
    else if (p < 0.22) this.metrics.scrollStage = 's3_ai';
    else if (p < 0.31) this.metrics.scrollStage = 's3_code';
    else if (p < 0.40) this.metrics.scrollStage = 's3_invent';
    else if (p < 0.48) this.metrics.scrollStage = 's4_camera_fall';
    else if (p < 0.58) this.metrics.scrollStage = 's4_grid_hold';
    else if (p < 0.66) this.metrics.scrollStage = 's5_pull_out';
    else if (p < 0.85) this.metrics.scrollStage = 's5_projects';
    else if (p < 0.93) this.metrics.scrollStage = 's6_collapse';
    else this.metrics.scrollStage = 's6_finale';

    if (this.profile.reducedMotion) {
      if (p <= 0.58) {
        s.cameraX = lerp(0, s3x, smooth01((p - 0.05) / 0.12));
        s.cameraY = lerp(0, s4y, smooth01((p - 0.39) / 0.12));
        s.cameraZ = lerp(6.08, 6.25, smooth01(p / 0.15));
      } else if (p <= 0.85) {
        const t5 = smooth01((p - 0.58) / 0.1);
        s.cameraX = lerp(s3x, s5x, t5);
        s.cameraY = s5y;
        s.cameraZ = lerp(6.25, this.profile.isMobile ? 16.0 : 14.5, t5);
      } else {
        s.cameraX = s5x;
        s.cameraY = s5y;
        s.cameraZ = lerp(this.profile.isMobile ? 16.0 : 14.5, 6.6, smooth01((p - 0.85) / 0.1));
      }
      s.lookX = s.cameraX;
      s.lookY = s.cameraY;
      s.lookZ = 0;
    } else {
      const diveT = smooth01(p / 0.095);
      const panRightT = smooth01((p - 0.07) / 0.10);
      const s3DriftT = Math.max(0, Math.min(1, (p - 0.17) / 0.22));
      const fallT = easeOutQuint((p - 0.39) / 0.12);
      const panLeftT = smooth01((p - 0.56) / 0.12);
      const pullOutZ = this.profile.isMobile ? 16.0 : 14.5;
      const collapseCamT = smooth01((p - 0.85) / 0.12);

      let camX = lerp(0, dx, diveT);
      camX = lerp(camX, s3x - 0.4, panRightT);
      if (p > 0.17 && p <= 0.39) camX = s3x - 0.4 + s3DriftT * 0.8;
      if (p > 0.39 && p <= 0.56) camX = lerp(s3x + 0.4, s3x, smooth01((p - 0.39) / 0.10));
      if (p > 0.56) camX = lerp(s3x, s5x, panLeftT);

      let camY = lerp(0, dy, diveT);
      camY = lerp(camY, 0.0, panRightT);
      if (p > 0.39 && p <= 0.56) camY = lerp(0.0, s4y, fallT);
      if (p > 0.56) camY = s5y;

      let camZ = lerp(6.08, 1.25, diveT);
      camZ = lerp(camZ, 5.65, panRightT);
      if (p > 0.39 && p <= 0.56) camZ = lerp(5.65, 6.25, smooth01((p - 0.39) / 0.12));
      if (p > 0.56 && p <= 0.85) camZ = lerp(6.25, pullOutZ, panLeftT);
      if (p > 0.85) camZ = lerp(pullOutZ, 6.4, collapseCamT);

      const fallPitchDip = p > 0.39 && p < 0.55
        ? Math.sin(Math.max(0, Math.min(1, (p - 0.39) / 0.14)) * Math.PI) * -1.35
        : 0;

      s.cameraX = camX;
      s.cameraY = camY;
      s.cameraZ = camZ;
      s.lookX = p > 0.56 ? lerp(s3x, s5x, panLeftT) : (p > 0.39 ? s3x : lerp(camX, s3x, panRightT));
      s.lookY = camY + fallPitchDip;
      s.lookZ = 0;
    }

    const sculptMix = smooth01((p - 0.075) / 0.075);
    s.sculptMix = sculptMix;
    if (this.stage.wordPoints) {
      this.stage.wordPoints.position.set(
        lerp(this.stage.wordGroupPos.x, s3x, sculptMix),
        lerp(this.stage.wordGroupPos.y, this.profile.isMobile ? 0.34 : 0.38, sculptMix),
        0
      );
    }
    const m01 = smooth01((p - 0.195) / 0.06);
    const m12 = smooth01((p - 0.295) / 0.06);
    s.morphPhase = m01 + m12;
    s.fallScatter = smooth01((p - 0.39) / 0.11);

    s.bgCenterBias = smooth01((p - 0.10) / 0.18);
    if (p < 0.12) s.flood = lerp(1.0, 0.72, smooth01(p / 0.11));
    else if (p < 0.42) s.flood = lerp(0.72, 0.48, smooth01((p - 0.12) / 0.30));
    else if (p < 0.85) s.flood = lerp(0.48, 0.36, smooth01((p - 0.42) / 0.25));
    else s.flood = lerp(0.36, 0.08, smooth01((p - 0.85) / 0.13));

    s.dustReveal = p > 0.85 ? lerp(0.92, 0.18, smooth01((p - 0.85) / 0.13)) : 0.92;
    s.gridHorizonAlpha = smooth01((p - 0.42) / 0.09) * (1 - smooth01((p - 0.56) / 0.06)) * 0.22;

    if (p <= 0.075) {
      this.stage.pointWorld.set(dx, dy, 0.2);
      const diveGlow = smooth01(p / 0.08);
      s.pointScaleCore = lerp(0.96, 1.55, diveGlow);
      s.pointStreak = lerp(0.14, 0.9, diveGlow);
      s.sunBoost = 0;
    } else if (p <= 0.39) {
      const leadT = smooth01((p - 0.075) / 0.09);
      const orbR = p < 0.30 ? lerp(0.18, 0.06, m01) : 0.0;
      const orbitAng = (p - 0.12) * 20.0;
      this.stage.pointWorld.set(
        lerp(dx, s3x + Math.cos(orbitAng) * orbR, leadT),
        lerp(dy, (this.profile.isMobile ? 0.34 : 0.38) + Math.sin(orbitAng) * orbR * 0.6, leadT),
        0.26
      );
      s.pointScaleCore = lerp(1.55, 0.88, leadT);
      s.pointStreak = lerp(0.9, 0.22, leadT);
      s.sunBoost = 0;
    } else if (p <= 0.56) {
      const fDotT = easeOutQuint((p - 0.39) / 0.11);
      const snapSweepT = smooth01((p - 0.48) / 0.08);
      const restGridX = this.profile.isMobile ? s3x : s3x - this._getGridWidthWorld() * 0.40;
      const restGridY = this.profile.isMobile ? s4y - this._getGridHeightWorld() * 0.62 : s4y - this._getGridHeightWorld() * 0.25;
      this.stage.pointWorld.set(
        lerp(s3x, restGridX, snapSweepT),
        lerp(this.profile.isMobile ? 0.34 : 0.38, restGridY, fDotT),
        0.28
      );
      s.pointScaleCore = 0.92;
      s.pointStreak = 0.16 + Math.sin(snapSweepT * Math.PI) * 0.72;
      s.sunBoost = 0;
    } else if (p <= 0.85) {
      const toSunT = smooth01((p - 0.56) / 0.12);
      const restGridX = this.profile.isMobile ? s3x : s3x - this._getGridWidthWorld() * 0.40;
      const restGridY = this.profile.isMobile ? s4y - this._getGridHeightWorld() * 0.62 : s4y - this._getGridHeightWorld() * 0.25;
      this.stage.pointWorld.set(lerp(restGridX, s5x, toSunT), lerp(restGridY, s5y, toSunT), 0);
      s.sunBoost = toSunT;
      s.pointScaleCore = lerp(0.92, 1.12, toSunT);
      s.pointStreak = 0.22 + toSunT * 0.28;
    } else {
      const backT = smooth01((p - 0.85) / 0.11);
      this.stage.pointWorld.set(s5x, s5y, 0);
      s.sunBoost = lerp(1.0, 0.06, backT);
      s.pointScaleCore = lerp(1.12, 0.96, backT);
      s.pointStreak = lerp(0.5, 0.22, backT);
    }

    const windows = [
      { start: 0.10, peak: 0.15, end: 0.225 },
      { start: 0.21, peak: 0.265, end: 0.325 },
      { start: 0.31, peak: 0.365, end: 0.41 },
    ];
    let activeIdx = -1;
    for (let i = 0; i < this.dom.s3Labels.length; i++) {
      const w = windows[i];
      const enter = smooth01((p - w.start) / (w.peak - w.start));
      const exit = smooth01((p - (w.end - 0.04)) / 0.04);
      const alpha = enter * (1 - exit);
      const shiftX = lerp(34, 0, enter) - lerp(0, 34, exit);
      this.dom.s3Labels[i].style.opacity = alpha.toFixed(3);
      this.dom.s3Labels[i].style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
      if (alpha > 0.5) activeIdx = i;
    }
    if (activeIdx !== -1 && activeIdx !== this._lastMorphIdx) {
      this._lastMorphIdx = activeIdx;
      this.sound.playMorphCue(activeIdx);
    }

    const s4FadeOut = 1 - smooth01((p - 0.56) / 0.06);
    const gridStageVis = smooth01((p - 0.41) / 0.07) * s4FadeOut;
    this.dom.s4GridStage.style.opacity = gridStageVis.toFixed(3);
    const rawSnap = Math.max(0, Math.min(1, (p - 0.48) / 0.075));
    const snapEase = this.profile.reducedMotion ? smooth01(rawSnap) : easeOutQuint(rawSnap);
    this.dom.s4GridRules.style.opacity = (smooth01((p - 0.47) / 0.06) * s4FadeOut * 0.96).toFixed(3);
    this.dom.s4GridRules.style.transform = `translate(-50%, -50%) scale(${lerp(1.06, 1.0, snapEase).toFixed(3)})`;

    if (rawSnap > 0.7 && p < 0.57 && !this._gridSnapAudioFired) {
      this._gridSnapAudioFired = true;
      this.sound.playGridSnap();
    } else if (rawSnap < 0.3) {
      this._gridSnapAudioFired = false;
    }

    const isMob = this.profile.isMobile;
    const gridW = isMob ? window.innerWidth * 0.88 : Math.min(window.innerWidth * 0.88, 940);
    const gridH = isMob ? Math.min(window.innerHeight * 0.44, 320) : Math.min(window.innerHeight * 0.46, 300);
    for (let i = 0; i < this.dom.s4Words.length; i++) {
      let cellX = 0, cellY = 0;
      if (isMob) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        cellX = (1 - col) * (gridW / 3);
        cellY = (row - 1) * (gridH / 3);
      } else {
        const col = i < 5 ? i : i - 5;
        const row = i < 5 ? 0 : 1;
        cellX = (2 - col) * (gridW / 5);
        cellY = (row === 0 ? -0.25 : 0.25) * gridH;
      }
      const stagger = i * 0.032;
      const wSnap = this.profile.reducedMotion
        ? smooth01(rawSnap)
        : easeOutQuint(Math.max(0, Math.min(1, (rawSnap - stagger) / (1 - stagger * 0.5))));
      const loose = LOOSE_OFFSETS[i];
      const x = lerp(loose.x * (isMob ? 0.52 : 1.0), cellX, wSnap);
      const y = lerp(loose.y * (isMob ? 0.65 : 1.0), cellY, wSnap);
      const rot = this.profile.reducedMotion ? 0 : lerp(loose.rot, 0, wSnap);
      const scale = this.profile.reducedMotion ? 1 : lerp(loose.s, 1.0, wSnap);
      this.dom.s4Words[i].style.opacity = Math.min(1, gridStageVis * (0.62 + 0.38 * wSnap)).toFixed(3);
      this.dom.s4Words[i].style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      this.dom.s4Words[i].classList.toggle('is-snapped', wSnap > 0.92);
    }

    const s5In = smooth01((p - 0.60) / 0.09);
    const s5Collapse = smooth01((p - 0.85) / 0.11);
    s.s5Opacity = s5In;
    s.s5Collapse = s5Collapse;

    const s5Active = s5In > 0.25 && s5Collapse < 0.72;
    this.dom.s5Layer.classList.toggle('is-active', s5Active);
    this.dom.s5Layer.setAttribute('aria-hidden', s5Active ? 'false' : 'true');
    if (!s5Active && this.activeProjectId) this.closeProjectPanel();

    const s6Vis = smooth01((p - 0.915) / 0.075);
    this.dom.s6Layer.classList.toggle('is-active', s6Vis > 0.02);
    this.dom.s6Layer.setAttribute('aria-hidden', s6Vis > 0.3 ? 'false' : 'true');
    this.dom.s6Layer.style.opacity = s6Vis.toFixed(3);
    this.dom.s6Layer.style.transform = `scale(${lerp(0.95, 1.0, s6Vis).toFixed(3)})`;
  }

  _getGridWidthWorld() {
    const pxW = Math.min(window.innerWidth * 0.88, 940);
    const vH = 2 * Math.tan((44 * Math.PI) / 360) * 6.25;
    return (pxW / window.innerWidth) * vH * (window.innerWidth / window.innerHeight);
  }

  _getGridHeightWorld() {
    const pxH = Math.min(window.innerHeight * 0.46, 300);
    return (pxH / window.innerHeight) * 2 * Math.tan((44 * Math.PI) / 360) * 6.25;
  }

  _syncPlanetButtons() {
    if (!this.stage.s5Group.visible || this.stage.state.s5Collapse > 0.8) return;
    const opacityBase = this.stage.state.s5Opacity * (1 - this.stage.state.s5Collapse);

    for (let i = 0; i < this.stage.planets.length; i++) {
      const pl = this.stage.planets[i];
      const hit = this.planetButtons[i];
      if (!hit) continue;
      const sc = this.stage.worldToScreen(pl.worldPos, this._planetPx);
      hit.el.style.transform = `translate3d(${sc.x.toFixed(1)}px, ${sc.y.toFixed(1)}px, 0)`;
      if (!hit.el.classList.contains('is-dimmed')) hit.el.style.opacity = opacityBase.toFixed(2);
      else hit.el.style.opacity = '';
      hit.el.style.zIndex = String(20 + Math.round(pl.group.position.z * 2));
    }
  }

  _syncInteractiveOverlay(armed) {
    const slotPx = this.stage.worldToScreen(this.stage.dotWorldTarget, this._slotPx);
    const pointPx = this.stage.worldToScreen(this.stage.pointWorld, this._pointPx);

    const pulseScale = armed ? 1.12 : 1.0 + Math.sin(this.stage.state.time * 4.2) * 0.08;
    this.dom.dotSlotRing.style.transform = `translate3d(${slotPx.x.toFixed(1)}px, ${slotPx.y.toFixed(1)}px, 0) scale(${pulseScale.toFixed(3)})`;
    this.dom.dotSlotRing.classList.toggle('is-armed', armed);
    this.dom.pointHandle.style.transform = `translate3d(${pointPx.x.toFixed(1)}px, ${pointPx.y.toFixed(1)}px, 0)`;

    const mx = (pointPx.x + slotPx.x) * 0.5 + (this.profile.isMobile ? 28 : 42);
    const my = (pointPx.y + slotPx.y) * 0.5 + 24;
    const d = `M ${pointPx.x.toFixed(1)} ${pointPx.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${slotPx.x.toFixed(1)} ${slotPx.y.toFixed(1)}`;
    this.dom.dragGuidePath.setAttribute('d', d);
    if (!this.isDragging) this.dom.ghostHintTrail.setAttribute('d', d);
  }

  _bindEvents() {
    window.addEventListener('wheel', (e) => { if (!this.scrollUnlocked) e.preventDefault(); }, { passive: false });
    window.addEventListener('touchmove', (e) => { if (!this.scrollUnlocked && !this.isDragging) e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (this.scrollUnlocked) return;
      const scrollKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', ' ', 'Home', 'End'];
      if (scrollKeys.includes(e.key) && document.activeElement !== this.dom.pointHandle) e.preventDefault();
    }, { passive: false });

    window.addEventListener('pointermove', (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      this._parallaxTargetX = nx * (this.profile.isMobile ? 0.06 : 0.16);
      this._parallaxTargetY = -ny * (this.profile.isMobile ? 0.04 : 0.10);
    }, { passive: true });

    const h = this.dom.pointHandle;
    h.addEventListener('pointerdown', (e) => {
      if (!this.interactiveReady || this.dropped) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      e.preventDefault();
      if (this.springTween) this.springTween.kill();
      this._hideGhostHint();
      this._stopTouchFingerHint();
      this.activePointerId = e.pointerId;
      this.isDragging = true;
      this.idleTimer = 0;

      document.body.classList.add('is-grabbing');
      try { h.setPointerCapture(e.pointerId); } catch {}
      h.classList.add('is-dragging');

      const ptPx = this.stage.worldToScreen(this.stage.pointWorld, this._pointPx);
      this._grabOffsetPx.x = ptPx.x - e.clientX;
      this._grabOffsetPx.y = ptPx.y - e.clientY;
      this.stage.screenToWorld(e.clientX + this._grabOffsetPx.x, e.clientY + this._grabOffsetPx.y, 0.28, this._dragWorld);
      this.gsap.to(this.stage.state, { pointScaleCore: 1.18, pointStreak: 0.42, duration: 0.14, ease: 'power2.out' });
    });

    h.addEventListener('pointermove', (e) => {
      if (!this.isDragging || e.pointerId !== this.activePointerId) return;
      this.idleTimer = 0;
      this.stage.screenToWorld(e.clientX + this._grabOffsetPx.x, e.clientY + this._grabOffsetPx.y, 0.28, this._dragWorld);
    });

    const handleRelease = (e) => {
      if (!this.isDragging || e.pointerId !== this.activePointerId) return;
      this.isDragging = false;
      this.activePointerId = null;
      document.body.classList.remove('is-grabbing');
      h.classList.remove('is-dragging');
      try { if (h.hasPointerCapture(e.pointerId)) h.releasePointerCapture(e.pointerId); } catch {}

      const ptPx = this.stage.worldToScreen(this.stage.pointWorld, this._pointPx);
      const slotPx = this.stage.worldToScreen(this.stage.dotWorldTarget, this._slotPx);
      const dist = Math.hypot(ptPx.x - slotPx.x, ptPx.y - slotPx.y);
      const snapR = this.profile.isMobile ? INTERACTION.snapRadiusMobile : INTERACTION.snapRadiusDesktop;

      if (dist <= snapR) this._executeDrop('drag');
      else this._springBackToRest();
    };

    h.addEventListener('pointerup', handleRelease);
    h.addEventListener('pointercancel', handleRelease);
    h.addEventListener('keydown', (e) => {
      if (!this.interactiveReady || this.dropped) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this._executeDrop('keyboard');
      }
    });
  }

  update(dt) {
    const s = this.stage.state;

    if (this.phase === 'loading') {
      s.loaderSpin += dt * 4.8;
      s.pointPulse = Math.sin(performance.now() * 0.005) * 0.5 + 0.5;
      return;
    }

    if (!s.frozen) {
      s.pointPulse = Math.sin(s.time * (this.interactiveReady ? 5.2 : 2.8)) * 0.5 + 0.5;
    }

    s.parallaxX += (this._parallaxTargetX - s.parallaxX) * Math.min(1, dt * 4.0);
    s.parallaxY += (this._parallaxTargetY - s.parallaxY) * Math.min(1, dt * 4.0);

    if (this.interactiveReady && !this.dropped) {
      let armed = false;
      if (this.isDragging) {
        const follow = 1 - Math.exp(-dt * 28);
        this.stage.pointWorld.x += (this._dragWorld.x - this.stage.pointWorld.x) * follow;
        this.stage.pointWorld.y += (this._dragWorld.y - this.stage.pointWorld.y) * follow;
        this.stage.pointWorld.z = 0.28;

        const ptPx = this.stage.worldToScreen(this.stage.pointWorld, this._pointPx);
        const slotPx = this.stage.worldToScreen(this.stage.dotWorldTarget, this._slotPx);
        const dist = Math.hypot(ptPx.x - slotPx.x, ptPx.y - slotPx.y);
        const armR = this.profile.isMobile ? INTERACTION.armRadiusMobile : INTERACTION.armRadiusDesktop;
        armed = dist <= armR;
        this.sound.updateMagneticHum(Math.max(0, 1 - dist / (armR * 1.6)));
      } else {
        this.idleTimer += dt;
        if (this.idleTimer >= TIMING.idleHintDelay && !this.ghostHintActive) {
          this._showGhostHint();
        }
      }
      this._syncInteractiveOverlay(armed);
    }

    this._syncPlanetButtons();

    if (!s.frozen) {
      const dx = this.stage.pointWorld.x - this._lastTrailPos.x;
      const dy = this.stage.pointWorld.y - this._lastTrailPos.y;
      const moved = Math.hypot(dx, dy);
      if (moved > 0.012 && (!this.dropped || (s.scrollDrift > 0.05 && s.scrollDrift < 0.85))) {
        const strength = Math.min(1.0, moved * 12 + 0.35);
        this.stage.pushTrailPoint(this.stage.pointWorld.x, this.stage.pointWorld.y, this.stage.pointWorld.z, strength);
        this._lastTrailPos.x = this.stage.pointWorld.x;
        this._lastTrailPos.y = this.stage.pointWorld.y;
      }
    }
  }
}
