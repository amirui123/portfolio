// GSAP CustomEase timelines, overlapping beats, magnetic drag interaction,
// 3s idle auto-drop, 120ms freeze-frame hitstop, shockwave, colour flood & scroll lock.

import { TIMING, INTERACTION, TEXT } from './config.js';

export class TitleExperience {
  constructor({ stage, sound, profile, dom, onPhaseChange }) {
    this.stage = stage;
    this.sound = sound;
    this.profile = profile;
    this.dom = dom;
    this.onPhaseChange = onPhaseChange || (() => {});

    this.phase = 'loading';
    this.dropped = false;
    this.scrollUnlocked = false;
    this.isDragging = false;
    this.interactiveReady = false;

    this.idleTimer = 0;
    this.autoDropping = false;
    this.autoTween = null;

    this.pointerPx = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
    this.lastTrailPos = { x: 0, y: 0 };
    this.dragTargetWorld = { x: 0, y: 0, z: 0.28 };
    this.dragVelocity = 0;

    // Debug / verification telemetry (read-only observations for automated QA)
    this.metrics = {
      sceneStartPerf: 0,
      timestamps: {},
      freezeDurationMs: 0,
      dropTrigger: null, // 'drag' | 'auto-idle' | 'keyboard' | 'skip'
    };

    this._initEases();
    this._bindEvents();
  }

  _initEases() {
    window.gsap.registerPlugin(window.ScrollTrigger, window.CustomEase);
    this.gsap = window.gsap;
    this.ScrollTrigger = window.ScrollTrigger;

    // Bespoke film-title curves (never generic fade-up defaults)
    this.easeIgnite = window.CustomEase.create('ignite', 'M0,0 C0.12,0.88 0.22,1.0 1,1');
    this.easeTitleIn = window.CustomEase.create('titleIn', 'M0,0 C0.19,1 0.28,1 1,1');
    this.easeTitleOut = window.CustomEase.create('titleOut', 'M0,0 C0.65,0 0.85,0.28 1,1');
    this.easeArc = window.CustomEase.create('pointArc', 'M0,0 C0.36,0 0.16,1 1,1');
    this.easeImpact = window.CustomEase.create('impactOut', 'M0,0 C0.08,0.92 0.2,1 1,1');
    this.easeMagnet = window.CustomEase.create('magnetPull', 'M0,0 C0.55,0 0.82,0.18 1,1');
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

    // Lock scroll strictly until drop
    this._setScrollLocked(true);

    if (this.profile.reducedMotion) {
      this._startReducedMotion();
      return;
    }

    const s = this.stage.state;
    const { lineGreeting, lineName, lineAlias } = this.dom;
    const greetText = lineGreeting.querySelector('.title-text');
    const nameText = lineName.querySelector('.title-text');
    const aliasText = lineAlias.querySelector('.title-text');

    // Prepare clean initial optical states
    this.gsap.set([lineGreeting, lineName, lineAlias], { autoAlpha: 1, visibility: 'visible' });
    this.gsap.set(greetText, {
      opacity: 0,
      clipPath: 'inset(0% 0% 0% 100%)', // unmasks RTL-aware from the point wake
      scale: 1.06,
      filter: 'blur(8px)',
    });
    this.gsap.set(nameText, {
      opacity: 0,
      clipPath: 'inset(0% 100% 0% 0%)',
      scale: 1.05,
      filter: 'blur(8px)',
    });
    this.gsap.set(aliasText, {
      opacity: 0,
      scale: 1.04,
      filter: 'blur(6px)',
    });

    // Clear loader arc smoothly & begin Scene 1 pure black ignition
    s.pointIntensity = 0.0;
    s.pointScaleCore = 0.35;
    s.loaderAmt = 0.0;
    this.stage.pointWorld.set(0, 0, 0.25);
    this.stage.clearTrail();

    const tl = this.gsap.timeline({
      defaults: { overwrite: 'auto' },
    });
    this.introTl = tl;

    // ------------------------------------------------------------------
    // SCENE 1: 0.0–0.8s black, the point ignites
    // ------------------------------------------------------------------
    tl.addLabel('ignite', TIMING.igniteStart);
    tl.call(() => {
      this.setPhase('scene1_ignite');
      this.sound.playIgnite();
    }, [], 0.02);

    tl.to(s, {
      pointIntensity: 1.0,
      pointScaleCore: 1.24,
      bloomStrength: this.profile.isLowPower ? 0.62 : 0.84,
      duration: 0.42,
      ease: this.easeIgnite,
    }, 0.06);

    tl.to(s, {
      pointScaleCore: 0.92,
      bloomStrength: this.profile.isLowPower ? 0.42 : 0.56,
      dustReveal: 0.38,
      duration: 0.36,
      ease: this.easeTitleIn,
    }, 0.46);

    // Move the point subtly up-right to cue «سلام، چطوری؟» RTL entry
    tl.to(this.stage.pointWorld, {
      x: 0.68,
      y: 0.22,
      duration: 0.5,
      ease: this.easeArc,
    }, 0.52);

    // ------------------------------------------------------------------
    // SCENE 1: 0.8–2.0s «سلام، چطوری؟»
    // ------------------------------------------------------------------
    tl.addLabel('greeting', TIMING.greetingStart);
    tl.call(() => {
      this.setPhase('scene1_greeting');
      this._mark('greeting_in');
      this.sound.playBeat(293.66);
    }, [], TIMING.greetingStart);

    // Sweep point across underneath the phrase as it unmasks from its wake
    tl.to(this.stage.pointWorld, {
      x: -0.78,
      y: -0.58,
      duration: 0.86,
      ease: this.easeArc,
    }, 0.78);

    tl.to(greetText, {
      opacity: 1,
      clipPath: 'inset(0% 0% 0% 0%)',
      scale: 1,
      filter: 'blur(0px)',
      duration: 0.58,
      ease: this.easeTitleIn,
    }, 0.80);

    // Overlapping exit: pulls gently back in Z-depth (no generic fade-up!)
    tl.to(greetText, {
      opacity: 0,
      scale: 0.92,
      filter: 'blur(10px)',
      duration: 0.34,
      ease: this.easeTitleOut,
    }, 1.72);

    // ------------------------------------------------------------------
    // SCENE 2a: 2.0–3.2s «من امیرعلی‌ام.»
    // ------------------------------------------------------------------
    tl.addLabel('nameIntro', TIMING.nameStart);
    tl.call(() => {
      this.setPhase('scene2_name');
      this._mark('name_in');
      this.sound.playBeat(349.23);
    }, [], TIMING.nameStart);

    tl.to(this.stage.pointWorld, {
      x: 0.86,
      y: -0.64,
      duration: 0.95,
      ease: this.easeArc,
    }, 1.94);

    tl.to(nameText, {
      opacity: 1,
      clipPath: 'inset(0% 0% 0% 0%)',
      scale: 1,
      filter: 'blur(0px)',
      duration: 0.56,
      ease: this.easeTitleIn,
    }, 2.00);

    tl.to(nameText, {
      opacity: 0,
      scale: 0.91,
      filter: 'blur(11px)',
      duration: 0.36,
      ease: this.easeTitleOut,
    }, 2.94);

    // ------------------------------------------------------------------
    // SCENE 2b: 3.2–4.5s «ولی صدام می‌کنن…» + particles form «طالٮ»
    // ------------------------------------------------------------------
    tl.addLabel('aliasIntro', TIMING.aliasStart);
    tl.call(() => {
      this.setPhase('scene2_particles');
      this._mark('alias_and_particles_in');
      this.sound.playParticleGather();
    }, [], TIMING.aliasStart);

    // Alias prompt glides smoothly into upper band with optical sharpen
    tl.to(aliasText, {
      opacity: 1,
      scale: 1,
      filter: 'blur(0px)',
      duration: 0.52,
      ease: this.easeTitleIn,
    }, 3.20);

    // Condense particles into razor-sharp «طالٮ» between 3.2 and 4.5s
    tl.to(s, {
      wordForm: 1.0,
      dustReveal: 0.58,
      idleBreath: 0.65,
      duration: 1.28,
      ease: this.easeTitleIn,
    }, 3.22);

    // Hero point arcs gracefully to its interactive resting offset below/away from missing dot slot
    const restPos = this.stage.getRestPointWorld();
    tl.to(this.stage.pointWorld, {
      x: restPos.x,
      y: restPos.y,
      z: restPos.z,
      duration: 1.18,
      ease: this.easeArc,
    }, 3.28);

    // Activate interactive drag at 4.5s
    tl.call(() => {
      this._enterDragReady();
    }, [], TIMING.aliasEnd);
  }

  _startReducedMotion() {
    const s = this.stage.state;
    const { lineGreeting, lineName, lineAlias } = this.dom;
    const greetText = lineGreeting.querySelector('.title-text');
    const nameText = lineName.querySelector('.title-text');
    const aliasText = lineAlias.querySelector('.title-text');

    this.gsap.set([lineGreeting, lineName, lineAlias], { autoAlpha: 1, visibility: 'visible' });
    this.gsap.set([greetText, nameText, aliasText], { opacity: 0, scale: 1, filter: 'none', clipPath: 'none' });
    s.loaderAmt = 0;
    s.pointIntensity = 1.0;
    s.dustReveal = 0.25;

    const restPos = this.stage.getRestPointWorld();
    this.stage.pointWorld.set(0, 0, 0.25);

    const tl = this.gsap.timeline();
    this.introTl = tl;
    tl.to(greetText, { opacity: 1, duration: 0.3 }, 0.4)
      .to(greetText, { opacity: 0, duration: 0.25 }, 1.75)
      .to(nameText, { opacity: 1, duration: 0.3 }, 2.0)
      .to(nameText, { opacity: 0, duration: 0.25 }, 2.95)
      .to(aliasText, { opacity: 1, duration: 0.3 }, 3.2)
      .to(s, { wordForm: 1.0, duration: 0.35 }, 3.2)
      .call(() => {
        this.stage.pointWorld.copy(restPos);
        this._enterDragReady();
      }, [], 3.7);
  }

  _enterDragReady() {
    if (this.dropped) return;
    this.setPhase('scene2_drag_ready');
    this._mark('drag_ready');
    this.interactiveReady = true;
    this.idleTimer = 0;

    // Position accessible handle & subtle cold-white target ring
    this.dom.pointHandle.disabled = false;
    this.dom.pointHandle.classList.add('is-active');
    this._updateSlotRingAndGuide(0);

    // Reveal prompt gently without cheesy slide-up bounce
    this.gsap.fromTo(
      this.dom.dragPrompt,
      { opacity: 0, filter: 'blur(4px)' },
      { opacity: 1, filter: 'blur(0px)', duration: 0.55, ease: this.easeTitleIn }
    );
    this.gsap.to(this.dom.dotSlotRing, { opacity: 0.9, duration: 0.55, ease: this.easeTitleIn });
    this.gsap.to(this.dom.dragGuide, { opacity: 0.85, duration: 0.6, ease: this.easeTitleIn });
  }

  _triggerAutoDrop() {
    if (this.dropped || this.autoDropping) return;
    this.autoDropping = true;
    this.isDragging = false;
    this.interactiveReady = false;
    this.setPhase('scene2_auto_drop');
    this._mark('auto_drop_start');
    this.dom.pointHandle.classList.remove('is-active', 'is-dragging');

    const start = this.stage.pointWorld.clone();
    const end = this.stage.dotWorldTarget.clone();
    const ctrlX = (start.x + end.x) * 0.5 + (this.profile.isMobile ? 0.35 : 0.65);
    const ctrlY = (start.y + end.y) * 0.5 - 0.18;
    const proxy = { t: 0 };

    this.autoTween = this.gsap.to(proxy, {
      t: 1,
      duration: this.profile.reducedMotion ? 0.35 : 0.66,
      ease: this.easeMagnet,
      onUpdate: () => {
        const u = 1 - proxy.t;
        const x = u * u * start.x + 2 * u * proxy.t * ctrlX + proxy.t * proxy.t * end.x;
        const y = u * u * start.y + 2 * u * proxy.t * ctrlY + proxy.t * proxy.t * end.y;
        this.stage.pointWorld.set(x, y, 0.24);
        this.stage.state.magnet = proxy.t;
        this.sound.updateMagneticHum(proxy.t);
      },
      onComplete: () => {
        this._executeDrop('auto-idle');
      },
    });
  }

  _executeDrop(trigger) {
    if (this.dropped) return;
    this.dropped = true;
    this.interactiveReady = false;
    this.isDragging = false;
    this.autoDropping = false;
    this.metrics.dropTrigger = trigger;
    this._mark('drop_impact');

    if (this.autoTween) this.autoTween.kill();

    // Seat the point with exact mathematical precision into ب
    this.stage.pointWorld.copy(this.stage.dotWorldTarget);
    this.dom.pointHandle.classList.remove('is-active', 'is-dragging');
    this.dom.pointHandle.disabled = true;
    this.dom.nameSrStatus.textContent = TEXT.fullName;

    // Hide prompt, slot ring, guide & alias whisper cleanly
    this.gsap.to([this.dom.dotSlotRing, this.dom.dragGuide], {
      opacity: 0,
      duration: 0.18,
      ease: 'power2.out',
    });
    this.gsap.to(this.dom.dragPrompt, {
      opacity: 0,
      filter: 'blur(5px)',
      duration: 0.26,
      ease: 'power2.out',
    });
    const aliasText = this.dom.lineAlias.querySelector('.title-text');
    this.gsap.to(aliasText, {
      opacity: 0,
      filter: 'blur(6px)',
      duration: 0.35,
      ease: 'power2.out',
    });

    this.sound.playDropImpact();

    if (this.profile.reducedMotion) {
      this.stage.state.flood = 0.85;
      this.stage.state.magnet = 0;
      this.stage.state.dustReveal = 0.8;
      this.stage.state.hoverBreath = 1.0;
      this._mark('drop_complete');
      this._unlockScroll();
      this.setPhase('scene2_complete');
      return;
    }

    // ------------------------------------------------------------------
    // Exact 120ms freeze-frame hitstop on drop
    // ------------------------------------------------------------------
    const s = this.stage.state;
    const freezeStart = performance.now();
    this.setPhase('scene2_freeze');
    s.frozen = true;
    s.pointScaleCore = 1.38;
    s.bloomStrength = this.profile.isLowPower ? 0.72 : 0.96;

    window.setTimeout(() => {
      s.frozen = false;
      this.metrics.freezeDurationMs = +(performance.now() - freezeStart).toFixed(1);
      this._mark('freeze_released');
      this.setPhase('scene2_shockwave');

      // Launch shockwave, camera push, colour flood (#3D5AFE + #F5F7FF ONLY)
      s.shockActive = 1.0;
      s.shockProgress = 0.0;
      s.shockParticleTime = 0.01;
      s.magnet = 0;
      s.idleBreath = 0;

      const dropTl = this.gsap.timeline({
        onComplete: () => {
          s.shockActive = 0;
          s.shockParticleTime = 0;
          s.hoverBreath = 1.0;
          this._mark('drop_complete');
          this._unlockScroll();
          this.setPhase('scene2_complete');
        },
      });

      // Shockwave expands briskly outward
      dropTl.to(s, {
        shockProgress: 1.0,
        duration: 0.92,
        ease: 'power2.out',
      }, 0);

      // Particle ripple time advances smoothly
      dropTl.to(s, {
        shockParticleTime: 1.45,
        duration: 1.15,
        ease: 'none',
      }, 0);

      // Camera punch forward then smooth damped settle (keeping «طالب» crisply framed)
      dropTl.to(s, {
        cameraZ: 5.55,
        duration: 0.24,
        ease: this.easeImpact,
      }, 0);
      dropTl.to(s, {
        cameraZ: 6.1,
        duration: 0.9,
        ease: 'power3.out',
      }, 0.24);

      // Subtle transient optical chromatic kick
      dropTl.to(s, {
        aberration: 0.0042,
        duration: 0.09,
        ease: 'power2.out',
      }, 0);
      dropTl.to(s, {
        aberration: 0,
        duration: 0.48,
        ease: 'power3.out',
      }, 0.09);

      // Colour floods in (#3D5AFE & #F5F7FF only; #FFB547 stays strictly on the point)
      dropTl.to(s, {
        flood: 1.0,
        dustReveal: 0.95,
        duration: 0.95,
        ease: this.easeTitleIn,
      }, 0.02);

      // Hero point core settles back into refined warm dot inside ب
      dropTl.to(s, {
        pointScaleCore: 0.96,
        bloomStrength: this.profile.isLowPower ? 0.44 : 0.58,
        duration: 0.72,
        ease: 'power3.out',
      }, 0.04);
    }, TIMING.freezeMs);
  }

  /**
   * Skip action (Confirmed Decision #4: final destination is Scene 5 Projects
   * with completed «طالب» and unlocked scroll. In Phase 1, completes «طالب»
   * and unlocks scroll cleanly and dispatches hook for Phase 2 Scene 5.)
   */
  skip() {
    if (this.introTl) this.introTl.kill();
    if (this.autoTween) this.autoTween.kill();

    const s = this.stage.state;
    this.dropped = true;
    this.interactiveReady = false;
    this.isDragging = false;
    this.autoDropping = false;
    s.frozen = false;
    s.loaderAmt = 0;
    s.pointIntensity = 1.0;
    s.pointScaleCore = 0.96;
    s.wordForm = 1.0;
    s.flood = 1.0;
    s.dustReveal = 0.95;
    s.shockActive = 0;
    s.shockParticleTime = 0;
    s.magnet = 0;
    s.hoverBreath = 1.0;
    s.cameraZ = 6.1;
    s.bloomStrength = this.profile.isLowPower ? 0.44 : 0.58;
    s.aberration = 0;

    this.stage.pointWorld.copy(this.stage.dotWorldTarget);
    this.metrics.dropTrigger = 'skip';
    this._mark('skipped');

    this.gsap.set(
      [
        this.dom.lineGreeting.querySelector('.title-text'),
        this.dom.lineName.querySelector('.title-text'),
        this.dom.lineAlias.querySelector('.title-text'),
      ],
      { opacity: 0 }
    );
    this.gsap.set([this.dom.dotSlotRing, this.dom.dragGuide, this.dom.dragPrompt], { opacity: 0 });
    this.dom.pointHandle.classList.remove('is-active', 'is-dragging');
    this.dom.pointHandle.disabled = true;
    this.dom.nameSrStatus.textContent = TEXT.fullName;

    this._unlockScroll();
    this.setPhase('scene2_skipped_complete');

    window.dispatchEvent(new CustomEvent('talab:skip-to-projects'));
  }

  _setScrollLocked(locked) {
    this.scrollUnlocked = !locked;
    document.documentElement.classList.toggle('is-scroll-locked', locked);
    document.body.classList.toggle('is-scroll-locked', locked);
    document.body.classList.toggle('is-scroll-unlocked', !locked);
    document.body.dataset.scrollUnlocked = locked ? 'false' : 'true';
    if (locked) {
      window.scrollTo(0, 0);
    }
  }

  _unlockScroll() {
    this._setScrollLocked(false);
    this.dom.skipBtn.classList.add('is-hidden');

    // Reveal subtle post-drop scroll cue
    this.gsap.to(this.dom.scrollCue, {
      opacity: 0.9,
      duration: 0.7,
      ease: this.easeTitleIn,
    });

    // Register GSAP ScrollTrigger camera response (ready to drive Scene 3 next phase)
    if (this.scrollTrigger) this.scrollTrigger.kill();
    this.ScrollTrigger.refresh();
    this.scrollTrigger = this.ScrollTrigger.create({
      trigger: this.dom.scrollTrack,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.8,
      onUpdate: (self) => {
        this.stage.state.scrollDrift = self.progress;
      },
    });
  }

  _updateSlotRingAndGuide(magnet) {
    const slotPx = this.stage.worldToScreen(this.stage.dotWorldTarget);
    const pointPx = this.stage.worldToScreen(this.stage.pointWorld);

    const scale = 1.0 - magnet * 0.28 + Math.sin(this.stage.state.time * 4.2) * 0.06;
    this.dom.dotSlotRing.style.transform = `translate3d(${slotPx.x.toFixed(1)}px, ${slotPx.y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    this.dom.dotSlotRing.style.borderColor = `rgba(245, 247, 255, ${(0.3 + magnet * 0.6).toFixed(2)})`;

    // Position accessible drag button directly over hero point
    this.dom.pointHandle.style.transform = `translate3d(${pointPx.x.toFixed(1)}px, ${pointPx.y.toFixed(1)}px, 0)`;

    // Delicate dashed curved guide path from point to empty slot
    const mx = (pointPx.x + slotPx.x) * 0.5 + 24;
    const my = (pointPx.y + slotPx.y) * 0.5 + 16;
    this.dom.dragGuidePath.setAttribute(
      'd',
      `M ${pointPx.x.toFixed(1)} ${pointPx.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${slotPx.x.toFixed(1)} ${slotPx.y.toFixed(1)}`
    );
  }

  _bindEvents() {
    // Hard-block scrolling while locked (mouse wheel, touch scroll, scroll keys)
    const blockWheel = (e) => {
      if (!this.scrollUnlocked) {
        e.preventDefault();
      }
    };
    const blockKeys = (e) => {
      if (this.scrollUnlocked) return;
      const scrollKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', ' ', 'Home', 'End'];
      if (scrollKeys.includes(e.key) && document.activeElement !== this.dom.pointHandle) {
        e.preventDefault();
      }
    };
    window.addEventListener('wheel', blockWheel, { passive: false });
    window.addEventListener('touchmove', (e) => {
      if (!this.scrollUnlocked && !this.isDragging) e.preventDefault();
    }, { passive: false });
    window.addEventListener('keydown', blockKeys, { passive: false });

    // Pointer tracking + drag initiation
    window.addEventListener('pointermove', (e) => {
      this.pointerPx.x = e.clientX;
      this.pointerPx.y = e.clientY;

      // Update subtle parallax target
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      this._parallaxTargetX = nx * (this.profile.isMobile ? 0.08 : 0.22);
      this._parallaxTargetY = -ny * (this.profile.isMobile ? 0.06 : 0.14);

      // Update precision cursor echo ring (visible post-drop or on UI hover)
      this._updateCursorEcho(e);

      if (this.isDragging && this.interactiveReady) {
        this.idleTimer = 0;
        const w = this.stage.screenToWorld(e.clientX, e.clientY, 0.28);
        this.dragTargetWorld.x = w.x;
        this.dragTargetWorld.y = w.y;
        this.dragTargetWorld.z = 0.34;
      }
    }, { passive: true });

    const startDrag = (e) => {
      if (!this.interactiveReady || this.dropped || this.autoDropping) return;
      // Don't hijack HUD clicks
      if (e.target.closest('.hud-btn')) return;

      const pointPx = this.stage.worldToScreen(this.stage.pointWorld);
      const grabR = this.profile.isMobile
        ? INTERACTION.grabRadiusMobile
        : INTERACTION.grabRadiusDesktop;
      const dist = Math.hypot(e.clientX - pointPx.x, e.clientY - pointPx.y);

      if (dist <= grabR || e.target === this.dom.pointHandle) {
        this.isDragging = true;
        this.idleTimer = 0;
        this.dom.pointHandle.classList.add('is-dragging');
        const w = this.stage.screenToWorld(e.clientX, e.clientY, 0.28);
        this.dragTargetWorld.x = w.x;
        this.dragTargetWorld.y = w.y;
        this.dragTargetWorld.z = 0.34;
        this.gsap.to(this.stage.state, {
          pointScaleCore: 1.18,
          duration: 0.18,
          ease: 'power2.out',
        });
      }
    };

    const endDrag = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.dom.pointHandle.classList.remove('is-dragging');
      this.sound.stopMagneticHum();

      const pointPx = this.stage.worldToScreen(this.stage.pointWorld);
      const slotPx = this.stage.worldToScreen(this.stage.dotWorldTarget);
      const distPx = Math.hypot(pointPx.x - slotPx.x, pointPx.y - slotPx.y);
      const snapR = this.profile.isMobile
        ? INTERACTION.snapRadiusMobile
        : INTERACTION.snapRadiusDesktop;

      if (distPx <= snapR) {
        this._executeDrop('drag');
      } else {
        // Gentle release — resets idle 3s timer
        this.idleTimer = 0;
        this.gsap.to(this.stage.state, {
          pointScaleCore: 0.92,
          magnet: 0,
          duration: 0.3,
          ease: 'power2.out',
        });
      }
    };

    window.addEventListener('pointerdown', startDrag, { passive: true });
    window.addEventListener('pointerup', endDrag, { passive: true });
    window.addEventListener('pointercancel', endDrag, { passive: true });

    // Keyboard drop support for accessibility
    this.dom.pointHandle.addEventListener('click', (e) => {
      // Only handle keyboard activation (detail === 0), not mouse clicks
      if (e.detail === 0 && this.interactiveReady && !this.dropped) {
        this._executeDrop('keyboard');
      }
    });
  }

  _updateCursorEcho(e) {
    if (this.profile.isMobile) return;
    const echo = this.dom.cursorEcho;
    echo.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    const hoveringUi = Boolean(e.target && e.target.closest('.hud-btn'));
    echo.classList.toggle('is-hover-ui', hoveringUi);
    // Keep focus clean: echo ring shows when hovering controls or post-drop
    echo.classList.toggle('is-visible', hoveringUi || this.dropped);
  }

  update(dt) {
    const s = this.stage.state;

    // Gentle loader rotation before start
    if (this.phase === 'loading') {
      s.loaderSpin += dt * 4.4;
      s.pointPulse = Math.sin(performance.now() * 0.005) * 0.5 + 0.5;
      return;
    }

    // Subtle organic breathing on the point
    if (!s.frozen) {
      s.pointPulse = Math.sin(s.time * 2.8) * 0.5 + 0.5;
    }

    // Smooth parallax interpolation
    const tx = this._parallaxTargetX || 0;
    const ty = this._parallaxTargetY || 0;
    s.parallaxX += (tx - s.parallaxX) * Math.min(1, dt * 3.8);
    s.parallaxY += (ty - s.parallaxY) * Math.min(1, dt * 3.8);

    // Interactive drag + magnetic pull + 3s idle auto-drop
    if (this.interactiveReady && !this.dropped && !this.autoDropping) {
      if (this.isDragging) {
        // Compute magnetic pull in screen space toward exact missing dot slot
        const targetPx = this.stage.worldToScreen(this.dragTargetWorld);
        const slotPx = this.stage.worldToScreen(this.stage.dotWorldTarget);
        const distPx = Math.hypot(targetPx.x - slotPx.x, targetPx.y - slotPx.y);
        const magR = this.profile.isMobile
          ? INTERACTION.magneticRadiusMobile
          : INTERACTION.magneticRadiusDesktop;

        const pull = Math.max(0, 1 - distPx / magR);
        const easedPull = pull * pull * (3 - 2 * pull); // smoothstep

        const desiredX = this.dragTargetWorld.x + (this.stage.dotWorldTarget.x - this.dragTargetWorld.x) * easedPull * 0.72;
        const desiredY = this.dragTargetWorld.y + (this.stage.dotWorldTarget.y - this.dragTargetWorld.y) * easedPull * 0.72;

        const follow = Math.min(1, dt * 16);
        this.stage.pointWorld.x += (desiredX - this.stage.pointWorld.x) * follow;
        this.stage.pointWorld.y += (desiredY - this.stage.pointWorld.y) * follow;
        this.stage.pointWorld.z = 0.28;

        s.magnet = easedPull;
        this.sound.updateMagneticHum(easedPull);

        // Auto-lock seamlessly when pulled right into the core of the slot
        const snapNowPx = this.stage.worldToScreen(this.stage.pointWorld);
        if (Math.hypot(snapNowPx.x - slotPx.x, snapNowPx.y - slotPx.y) < 18) {
          this._executeDrop('drag');
          return;
        }
      } else {
        // Gentle floating hover breathing inviting interaction
        const floatY = Math.sin(s.time * 2.2) * 0.0018;
        this.stage.pointWorld.y += floatY;

        this.idleTimer += dt;
        // Subtly ramp anticipation near end of 3s idle window
        const hintRatio = Math.max(0, (this.idleTimer - 1.6) / 1.4);
        s.magnet = hintRatio * 0.25;

        if (this.idleTimer >= TIMING.idleAutoDrop) {
          this._triggerAutoDrop();
          return;
        }
      }

      this._updateSlotRingAndGuide(s.magnet);
    }

    // Emit fading trail whenever the hero point is moving
    if (!s.frozen && !this.dropped) {
      const dx = this.stage.pointWorld.x - this.lastTrailPos.x;
      const dy = this.stage.pointWorld.y - this.lastTrailPos.y;
      const moved = Math.hypot(dx, dy);
      if (moved > 0.008) {
        const strength = Math.min(1.0, moved * 14 + 0.35);
        this.stage.pushTrailPoint(
          this.stage.pointWorld.x,
          this.stage.pointWorld.y,
          this.stage.pointWorld.z,
          strength
        );
        this.lastTrailPos.x = this.stage.pointWorld.x;
        this.lastTrailPos.y = this.stage.pointWorld.y;
      }
    } else if (this.dropped && this.phase !== 'scene2_freeze' && !this.profile.isMobile) {
      // Post-drop: pointer gently leaves faint cold-to-warm shimmer trail only when moving swiftly?
      // Wait: keep #FFB547 strictly on the point so never create a second bright dot.
    }
  }
}
