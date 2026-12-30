// Complete continuous choreography (Scenes 1–6) with upgraded kinetic typography opening (< 7s before drag!):
//   Shot 1 (0.00–0.85s): Point ignites -> thin blue line shoots out & slices black screen open
//   Shot 2 (0.85–2.55s): «سلام» slams from right; «چطوری؟» drops from top, bounces & knocks «سلام»; both whip left
//   Shot 3 (2.52–4.28s): «من» rises from floor mask; «امیرعلی‌ام» rushes from Z-depth w/ 3 hollow outline trails
//   Shot 4 (4.24–5.98s): Screen splits -> «ولی صدام» top + «می‌کنن…» bottom -> collide & shatter into «طالٮ»
//   Shot 5 (5.98–6.45s): Settles calm -> pointer-captured drag («نقطه رو بگیر و بذار اینجا», finger hint on touch)
//   On Drop: 120ms impact frame, giant «طالب» punches forward, opposing marquee «طالب» lines race behind it
//   Scroll (Scenes 3–6): Unchanged continuous single-take camera journey!

import { TIMING, INTERACTION, TEXT, WORLD, getSceneCoords } from './config.js';
import { QuestionMechanisms } from './questions.js';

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

    // Canonical Scene 5 discovery & scroll-safe state object (scrolling NEVER resets this!)
    this.mechanisms = new QuestionMechanisms(this.profile.reducedMotion);
    this.s5State = {
      openedIds: new Set(),
      finaleDone: false,
      finalePhase: 'idle', // 'idle' | 'connect' | 'form' | 'hold' | 'burst' | 'settle'
      activePanelId: null,
      inScene: false,
    };
    this.s5FinaleTl = null;
    this.panelTween = null;
    this.s5Trigger = null;
    this.questionButtons = [];
    this.s5LinesEl = [];
    this.s5Dragging = false;
    this.s5PointerId = null;
    this.s5HoveredQId = null;
    this.s5SwarmHoverId = null;
    this.s5PtrScreen = { x: -999, y: -999, active: false };
    this._s5SwarmWorld = stage.pointWorld.clone();
    this._s5FarbooAnchor = { x: WORLD.s5CenterX + 3.3, y: WORLD.s5CenterY + 1.7 };
    this._s5AgentAnchor = { x: WORLD.s5CenterX + 3.25, y: WORLD.s5CenterY - 1.55 };
    this._s5FourAnchors = [
      { x: WORLD.s5CenterX + 3.3, y: WORLD.s5CenterY + 1.7 },
      { x: WORLD.s5CenterX - 3.5, y: WORLD.s5CenterY + 1.15 },
      { x: WORLD.s5CenterX + 3.25, y: WORLD.s5CenterY - 1.55 },
      { x: WORLD.s5CenterX - 3.35, y: WORLD.s5CenterY - 1.9 },
    ];
    this.s5GrabOffsetPx = { x: 0, y: 0 };
    this.s5DotOverride = { active: false, x: WORLD.s5CenterX, y: WORLD.s5CenterY, z: 0.2 };
    this.s5DotTween = null;
    this.s5CamLean = { x: 0, y: 0, z: 0 };
    this.s5CamTween = null;
    this.s5ConstTween = null;
    this.s5BaseCam = { x: WORLD.s5CenterX, y: WORLD.s5CenterY, z: 11.2 };
    this._s5AnchorPx = { x: 0, y: 0 };
    this._s5DotPx = { x: 0, y: 0 };
    this._s5WorldTmp = stage.pointWorld.clone();

    this._pointPx = { x: 0, y: 0 };
    this._slotPx = { x: 0, y: 0 };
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
      hapticFired: false,
      dropTrigger: null,
      springBacks: 0,
      ghostHintsShown: 0,
      scrollStage: 's2_complete',
    };

    this._initEases();
    this._buildQuestionOverlays();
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

  _buildQuestionOverlays() {
    const container = this.dom.s5Questions;
    const svg = this.dom.s5Lines;
    if (!container || !svg) return;

    container.innerHTML = '';
    svg.innerHTML = '';
    this.questionButtons = [];
    this.s5LinesEl = [];

    // Pre-create one live SVG line per project + active dot->mechanism->bubble bridge + dashed drag tether
    const svgNS = 'http://www.w3.org/2000/svg';
    this.s5DragLine = document.createElementNS(svgNS, 'line');
    this.s5DragLine.setAttribute('stroke', 'rgba(245, 247, 255, 0.72)');
    this.s5DragLine.setAttribute('stroke-width', '1.6');
    this.s5DragLine.setAttribute('stroke-dasharray', '4 6');
    this.s5DragLine.setAttribute('opacity', '0');
    svg.appendChild(this.s5DragLine);

    this.s5PanelBridge = document.createElementNS(svgNS, 'line');
    this.s5PanelBridge.setAttribute('stroke', 'rgba(61, 90, 254, 0.72)');
    this.s5PanelBridge.setAttribute('stroke-width', '1.4');
    this.s5PanelBridge.setAttribute('stroke-dasharray', '3 5');
    this.s5PanelBridge.setAttribute('opacity', '0');
    svg.appendChild(this.s5PanelBridge);

    for (const proj of this.projects) {
      const line = document.createElementNS(svgNS, 'path');
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', '#3D5AFE');
      line.setAttribute('stroke-width', '1.6');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-linejoin', 'round');
      line.setAttribute('opacity', '0');
      line.dataset.projectId = proj.id;
      svg.appendChild(line);
      this.s5LinesEl.push({ id: proj.id, el: line });

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 's5-question is-unopened';
      btn.dataset.projectId = proj.id;
      btn.setAttribute('aria-label', `${proj.question} — ${proj.titleFa} (${proj.titleEn})`);
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'project-panel');
      const idxStr = String(this.projects.indexOf(proj) + 1).padStart(2, '0');
      btn.innerHTML = `<span class="s5-q-wrap"><span class="s5-q-meta" aria-hidden="true"><span class="s5-q-num">${idxStr}</span><span class="s5-q-proj">${proj.titleFa}</span></span><span class="s5-q-text">${proj.question}</span><span class="s5-q-mech" aria-hidden="true"></span></span>`;

      // Distinguish tap from vertical swipe so scrolling never opens a project accidentally
      let tapStart = null;
      btn.addEventListener('pointerdown', (e) => {
        tapStart = { x: e.clientX, y: e.clientY };
      }, { passive: true });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 10 && e.detail !== 0) {
          tapStart = null;
          return;
        }
        tapStart = null;
        if (!this.s5State.inScene || this.stage.state.s5Opacity < 0.32 || this.stage.state.s5Collapse > 0.25) return;
        if (this.s5State.activePanelId === proj.id) this.closeProjectPanel();
        else this.openQuestion(proj.id, 'click');
      });

      container.appendChild(btn);
      this.questionButtons.push({
        project: proj,
        el: btn,
        mechEl: btn.querySelector('.s5-q-mech'),
        screenX: 0,
        screenY: 0,
        _cachedW: 0,
        _cachedH: 0,
        _lastTransform: '',
        _lastLineD: '',
        _lastLineOp: '',
        _lastFocus: false,
        worldPos: new this.stage.pointWorld.constructor(
          WORLD.s5CenterX + proj.depth.x,
          WORLD.s5CenterY + proj.depth.y,
          proj.depth.z
        ),
      });
    }

    // Reusable Pointer Events drag on the gold dot in Scene 5 (vertical touch swipes pass through to scroll!)
    const handle = this.dom.s5DotHandle;
    if (handle) {
      let pendingTouch = null;
      handle.addEventListener('pointerdown', (e) => {
        if (!this.s5State.inScene || this.s5State.activePanelId || this.s5State.finalePhase !== 'idle') return;
        if (this.stage.state.s5Opacity < 0.35 || this.stage.state.s5Collapse > 0.25) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;

        if (e.pointerType === 'touch') {
          pendingTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
          return;
        }
        this._beginS5DotDrag(handle, e);
      });

      handle.addEventListener('pointermove', (e) => {
        if (pendingTouch && e.pointerId === pendingTouch.id && !this.s5Dragging) {
          const dx = e.clientX - pendingTouch.x;
          const dy = e.clientY - pendingTouch.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 8) return;
          if (Math.abs(dy) > Math.abs(dx) * 1.35) {
            pendingTouch = null;
            return; // Vertical swipe -> let native scrolling work!
          }
          pendingTouch = null;
          this._beginS5DotDrag(handle, e);
        }
        if (!this.s5Dragging || e.pointerId !== this.s5PointerId) return;
        this.stage.screenToWorld(
          e.clientX + this.s5GrabOffsetPx.x,
          e.clientY + this.s5GrabOffsetPx.y,
          0.25,
          this._s5WorldTmp
        );
        this.s5DotOverride.x = this._s5WorldTmp.x;
        this.s5DotOverride.y = this._s5WorldTmp.y;

        const ptPx = this.stage.worldToScreen(this._s5WorldTmp, this._s5DotPx);
        const dropHit = this._findQuestionNear(ptPx.x, ptPx.y);
        this.s5HoveredQId = dropHit ? dropHit.project.id : null;
        for (const q of this.questionButtons) {
          q.el.classList.toggle('is-drop-target', q.project.id === this.s5HoveredQId);
        }
      });

      const releaseS5Dot = (e) => {
        if (pendingTouch && e.pointerId === pendingTouch.id) pendingTouch = null;
        if (!this.s5Dragging || e.pointerId !== this.s5PointerId) return;
        this.s5Dragging = false;
        this.s5PointerId = null;
        document.body.classList.remove('is-grabbing');
        handle.classList.remove('is-dragging');
        try { if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId); } catch {}

        for (const q of this.questionButtons) q.el.classList.remove('is-drop-target');
        const targetId = this.s5HoveredQId;
        this.s5HoveredQId = null;

        if (targetId) {
          this.openQuestion(targetId, 'drag');
        } else {
          this._springS5DotHome();
        }
      };

      handle.addEventListener('pointerup', releaseS5Dot);
      handle.addEventListener('pointercancel', releaseS5Dot);
    }

    // Tap directly on target ring places the dot in Scene 2 so nobody gets stuck on mobile
    // Listen to BOTH pointerup (real finger / touch emulation) AND click (keyboard / mouse)!
    if (this.dom.dotSlotRing) {
      let ringDown = null;
      this.dom.dotSlotRing.addEventListener('pointerdown', (e) => {
        if (!this.interactiveReady || this.dropped) return;
        ringDown = { x: e.clientX, y: e.clientY };
      }, { passive: true });
      this.dom.dotSlotRing.addEventListener('pointerup', (e) => {
        if (!this.interactiveReady || this.dropped || !ringDown) return;
        const dist = Math.hypot(e.clientX - ringDown.x, e.clientY - ringDown.y);
        ringDown = null;
        if (dist <= 18) {
          e.stopPropagation();
          this._executeDrop('tap_target');
        }
      });
      this.dom.dotSlotRing.addEventListener('click', (e) => {
        if (!this.interactiveReady || this.dropped) return;
        e.stopPropagation();
        this._executeDrop('tap_target');
      });
    }

    // Replay finale button («دوباره ببین») wired once!
    if (this.dom.s5ReplayBtn) {
      this.dom.s5ReplayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.s5State.inScene || this.s5State.activePanelId || this.s5State.finalePhase !== 'idle') return;
        this.playFinale(true);
      });
    }

    // Interactive mobile Bottom Sheet expand/collapse handle — PURE GPU translate3d (ZERO layout thrash!)
    if (this.dom.panelExpand) {
      let sheetStartY = null;
      let sheetDragged = false;
      const setExpanded = (expanded) => {
        this.s5SheetExpanded = expanded;
        this.dom.projectPanel.classList.toggle('is-expanded', expanded);
        this.dom.panelExpand.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        if (this._isPortraitMobile() && this.s5State.activePanelId) {
          if (this.panelTween) this.panelTween.kill();
          this.panelTween = this.gsap.to(this.dom.projectPanel, {
            yPercent: expanded ? 0 : 42,
            y: 0,
            duration: this.profile.reducedMotion ? 0.14 : 0.34,
            ease: 'power3.out',
          });
          this._cachedPanelTop = Math.round(window.innerHeight * (expanded ? 0.16 : 0.51));
        }
      };
      this.dom.panelExpand.addEventListener('pointerdown', (e) => {
        sheetStartY = e.clientY;
        sheetDragged = false;
        try { this.dom.panelExpand.setPointerCapture(e.pointerId); } catch {}
      });
      this.dom.panelExpand.addEventListener('pointerup', (e) => {
        if (sheetStartY === null) return;
        const dy = e.clientY - sheetStartY;
        sheetStartY = null;
        try { if (this.dom.panelExpand.hasPointerCapture(e.pointerId)) this.dom.panelExpand.releasePointerCapture(e.pointerId); } catch {}
        if (Math.abs(dy) > 28) {
          sheetDragged = true;
          if (dy < -28) setExpanded(true);
          else if (this.s5SheetExpanded) setExpanded(false);
          else if (dy > 76) this.closeProjectPanel();
        }
      });
      this.dom.panelExpand.addEventListener('click', (e) => {
        e.stopPropagation();
        if (sheetDragged) { sheetDragged = false; return; }
        setExpanded(!this.s5SheetExpanded);
      });
    }

    this.dom.panelClose.addEventListener('click', (e) => {
      const prevId = this.s5State.activePanelId;
      this.closeProjectPanel();
      // Return focus strictly on keyboard activation (e.detail === 0) so touch taps never leave a stray focus box!
      if (e.detail === 0) {
        const hit = this.questionButtons.find((b) => b.project.id === prevId);
        if (hit) hit.el.focus();
      }
    });

    window.addEventListener('pointerdown', (e) => {
      if (!this.s5State.activePanelId) return;
      if (e.target.closest('.project-panel') || e.target.closest('.s5-question') || e.target.closest('#s5-replay-btn')) return;
      this.closeProjectPanel();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.s5State.activePanelId) {
        const prevId = this.s5State.activePanelId;
        this.closeProjectPanel();
        const hit = this.questionButtons.find((b) => b.project.id === prevId);
        if (hit) hit.el.focus();
      }
    });
  }

  _findQuestionNear(px, py) {
    const pad = this.profile.isMobile ? 36 : 44;
    let best = null;
    let bestDist = Infinity;
    for (const q of this.questionButtons) {
      const rect = q.el.getBoundingClientRect();
      if (rect.width === 0) continue;
      const inBox =
        px >= rect.left - pad &&
        px <= rect.right + pad &&
        py >= rect.top - pad &&
        py <= rect.bottom + pad;
      if (!inBox) continue;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const d = Math.hypot(px - cx, py - cy);
      if (d < bestDist) {
        bestDist = d;
        best = q;
      }
    }
    return best;
  }

  _beginS5DotDrag(handle, e) {
    if (this.s5DotTween) this.s5DotTween.kill();
    this.s5Dragging = true;
    this.s5PointerId = e.pointerId;
    this.s5DotOverride.active = true;
    this.s5DotOverride.x = this.stage.pointWorld.x;
    this.s5DotOverride.y = this.stage.pointWorld.y;
    this.s5DotOverride.z = 0.25;

    document.body.classList.add('is-grabbing');
    handle.classList.add('is-dragging');
    try { handle.setPointerCapture(e.pointerId); } catch {}

    const dotPx = this.stage.worldToScreen(this.stage.pointWorld, this._s5DotPx);
    this.s5GrabOffsetPx.x = dotPx.x - e.clientX;
    this.s5GrabOffsetPx.y = dotPx.y - e.clientY;
    this.gsap.to(this.stage.state, { pointScaleCore: 1.24, pointStreak: 0.48, duration: 0.14, ease: 'power2.out' });
  }

  _isCompactSheet() {
    return this.profile.isMobile || (window.innerWidth <= 960 && window.innerHeight <= 490);
  }

  _isPortraitMobile() {
    return this.profile.isMobile && !(window.innerWidth > window.innerHeight && window.innerHeight <= 490);
  }

  // Pure-math cubic Bezier evaluator for the mobile vertical constellation spine (0 DOM/SVG reads!)
  _sampleSpineCurve(t, out) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const spineX = W - 34;
    const ys = this._spineYs || (this._spineYs = this.projects.map((pr) => H * pr.mobilePos.y));
    const xs = this._spineXs || (this._spineXs = [spineX - 3, spineX + 3, spineX - 3, spineX + 3]);
    const scaled = Math.max(0, Math.min(2.9999, t * 3));
    const seg = Math.floor(scaled);
    const u = scaled - seg;
    const inv = 1 - u;
    const x0 = xs[seg], y0 = ys[seg];
    const x3 = xs[seg + 1], y3 = ys[seg + 1];
    const midY = (y0 + y3) * 0.5;
    // Cubic Bezier with vertical tangents matching #s5-spine-bg path verbatim
    out.x = inv * inv * inv * x0 + 3 * inv * inv * u * x0 + 3 * inv * u * u * x3 + u * u * u * x3;
    out.y = inv * inv * inv * y0 + 3 * inv * inv * u * midY + 3 * inv * u * u * midY + u * u * u * y3;
    return out;
  }

  _getS5RestPos(out) {
    const c = getSceneCoords(this.profile.isMobile);
    if ((this.s5State.finalePhase === 'connect' || this.s5State.finalePhase === 'form' || this.s5State.finalePhase === 'hold') && !this.s5State.activePanelId) {
      return this.stage.getS5ConstellationDotPos(out);
    }
    if (this._isPortraitMobile()) {
      const s5ScrollT = Math.max(0, Math.min(1, (this.stage.state.scrollDrift - 0.63) / 0.20));
      const pt = this._sampleSpineCurve(s5ScrollT, this._spinePtTmp || (this._spinePtTmp = { x: 0, y: 0 }));
      return this.stage.screenToWorld(pt.x, pt.y, 0.25, out);
    }
    out.x = c.s5x;
    out.y = c.s5y;
    out.z = 0.25;
    return out;
  }

  _springS5DotHome() {
    if (this.s5DotTween) this.s5DotTween.kill();
    const rest = this._getS5RestPos(this._s5WorldTmp);
    this.s5DotTween = this.gsap.to(this.s5DotOverride, {
      x: rest.x,
      y: rest.y,
      z: rest.z,
      duration: this.profile.reducedMotion ? 0.16 : 0.65,
      ease: this.profile.reducedMotion ? 'power2.out' : 'elastic.out(1, 0.56)',
      onComplete: () => {
        if (!this.s5State.activePanelId && !this.s5Dragging && this.s5State.finalePhase === 'idle') {
          this.s5DotOverride.active = false;
        }
      },
    });
    this.gsap.to(this.stage.state, { pointScaleCore: 1.05, pointStreak: 0.22, duration: 0.3, ease: 'power2.out' });
  }

  _killS5Tweens() {
    if (this.s5FinaleTl) { this.s5FinaleTl.kill(); this.s5FinaleTl = null; }
    if (this.panelTween) { this.panelTween.kill(); this.panelTween = null; }
    if (this.s5DotTween) { this.s5DotTween.kill(); this.s5DotTween = null; }
    if (this.s5CamTween) { this.s5CamTween.kill(); this.s5CamTween = null; }
    if (this.s5ConstTween) { this.s5ConstTween.kill(); this.s5ConstTween = null; }
    this.gsap.killTweensOf([this.s5DotOverride, this.s5CamLean, this.dom.projectPanel, this.dom.s5Layer]);
  }

  _computeFourAnchors() {
    const isMob = this.profile.isMobile;
    const isLand = window.innerWidth > window.innerHeight && window.innerHeight <= 490;
    const c = getSceneCoords(isMob);
    for (let i = 0; i < this.questionButtons.length; i++) {
      const q = this.questionButtons[i];
      if (isLand) {
        const lx = (i % 2 === 0 ? 0.72 : 0.28);
        const ly = (i < 2 ? 0.28 : 0.68);
        this.stage.screenToWorld(window.innerWidth * lx, window.innerHeight * ly, 0.2, this._s5WorldTmp);
        this._s5FourAnchors[i].x = this._s5WorldTmp.x;
        this._s5FourAnchors[i].y = this._s5WorldTmp.y;
      } else if (isMob) {
        this.stage.screenToWorld(
          window.innerWidth * (0.5 + q.project.mobilePos.x),
          window.innerHeight * q.project.mobilePos.y,
          0.2,
          this._s5WorldTmp
        );
        this._s5FourAnchors[i].x = this._s5WorldTmp.x;
        this._s5FourAnchors[i].y = this._s5WorldTmp.y;
      } else {
        this._s5FourAnchors[i].x = c.s5x + q.project.depth.x;
        this._s5FourAnchors[i].y = c.s5y + q.project.depth.y;
      }
    }
    return this._s5FourAnchors;
  }

  _syncS5DiscoveryUI() {
    const opened = this.s5State.openedIds;
    const fp = this.s5State.finalePhase;
    const isFinaleSpread = fp === 'connect' || fp === 'form' || fp === 'hold';
    this.dom.s5Layer.classList.toggle('is-finale-mode', isFinaleSpread);
    for (const item of this.questionButtons) {
      const isOpened = opened.has(item.project.id);
      const isMe = item.project.id === this.s5State.activePanelId;
      item.el.setAttribute('aria-expanded', isMe ? 'true' : 'false');
      item.el.classList.toggle('is-explored', isOpened);
      item.el.classList.toggle('is-unopened', !isOpened);
      item.el.classList.toggle('is-active-q', isMe);
      item.el.classList.toggle('is-receded', Boolean(this.s5State.activePanelId) && !isMe);
      item.el.classList.toggle('is-constellation-mode', isFinaleSpread);
      item.el.classList.remove('is-drop-target');
    }
    this._updateS5ProgressPips();
    if (this.dom.s5ReplayBtn) {
      this.dom.s5ReplayBtn.hidden = !(this.s5State.finaleDone && this.s5State.finalePhase === 'idle' && !this.s5State.activePanelId);
    }
    if (this.dom.s5Hint) {
      const span = this.dom.s5Hint.querySelector('span');
      if (span) {
        if (this.s5State.finalePhase === 'connect' || this.s5State.finalePhase === 'form' || this.s5State.finalePhase === 'hold') {
          span.textContent = 'هر چهار سوال به نام «طالب» رسید.';
        } else if (this.s5State.finaleDone) {
          span.textContent = this.profile.isMobile ? 'همه دیده شد — دوباره بزن' : 'هر چهار سوال دیده شد — هرکدوم رو می‌تونی دوباره باز کنی';
        } else {
          span.textContent = this.profile.isMobile ? 'روی هر پروژه بزن یا نقطه رو بکش' : 'نقطه طلایی رو روی یکی از سوال‌ها بکش — یا کلیک و Enter بزن';
        }
      }
    }
  }

  _enterScene5() {
    if (this.s5State.inScene) return;
    this.s5State.inScene = true;
    this._killS5Tweens();
    this.s5State.activePanelId = null;
    this.s5State.finalePhase = 'idle';
    this.s5Dragging = false;
    this.s5PointerId = null;
    this.s5HoveredQId = null;
    this.s5CamLean.x = 0;
    this.s5CamLean.y = 0;
    this.s5CamLean.z = 0;
    this.s5DotOverride.active = false;
    this.stage.state.s5Constellation = 0;

    // Reset panel inline GSAP props cleanly
    this.dom.s5Layer.classList.remove('has-panel-open', 'is-finale-mode');
    document.body.classList.remove('has-sheet-open');
    this.dom.projectPanel.classList.remove('is-open', 'is-expanded', 'is-side-left', 'is-side-right');
    if (this.dom.panelExpand) this.dom.panelExpand.setAttribute('aria-expanded', 'false');
    this.dom.projectPanel.setAttribute('aria-hidden', 'true');
    this.gsap.set(this.dom.projectPanel, { clearProps: 'transform,borderRadius,opacity,visibility' });
    if (this.dom.s5Constellation) this.dom.s5Constellation.classList.remove('is-revealed');

    // Reset stale intro/S2 touch pointer so Scene 5 swarm starts serene & centered until touched inside S5!
    this.s5PtrScreen.active = false;
    this.s5SwarmHoverId = null;

    // Resume Scene 5 swarm & deterministically rebuild from canonical s5State!
    this.stage.setScene5Paused(false);
    const anchors = this._computeFourAnchors();
    if (this.stage.swarm) {
      this.stage.swarm.rebuildFromState({ finaleDone: this.s5State.finaleDone, anchors });
    }
    const c = getSceneCoords(this.profile.isMobile);
    this.stage.pointWorld.set(c.s5x, c.s5y, 0.25);

    this._syncS5DiscoveryUI();
    this._syncQuestionOverlays();

    // If all 4 were opened before leaving (while panel was open), run the pending finale cleanly now!
    if (this.s5State.openedIds.size >= this.projects.length && !this.s5State.finaleDone) {
      this.playFinale(false);
    }
  }

  _leaveScene5() {
    if (!this.s5State.inScene && !this.s5State.activePanelId && this.s5State.finalePhase === 'idle' && this.stage.scene5Paused) return;
    const wasInFinale = this.s5State.finalePhase !== 'idle';
    this.s5State.inScene = false;

    // If visitor scrolled away mid-finale, mark finale done so it won't re-trap on return;
    // «دوباره ببین» stays ready so they can replay it anytime!
    if (wasInFinale) {
      this.s5State.finaleDone = true;
      this.s5State.finalePhase = 'idle';
    }

    // Close open panel synchronously with ZERO exit tweens & NO off-screen finale trigger!
    this.closeProjectPanel({ immediate: true, allowFinale: false });
    this._killS5Tweens();
    this.mechanisms.stop();

    if (this.s5Dragging) {
      this.s5Dragging = false;
      this.s5PointerId = null;
      document.body.classList.remove('is-grabbing');
      if (this.dom.s5DotHandle) this.dom.s5DotHandle.classList.remove('is-dragging');
    }

    this.s5HoveredQId = null;
    this.s5CamLean.x = 0;
    this.s5CamLean.y = 0;
    this.s5CamLean.z = 0;
    this.s5DotOverride.active = false;
    this.stage.state.s5Constellation = 0;
    if (this.dom.s5Constellation) this.dom.s5Constellation.classList.remove('is-revealed');

    // Clear connector lines & pause Scene 5 swarm/render work completely!
    for (const l of this.s5LinesEl) l.el.setAttribute('opacity', '0');
    if (this.s5PanelBridge) this.s5PanelBridge.setAttribute('opacity', '0');
    if (this.s5DragLine) this.s5DragLine.setAttribute('opacity', '0');
    this.stage.setScene5Paused(true);
    if (this.stage.swarm) this.stage.swarm.setFinaleState('idle', null, this.s5State.finaleDone);
  }

  /**
   * One-shot finale sequence using the SAME swarm particles (zero respawn!):
   *   connect -> particles flow into «طالب» -> hold 1.5s -> powerful outward burst -> settle into 4 projects!
   */
  playFinale(isReplay = false) {
    if (!this.s5State.inScene) return;
    if (!isReplay && this.s5State.finaleDone) return;
    if (this.s5FinaleTl) this.s5FinaleTl.kill();

    const reduced = this.profile.reducedMotion;
    const anchors = this._computeFourAnchors();
    const dotGoal = this.stage.getS5ConstellationDotPos(this._s5WorldTmp);
    const tl = this.gsap.timeline({
      onComplete: () => {
        this.s5State.finalePhase = 'idle';
        this.s5State.finaleDone = true;
        this.s5FinaleTl = null;
        if (this.stage.swarm) this.stage.swarm.setFinaleState('idle', this._computeFourAnchors(), true);
        this._syncS5DiscoveryUI();
      },
    });
    this.s5FinaleTl = tl;

    // 1. CONNECT: lines draw from all 4 questions; gold dot glides under «ٮ»; particles stream inward
    tl.call(() => {
      this.s5State.finalePhase = 'connect';
      if (this.stage.swarm) this.stage.swarm.setFinaleState('connect', anchors, this.s5State.finaleDone);
      if (this.dom.s5Constellation) this.dom.s5Constellation.classList.add('is-revealed');
      this.s5DotOverride.active = true;
      this._syncS5DiscoveryUI();
      this.sound.playParticleGather();
    }, [], 0);

    if (this.s5DotTween) this.s5DotTween.kill();
    this.s5DotTween = this.gsap.to(this.s5DotOverride, {
      x: dotGoal.x, y: dotGoal.y, z: dotGoal.z,
      duration: reduced ? 0.25 : 0.72,
      ease: this.easeArc,
    });

    // 2. FORM «طالب»: SAME swarm particles crystallize into canvas-sampled «طالٮ» + #FFB547 dot!
    tl.call(() => {
      this.s5State.finalePhase = 'form';
      if (this.stage.swarm) this.stage.swarm.setFinaleState('form', anchors, this.s5State.finaleDone);
    }, [], reduced ? 0.25 : 0.52);

    // 3. HOLD exact 1.5s!
    tl.call(() => {
      this.s5State.finalePhase = 'hold';
      if (this.stage.swarm) this.stage.swarm.setFinaleState('hold', anchors, this.s5State.finaleDone);
    }, [], reduced ? 0.65 : 1.35);

    // 4. BURST outward in ONE powerful wave!
    tl.call(() => {
      this.s5State.finalePhase = 'burst';
      if (this.dom.s5Constellation) this.dom.s5Constellation.classList.remove('is-revealed');
      if (this.stage.swarm) {
        this.stage.swarm.setFinaleState('burst', anchors, true);
        this.stage.swarm.triggerBurst();
      }
      this._syncS5DiscoveryUI();
      this.sound.playDropImpact();
    if (this.profile.isMobile && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(20); this.metrics.hapticFired = true; } catch {}
    }
    }, [], (reduced ? 0.65 : 1.35) + 1.50);

    // 5. SETTLE smoothly back into the four projects + dot returns home!
    tl.call(() => {
      this.s5State.finalePhase = 'settle';
      if (this.stage.swarm) this.stage.swarm.setFinaleState('settle', this._computeFourAnchors(), true);
      this._springS5DotHome();
    }, [], (reduced ? 0.65 : 1.35) + 1.50 + 0.85);

    tl.to({}, { duration: 0.9 }, (reduced ? 0.65 : 1.35) + 1.50 + 0.85);
  }

  openQuestion(projectId, trigger = 'click') {
    const q = this.questionButtons.find((item) => item.project.id === projectId);
    if (!q || !this.s5State.inScene) return;
    const proj = q.project;

    // Abort any running finale cleanly if visitor picks a project mid-finale
    if (this.s5FinaleTl) {
      this.s5FinaleTl.kill();
      this.s5FinaleTl = null;
      this.s5State.finaleDone = true;
      this.s5State.finalePhase = 'idle';
      if (this.stage.swarm) this.stage.swarm.setFinaleState('idle', this._computeFourAnchors(), true);
    }

    this.s5State.activePanelId = projectId;
    this.s5State.openedIds.add(projectId);
    this.sound.playSphereMorph(true);

    // Keep constellation glow off while focused on a single living mechanism
    this.stage.state.s5Constellation = 0;
    if (this.dom.s5Constellation) this.dom.s5Constellation.classList.remove('is-revealed');

    // Fill confirmed project facts ONLY (zero invented fields)
    this.dom.panelTitleFa.textContent = proj.titleFa;
    this.dom.panelTitleEn.textContent = proj.titleEn;
    if (this.dom.panelQuestion) this.dom.panelQuestion.textContent = proj.question;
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

    // Activate strictly ONE living mechanism at a time (stops any previous mechanism inside activate())
    this.mechanisms.activate(projectId, q.mechEl);

    this.dom.s5Layer.classList.add('has-panel-open');
    this._syncS5DiscoveryUI();

    // Smoothly animate the gold dot right onto the active question's side shoulder
    if (this.s5DotTween) this.s5DotTween.kill();
    this.s5DotOverride.active = true;
    const isLeftBubbleNow = !this.profile.isMobile && proj.depth.bubbleSide === 'left';
    const targetCamX = (!this.profile.reducedMotion && !this.profile.isMobile) ? proj.depth.x * 0.28 : 0;
    const targetCamY = (!this.profile.reducedMotion && !this.profile.isMobile) ? proj.depth.y * 0.24 : 0;
    if (!this.profile.isMobile) {
      const prevCx = this.stage.camera.position.x, prevCy = this.stage.camera.position.y, prevCz = this.stage.camera.position.z;
      this.stage.camera.position.set(this.s5BaseCam.x + targetCamX, this.s5BaseCam.y + targetCamY, this.s5BaseCam.z + (this.profile.reducedMotion ? 0 : -1.8));
      this.stage.camera.lookAt(this.s5BaseCam.x + targetCamX * 0.55, this.s5BaseCam.y + targetCamY * 0.55, 0);
      this.stage.camera.updateMatrixWorld();
      const shoulderScreenX = isLeftBubbleNow ? window.innerWidth * 0.87 : window.innerWidth * 0.13;
      this.stage.screenToWorld(shoulderScreenX, window.innerHeight * 0.50, 0.25, this._s5WorldTmp);
      this.stage.camera.position.set(prevCx, prevCy, prevCz);
      this.stage.camera.updateMatrixWorld();
      this.s5DotTween = this.gsap.to(this.s5DotOverride, {
        x: this._s5WorldTmp.x, y: this._s5WorldTmp.y, z: 0.25,
        duration: this.profile.reducedMotion ? 0.16 : (trigger === 'drag' ? 0.32 : 0.48),
        ease: this.easeArc,
      });
    } else {
      this.stage.screenToWorld(window.innerWidth * 0.5, window.innerHeight * 0.115, 0.25, this._s5WorldTmp);
      this.s5DotTween = this.gsap.to(this.s5DotOverride, {
        x: this._s5WorldTmp.x, y: this._s5WorldTmp.y, z: 0.25,
        duration: this.profile.reducedMotion ? 0.16 : 0.36,
        ease: this.easeArc,
      });
    }

    // Camera leans smoothly into the active question (gentle vertical lean on mobile portrait)
    if (this.s5CamTween) this.s5CamTween.kill();
    if (!this.profile.reducedMotion && !this.profile.isMobile) {
      this.s5CamTween = this.gsap.to(this.s5CamLean, {
        x: targetCamX,
        y: targetCamY,
        z: -1.8,
        duration: 0.62,
        ease: 'power3.out',
        onUpdate: () => this._applyS5CameraLean(),
      });
    } else if (!this.profile.reducedMotion && this.profile.isMobile) {
      this.s5CamTween = this.gsap.to(this.s5CamLean, {
        x: 0,
        y: 0.45,
        z: -0.9,
        duration: 0.52,
        ease: 'power3.out',
        onUpdate: () => this._applyS5CameraLean(),
      });
    }

    // Grow liquid bubble (desktop side bubble) OR Bottom Sheet (GPU-only translate3d on mobile portrait!)
    const useSheet = this._isCompactSheet();
    const usePortSheet = this._isPortraitMobile();
    const panel = this.dom.projectPanel;
    const isLeftBubble = !useSheet && proj.depth.bubbleSide === 'left';
    const isRightBubble = !useSheet && proj.depth.bubbleSide === 'right';
    panel.classList.toggle('is-side-left', isLeftBubble);
    panel.classList.toggle('is-side-right', isRightBubble);
    this.s5SheetExpanded = false;
    panel.classList.remove('is-expanded');
    if (this.dom.panelExpand) this.dom.panelExpand.setAttribute('aria-expanded', 'false');
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    if (useSheet) {
      document.body.classList.add('has-sheet-open');
      this._cachedPanelTop = Math.round(window.innerHeight * (usePortSheet ? 0.51 : 0.45));
    }

    if (this.panelTween) this.panelTween.kill();
    if (usePortSheet) {
      // Fixed 84dvh sheet slid strictly with compositor yPercent (102 -> 42 half peek, 0 full!)
      if (this.profile.reducedMotion) {
        this.panelTween = this.gsap.fromTo(
          panel,
          { xPercent: 0, yPercent: 46, x: 0, y: 0, scale: 1, opacity: 0, borderRadius: '26px 26px 0 0' },
          { xPercent: 0, yPercent: 42, x: 0, y: 0, scale: 1, opacity: 1, borderRadius: '26px 26px 0 0', duration: 0.16, ease: 'power2.out' }
        );
      } else {
        this.panelTween = this.gsap.fromTo(
          panel,
          { xPercent: 0, yPercent: 102, x: 0, y: 0, scale: 1, opacity: 0.94, borderRadius: '26px 26px 0 0' },
          { xPercent: 0, yPercent: 42, x: 0, y: 0, scale: 1, opacity: 1, borderRadius: '26px 26px 0 0', duration: 0.34, ease: 'power3.out' }
        );
      }
    } else if (useSheet) {
      if (this.profile.reducedMotion) {
        this.panelTween = this.gsap.fromTo(
          panel,
          { xPercent: 0, yPercent: 0, x: 0, y: 18, scale: 1, opacity: 0, borderRadius: '26px 26px 0 0' },
          { xPercent: 0, yPercent: 0, x: 0, y: 0, scale: 1, opacity: 1, borderRadius: '26px 26px 0 0', duration: 0.16, ease: 'power2.out' }
        );
      } else {
        this.panelTween = this.gsap.fromTo(
          panel,
          { xPercent: 0, yPercent: 0, x: 0, y: '100%', scale: 1, opacity: 0.92, borderRadius: '26px 26px 0 0' },
          { xPercent: 0, yPercent: 0, x: 0, y: 0, scale: 1, opacity: 1, borderRadius: '26px 26px 0 0', duration: 0.34, ease: 'power3.out' }
        );
      }
    } else {
      const startX = isLeftBubble ? 190 : (isRightBubble ? -190 : 0);
      const endXPercent = isRightBubble ? 50 : -50;
      if (this.profile.reducedMotion) {
        this.panelTween = this.gsap.fromTo(
          panel,
          { xPercent: endXPercent, yPercent: -50, x: 0, y: 0, scale: 0.96, opacity: 0, borderRadius: '22px' },
          { xPercent: endXPercent, yPercent: -50, x: 0, y: 0, scale: 1, opacity: 1, borderRadius: '22px', duration: 0.18, ease: 'power2.out' }
        );
      } else {
        this.panelTween = this.gsap.timeline()
          .fromTo(
            panel,
            { xPercent: endXPercent, yPercent: -50, x: startX, y: 0, scale: 0.16, opacity: 0.25, borderRadius: '50%' },
            { xPercent: endXPercent, yPercent: -50, x: startX * 0.22, y: 0, scale: 0.78, opacity: 0.92, borderRadius: '38% 62% 54% 46% / 44% 52% 48% 56%', duration: 0.22, ease: 'power2.out' }
          )
          .to(panel, { xPercent: endXPercent, yPercent: -50, x: 0, y: 0, scale: 1, opacity: 1, borderRadius: '22px', duration: 0.34, ease: this.easeLiquid });
      }
    }
  }

  closeProjectPanel({ immediate = false, allowFinale = true } = {}) {
    if (!this.s5State.activePanelId) return;
    const prevId = this.s5State.activePanelId;
    this.s5State.activePanelId = null;
    this.mechanisms.stop();
    const prevBtn = this.questionButtons.find((item) => item.project.id === prevId);
    if (prevBtn && prevBtn.mechEl) prevBtn.mechEl.innerHTML = '';

    const panel = this.dom.projectPanel;
    const isLeftBubble = panel.classList.contains('is-side-left');
    const isRightBubble = panel.classList.contains('is-side-right');
    const endX = isLeftBubble ? 170 : (isRightBubble ? -170 : 0);
    const endY = this.profile.isMobile ? -110 : 0;
    const endXPercent = isRightBubble ? 50 : -50;

    this.dom.s5Layer.classList.remove('has-panel-open');
    document.body.classList.remove('has-sheet-open');
    panel.classList.remove('is-expanded');
    if (this.dom.panelExpand) this.dom.panelExpand.setAttribute('aria-expanded', 'false');
    this._syncS5DiscoveryUI();

    if (this.panelTween) { this.panelTween.kill(); this.panelTween = null; }
    if (this.s5CamTween) { this.s5CamTween.kill(); this.s5CamTween = null; }
    panel.setAttribute('aria-hidden', 'true');

    if (immediate) {
      this.s5CamLean.x = 0;
      this.s5CamLean.y = 0;
      this.s5CamLean.z = 0;
      panel.classList.remove('is-open', 'is-side-left', 'is-side-right');
      this.gsap.set(panel, { clearProps: 'transform,borderRadius,opacity,visibility' });
      return;
    }

    this.sound.playSphereMorph(false);

    // Reverse camera lean back to neutral Scene 5 view
    this.s5CamTween = this.gsap.to(this.s5CamLean, {
      x: 0, y: 0, z: 0,
      duration: this.profile.reducedMotion ? 0.16 : 0.48,
      ease: 'power2.out',
      onUpdate: () => this._applyS5CameraLean(),
    });

    // Reverse liquid bubble collapse (or slide Bottom Sheet down with pure GPU yPercent on portrait mobile)
    const useSheet = this._isCompactSheet();
    const usePortSheet = this._isPortraitMobile();
    this.s5SheetExpanded = false;
    if (usePortSheet) {
      this.panelTween = this.gsap.to(panel, {
        yPercent: 102, y: 0, opacity: 0,
        duration: this.profile.reducedMotion ? 0.14 : 0.24, ease: 'power3.in',
        onComplete: () => panel.classList.remove('is-open', 'is-expanded', 'is-side-left', 'is-side-right'),
      });
    } else if (useSheet) {
      this.panelTween = this.gsap.to(panel, {
        y: '100%', opacity: 0,
        duration: this.profile.reducedMotion ? 0.14 : 0.26, ease: 'power3.in',
        onComplete: () => panel.classList.remove('is-open', 'is-expanded', 'is-side-left', 'is-side-right'),
      });
    } else if (this.profile.reducedMotion) {
      this.panelTween = this.gsap.to(panel, {
        opacity: 0, duration: 0.14,
        onComplete: () => panel.classList.remove('is-open', 'is-side-left', 'is-side-right'),
      });
    } else {
      this.panelTween = this.gsap.to(panel, {
        xPercent: endXPercent, yPercent: -50, x: endX, y: endY, scale: 0.14, opacity: 0, borderRadius: '50%',
        duration: 0.28, ease: 'power3.in',
        onComplete: () => panel.classList.remove('is-open', 'is-side-left', 'is-side-right'),
      });
    }

    // Play the one-shot «طالب» finale ONLY when the 4th panel is closed while inside Scene 5!
    if (allowFinale && this.s5State.inScene && this.s5State.openedIds.size >= this.projects.length && !this.s5State.finaleDone && prevId) {
      this.playFinale(false);
    } else {
      this._springS5DotHome();
    }
  }

  _updateS5ProgressPips() {
    if (!this.dom.s5ProgressDots) return;
    const count = this.s5State.openedIds.size;
    this.dom.s5ProgressDots.forEach((pip, idx) => {
      pip.classList.toggle('is-done', idx < count);
    });
  }

  _applyS5CameraLean() {
    if (!this.s5State.inScene || this.stage.state.scrollDrift < 0.60 || this.stage.state.scrollDrift > 0.85) return;
    const s = this.stage.state;
    s.cameraX = this.s5BaseCam.x + this.s5CamLean.x;
    s.cameraY = this.s5BaseCam.y + this.s5CamLean.y;
    s.cameraZ = this.s5BaseCam.z + this.s5CamLean.z;
    s.lookX = this.s5BaseCam.x + this.s5CamLean.x * 0.55;
    s.lookY = this.s5BaseCam.y + this.s5CamLean.y * 0.55;
    s.lookZ = 0;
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

    const vHalfW = Math.tan((44 * Math.PI) / 360) * 6.4 * (window.innerWidth / window.innerHeight);
    const isMobIntro = this.profile.isMobile;

    // Slices black curtains apart vertically revealing a bright slit for Shot 2
    tl.to(d.sliceTop, { yPercent: -102, duration: 0.38, ease: 'power3.inOut' }, 0.56);
    tl.to(d.sliceBottom, { yPercent: 102, duration: 0.38, ease: 'power3.inOut' }, 0.56);
    tl.to(d.blueSlice, { opacity: 0, scaleY: 3.5, duration: 0.26, ease: 'power2.out' }, 0.72);
    tl.to(this.stage.pointWorld, {
      x: isMobIntro ? Math.min(0.62, vHalfW * 0.55) : 1.6,
      y: isMobIntro ? -0.56 : -0.78,
      duration: 0.42,
      ease: this.easeArc,
    }, 0.56);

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
    tl.to(this.stage.pointWorld, {
      x: isMobIntro ? 0 : -1.35,
      y: isMobIntro ? -0.82 : -0.78,
      duration: 0.48,
      ease: this.easeArc,
    }, 0.85);

    // «چطوری؟» drops steeply from above with elastic bounce
    tl.to(d.wordChetori, { y: 0, duration: 0.46, ease: 'bounce.out' }, 1.20);
    // Physical knock on «سلام» right as «چطوری؟» hits baseline (~1.37s!)
    tl.to(d.wordSalam, { x: isMobIntro ? 16 : 30, rotate: -3.2, duration: 0.08, ease: 'power2.out' }, 1.36);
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
    tl.to(this.stage.pointWorld, {
      x: isMobIntro ? -Math.min(0.54, vHalfW * 0.45) : 1.55,
      y: isMobIntro ? -0.35 : 0.15,
      duration: 0.34,
      ease: this.easeWhipOut,
    }, 2.22);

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
      const outStep = isMobIntro ? 0.10 : 0.22;
      tl.set(el, { opacity: 0.88 - idx * 0.18 }, 2.74 + lag);
      tl.to(el, { scale: 1.0 + (idx + 1) * outStep, duration: 0.32, ease: 'power3.out' }, 2.74 + lag);
      tl.to(el, { scale: 1.0, opacity: 0, duration: 0.22, ease: 'power3.in' }, 3.16 + idx * 0.02);
    });

    tl.to(this.stage.pointWorld, {
      x: isMobIntro ? 0 : -0.95,
      y: isMobIntro ? -0.86 : -0.82,
      duration: 0.56,
      ease: this.easeArc,
    }, 2.74);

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
    this.dom.dotSlotRing.classList.add('is-tappable');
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
    this.dom.dotSlotRing.classList.remove('is-armed', 'is-tappable');

    this.stage.pointWorld.copy(this.stage.dotWorldTarget);

    this.gsap.killTweensOf([this.dom.dotSlotRing, this.dom.dragGuide, this.dom.dragPrompt, this.dom.scrollCue]);
    this.gsap.to([this.dom.dotSlotRing, this.dom.dragGuide, this.dom.dragPrompt], {
      opacity: 0, duration: 0.18, ease: 'power2.out',
      onComplete: () => this.gsap.set([this.dom.dotSlotRing, this.dom.dragGuide, this.dom.dragPrompt], { visibility: 'hidden' }),
    });

    this.sound.playDropImpact();
    if (this.profile.isMobile && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(20); this.metrics.hapticFired = true; } catch {}
    }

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
    this._enterScene5();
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

    if (this.scrollTrigger) { this.scrollTrigger.kill(); this.scrollTrigger = null; }
    if (this.s5Trigger) { this.s5Trigger.kill(); this.s5Trigger = null; }

    this.ScrollTrigger.refresh();
    // Single master camera ScrollTrigger (invalidateOnRefresh recalculates cleanly on resize!)
    this.scrollTrigger = this.ScrollTrigger.create({
      trigger: this.dom.scrollTrack,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
      invalidateOnRefresh: true,
      onUpdate: (self) => this._applyContinuousScroll(self.progress),
    });

    // Single dedicated Scene 5 lifecycle ScrollTrigger (onEnter / onEnterBack / onLeave / onLeaveBack)
    const maxScrollPx = () => Math.max(1, this.dom.scrollTrack.offsetHeight - window.innerHeight);
    this.s5Trigger = this.ScrollTrigger.create({
      trigger: this.dom.scrollTrack,
      start: () => `${Math.round(maxScrollPx() * 0.60)} top`,
      end: () => `${Math.round(maxScrollPx() * 0.85)} top`,
      invalidateOnRefresh: true,
      onEnter: () => this._enterScene5(),
      onEnterBack: () => this._enterScene5(),
      onLeave: () => this._leaveScene5(),
      onLeaveBack: () => this._leaveScene5(),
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
    const coords = getSceneCoords(this.profile.isMobile);
    const s3x = coords.s3x;
    const s3y = coords.s3y;
    const s4x = coords.s4x;
    const s4y = coords.s4y;
    const s5x = coords.s5x;
    const s5y = coords.s5y;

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
        s.cameraY = lerp(s3y, s4y, smooth01((p - 0.39) / 0.12));
        s.cameraZ = lerp(6.08, 6.25, smooth01(p / 0.15));
      } else if (p <= 0.85) {
        const t5 = smooth01((p - 0.58) / 0.1);
        s.cameraX = lerp(s4x, s5x, t5);
        s.cameraY = lerp(s4y, s5y, t5);
        s.cameraZ = lerp(6.25, this.profile.isMobile ? 14.2 : 11.2, t5);
      } else {
        s.cameraX = s5x;
        s.cameraY = s5y;
        s.cameraZ = lerp(this.profile.isMobile ? 14.2 : 11.2, 6.4, smooth01((p - 0.85) / 0.1));
      }
      s.lookX = s.cameraX;
      s.lookY = s.cameraY;
      s.lookZ = 0;
    } else if (this.profile.isMobile) {
      // Strictly vertical camera journey on mobile phones (zero disorienting horizontal pans!)
      const diveT = smooth01(p / 0.095);
      const toS3T = smooth01((p - 0.07) / 0.10);
      const fallT = easeOutQuint((p - 0.39) / 0.12);
      const toS5T = smooth01((p - 0.56) / 0.08);
      const collapseCamT = smooth01((p - 0.85) / 0.12);
      const pullOutZ = 14.2;

      let camY = lerp(0, dy, diveT);
      camY = lerp(camY, s3y, toS3T);
      if (p > 0.39 && p <= 0.56) camY = lerp(s3y, s4y, fallT);
      if (p > 0.56) camY = lerp(s4y, s5y, toS5T);

      let camZ = lerp(6.08, 1.35, diveT);
      camZ = lerp(camZ, 5.85, toS3T);
      if (p > 0.39 && p <= 0.56) camZ = lerp(5.85, 6.25, smooth01((p - 0.39) / 0.12));
      if (p > 0.56 && p <= 0.85) camZ = lerp(6.25, pullOutZ, toS5T);
      if (p > 0.85) camZ = lerp(pullOutZ, 6.4, collapseCamT);

      s.cameraX = 0;
      s.cameraY = camY;
      s.cameraZ = camZ;
      s.lookX = 0;
      s.lookY = camY;
      s.lookZ = 0;

      if (p > 0.60 && p <= 0.85) {
        this.s5BaseCam.x = 0;
        this.s5BaseCam.y = camY;
        this.s5BaseCam.z = camZ;
      }
    } else {
      const diveT = smooth01(p / 0.095);
      const panRightT = smooth01((p - 0.07) / 0.10);
      const s3DriftT = Math.max(0, Math.min(1, (p - 0.17) / 0.22));
      const fallT = easeOutQuint((p - 0.39) / 0.12);
      const panLeftT = smooth01((p - 0.56) / 0.12);
      const pullOutZ = 11.2;
      const collapseCamT = smooth01((p - 0.85) / 0.12);

      let camX = lerp(0, dx, diveT);
      camX = lerp(camX, s3x - 0.4, panRightT);
      if (p > 0.17 && p <= 0.39) camX = s3x - 0.4 + s3DriftT * 0.8;
      if (p > 0.39 && p <= 0.56) camX = lerp(s3x + 0.4, s3x, smooth01((p - 0.39) / 0.10));
      if (p > 0.56) camX = lerp(s3x, s5x, panLeftT);

      let camY = lerp(0, dy, diveT);
      camY = lerp(camY, s3y, panRightT);
      if (p > 0.39 && p <= 0.56) camY = lerp(s3y, s4y, fallT);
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

      if (p > 0.60 && p <= 0.85) {
        this.s5BaseCam.x = s.cameraX;
        this.s5BaseCam.y = s.cameraY;
        this.s5BaseCam.z = s.cameraZ;
        if (this.s5CamLean.x !== 0 || this.s5CamLean.y !== 0 || this.s5CamLean.z !== 0) {
          this._applyS5CameraLean();
        }
      }
    }

    const sculptMix = smooth01((p - 0.075) / 0.075);
    s.sculptMix = sculptMix;
    if (this.stage.wordPoints) {
      this.stage.wordPoints.position.set(
        lerp(this.stage.wordGroupPos.x, s3x, sculptMix),
        lerp(this.stage.wordGroupPos.y, s3y + (this.profile.isMobile ? 0.34 : 0.38), sculptMix),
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
        lerp(dy, s3y + (this.profile.isMobile ? 0.34 : 0.38) + Math.sin(orbitAng) * orbR * 0.6, leadT),
        0.26
      );
      s.pointScaleCore = lerp(1.55, 0.88, leadT);
      s.pointStreak = lerp(0.9, 0.22, leadT);
      s.sunBoost = 0;
    } else if (p <= 0.56) {
      const fDotT = easeOutQuint((p - 0.39) / 0.11);
      const snapSweepT = smooth01((p - 0.48) / 0.08);
      const restGridX = this.profile.isMobile ? s4x : s4x - this._getGridWidthWorld() * 0.40;
      const restGridY = this.profile.isMobile ? s4y - this._getGridHeightWorld() * 0.62 : s4y - this._getGridHeightWorld() * 0.25;
      this.stage.pointWorld.set(
        lerp(s3x, restGridX, snapSweepT),
        lerp(s3y + (this.profile.isMobile ? 0.34 : 0.38), restGridY, fDotT),
        0.28
      );
      s.pointScaleCore = 0.92;
      s.pointStreak = 0.16 + Math.sin(snapSweepT * Math.PI) * 0.72;
      s.sunBoost = 0;
    } else if (p <= 0.85) {
      const toS5T = smooth01((p - 0.56) / 0.08);
      const restGridX = this.profile.isMobile ? s4x : s4x - this._getGridWidthWorld() * 0.40;
      const restGridY = this.profile.isMobile ? s4y - this._getGridHeightWorld() * 0.62 : s4y - this._getGridHeightWorld() * 0.25;
      if (this.s5DotOverride.active && p > 0.62) {
        this.stage.pointWorld.set(this.s5DotOverride.x, this.s5DotOverride.y, this.s5DotOverride.z);
      } else {
        this.stage.pointWorld.set(lerp(restGridX, s5x, toS5T), lerp(restGridY, s5y, toS5T), 0.25);
      }
      // Subtle screen-size compensation at z=11.2/14.2 (dot stays crisp, NOT a giant sun)
      s.sunBoost = lerp(0, this.profile.isMobile ? 0.34 : 0.22, toS5T);
      s.pointScaleCore = lerp(0.92, 1.05, toS5T);
      s.pointStreak = 0.22;
    } else {
      const backT = smooth01((p - 0.85) / 0.11);
      const startPtX = this.s5DotOverride.active ? this.s5DotOverride.x : s5x;
      const startPtY = this.s5DotOverride.active ? this.s5DotOverride.y : s5y;
      this.stage.pointWorld.set(lerp(startPtX, s5x, backT), lerp(startPtY, s5y, backT), 0);
      s.sunBoost = lerp(this.profile.isMobile ? 0.34 : 0.22, 0.06, backT);
      s.pointScaleCore = lerp(1.05, 0.96, backT);
      s.pointStreak = lerp(0.22, 0.22, backT);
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
      const maxLooseX = Math.max(40, window.innerWidth * 0.5 - 56);
      const rawLooseX = isMob
        ? Math.max(-maxLooseX, Math.min(maxLooseX, loose.x * 0.46))
        : loose.x;
      const x = lerp(rawLooseX, cellX, wSnap);
      const y = lerp(loose.y * (isMob ? 0.56 : 1.0), cellY, wSnap);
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
    this.dom.s5Layer.style.opacity = s5Active ? (s5In * (1 - s5Collapse)).toFixed(3) : '0';

    if (this.dom.s5DotHandle) {
      const handleOn = s5Active && !this.s5State.activePanelId && this.s5State.finalePhase === 'idle';
      this.dom.s5DotHandle.classList.toggle('is-active', handleOn);
      this.dom.s5DotHandle.setAttribute('aria-hidden', handleOn ? 'false' : 'true');
    }

    // Never allow stray Scene 5 constellation/state when outside the Scene 5 scroll band
    if (p < 0.595 || p > 0.855) {
      this.stage.state.s5Constellation = 0;
      if (this.s5State.inScene || !this.stage.scene5Paused) this._leaveScene5();
    } else if (!this.s5State.inScene && s5Active) {
      this._enterScene5();
    }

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

  _syncQuestionOverlays() {
    const s = this.stage.state;
    if (!this.s5State.inScene || s.s5Opacity < 0.05 || s.s5Collapse > 0.82) return;

    const collapse = s.s5Collapse;
    const isMob = this.profile.isMobile;
    const activeId = this.s5State.activePanelId;
    const fp = this.s5State.finalePhase;
    const inConstellationSpread = fp === 'connect' || fp === 'form' || fp === 'hold';

    // Keep dot glued to override during drag / active question / finale formation
    if (s.scrollDrift >= 0.60 && s.scrollDrift <= 0.85 && this.s5DotOverride.active) {
      this.stage.pointWorld.set(this.s5DotOverride.x, this.s5DotOverride.y, this.s5DotOverride.z);
    }

    // Update intelligent particle swarm project context using CACHED bounds (ZERO per-frame reflow!)
    if (this.stage.swarm && !this.stage.scene5Paused && s.s5Opacity > 0.2 && s.s5Collapse < 0.72) {
      let nearId = null;
      if (this.s5PtrScreen.active && fp === 'idle') {
        const pad = isMob ? 48 : 68;
        for (const q of this.questionButtons) {
          const hw = (q._cachedW || 240) * 0.5 + pad;
          const hh = (q._cachedH || 64) * 0.5 + pad;
          if (Math.abs(this.s5PtrScreen.x - q.screenX) <= hw && Math.abs(this.s5PtrScreen.y - q.screenY) <= hh) {
            nearId = q.project.id;
            break;
          }
        }
      }
      this.s5SwarmHoverId = nearId;

      const fQ = this.questionButtons.find((item) => item.project.id === 'farboo');
      const aQ = this.questionButtons.find((item) => item.project.id === 'personal-agent');
      if (fQ) {
        if (activeId === 'farboo' || isMob) {
          this.stage.screenToWorld(fQ.screenX || window.innerWidth * 0.5, fQ.screenY || window.innerHeight * 0.25, 0.2, this._s5SwarmWorld);
          this._s5FarbooAnchor.x = this._s5SwarmWorld.x;
          this._s5FarbooAnchor.y = this._s5SwarmWorld.y;
        } else {
          this._s5FarbooAnchor.x = fQ.worldPos.x;
          this._s5FarbooAnchor.y = fQ.worldPos.y - 1.18;
        }
      }
      if (aQ) {
        if (activeId === 'personal-agent' || isMob) {
          this.stage.screenToWorld(aQ.screenX || window.innerWidth * 0.5, aQ.screenY || window.innerHeight * 0.5, 0.2, this._s5SwarmWorld);
          this._s5AgentAnchor.x = this._s5SwarmWorld.x;
          this._s5AgentAnchor.y = this._s5SwarmWorld.y;
        } else {
          this._s5AgentAnchor.x = aQ.worldPos.x;
          this._s5AgentAnchor.y = aQ.worldPos.y + 1.25;
        }
      }
      this.stage.swarm.setProjectContext({
        hoveredId: nearId,
        activeId,
        farbooAnchor: this._s5FarbooAnchor,
        agentAnchor: this._s5AgentAnchor,
        constellationMode: false,
      });
    }

    const dotPx = this.stage.worldToScreen(this.stage.pointWorld, this._s5DotPx);
    const isPortMob = this._isPortraitMobile();
    const isMobLand = window.innerWidth > window.innerHeight && window.innerHeight <= 490;
    const s5ScrollT = Math.max(0, Math.min(1, (s.scrollDrift - 0.63) / 0.20));
    const focusNodeIdx = Math.min(3, Math.round(s5ScrollT * 3));

    // Mobile portrait compact vertical constellation: pure JS Bezier sampling + zero SVG blur filters!
    if (isPortMob && !activeId && !inConstellationSpread && this.dom.s5SpineBg && this.dom.s5SpineProgress) {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const spineX = W - 34;
      const cacheKey = `${W}x${H}`;
      if (this._spineCacheKey !== cacheKey) {
        this._spineCacheKey = cacheKey;
        this._spineXs = [spineX - 3, spineX + 3, spineX - 3, spineX + 3];
        this._spineYs = this.projects.map((pr) => H * pr.mobilePos.y);
        const xs = this._spineXs, ys = this._spineYs;
        const dPath = [
          `M ${xs[0]} ${ys[0].toFixed(1)}`,
          `C ${xs[0]} ${((ys[0] + ys[1]) * 0.5).toFixed(1)} ${xs[1]} ${((ys[0] + ys[1]) * 0.5).toFixed(1)} ${xs[1]} ${ys[1].toFixed(1)}`,
          `C ${xs[1]} ${((ys[1] + ys[2]) * 0.5).toFixed(1)} ${xs[2]} ${((ys[1] + ys[2]) * 0.5).toFixed(1)} ${xs[2]} ${ys[2].toFixed(1)}`,
          `C ${xs[2]} ${((ys[2] + ys[3]) * 0.5).toFixed(1)} ${xs[3]} ${((ys[2] + ys[3]) * 0.5).toFixed(1)} ${xs[3]} ${ys[3].toFixed(1)}`,
        ].join(' ');
        this.dom.s5SpineBg.setAttribute('d', dPath);
        if (this.dom.s5SpineGlow) this.dom.s5SpineGlow.setAttribute('d', dPath);
        this.dom.s5SpineProgress.setAttribute('d', dPath);
        this._spineLen = Math.max(10, this.dom.s5SpineBg.getTotalLength());
        const dashStr = `${this._spineLen.toFixed(1)} ${this._spineLen.toFixed(1)}`;
        this.dom.s5SpineProgress.setAttribute('stroke-dasharray', dashStr);
        if (this.dom.s5SpineGlow) this.dom.s5SpineGlow.setAttribute('stroke-dasharray', dashStr);
        this._lastSpineOffset = -1;
        this._lastFocusIdx = -1;
        this._lastOpenedSig = -1;
        for (const q of this.questionButtons) { q._cachedW = W - 88; q._cachedH = 72; }
        for (let n = 0; n < (this.dom.s5SpineNodes || []).length; n++) {
          this.dom.s5SpineNodes[n].setAttribute('cx', xs[n].toFixed(1));
          this.dom.s5SpineNodes[n].setAttribute('cy', ys[n].toFixed(1));
        }
      }

      const len = this._spineLen || 300;
      const offsetVal = Math.round((1 - s5ScrollT) * len * 2) / 2;
      if (offsetVal !== this._lastSpineOffset) {
        this._lastSpineOffset = offsetVal;
        const offStr = offsetVal.toFixed(1);
        this.dom.s5SpineProgress.setAttribute('stroke-dashoffset', offStr);
        if (this.dom.s5SpineGlow) this.dom.s5SpineGlow.setAttribute('stroke-dashoffset', offStr);
      }

      const openedSig = this.s5State.openedIds.size;
      if (focusNodeIdx !== this._lastFocusIdx || openedSig !== this._lastOpenedSig) {
        this._lastFocusIdx = focusNodeIdx;
        this._lastOpenedSig = openedSig;
        for (let n = 0; n < (this.dom.s5SpineNodes || []).length; n++) {
          const cEl = this.dom.s5SpineNodes[n];
          const proj = this.projects[n];
          cEl.setAttribute('r', n === focusNodeIdx ? '5.6' : '4.2');
          cEl.classList.toggle('is-explored', Boolean(proj && this.s5State.openedIds.has(proj.id)));
          cEl.classList.toggle('is-scroll-focus', n === focusNodeIdx);
        }
        if (this.dom.s5SpineHalo && this._spineXs && this._spineYs) {
          this.dom.s5SpineHalo.setAttribute('cx', this._spineXs[focusNodeIdx].toFixed(1));
          this.dom.s5SpineHalo.setAttribute('cy', this._spineYs[focusNodeIdx].toFixed(1));
        }
      }

      if (!this.s5Dragging && !this.s5DotOverride.active && collapse < 0.05) {
        const pt = this._sampleSpineCurve(s5ScrollT, this._spinePtTmp || (this._spinePtTmp = { x: 0, y: 0 }));
        this.stage.screenToWorld(pt.x, pt.y, 0.25, this._s5WorldTmp);
        this.stage.pointWorld.copy(this._s5WorldTmp);
        this.stage.worldToScreen(this.stage.pointWorld, this._s5DotPx);
      }
    }

    if (this.dom.s5DotHandle) {
      this.dom.s5DotHandle.style.transform = `translate3d(${dotPx.x.toFixed(1)}px, ${dotPx.y.toFixed(1)}px, 0)`;
    }

    // Position the 4 floating questions in 3D depth (desktop) or vertical constellation (mobile)
    for (let i = 0; i < this.questionButtons.length; i++) {
      const q = this.questionButtons[i];
      const proj = q.project;
      const isMe = proj.id === activeId;
      let sx = 0, sy = 0, depthScale = 1.0;

      const c5 = getSceneCoords(isMob);
      if (isMe) {
        sx = isMob || isMobLand ? window.innerWidth * 0.5 : (proj.depth.bubbleSide === 'left' ? window.innerWidth * 0.68 : window.innerWidth * 0.32);
        sy = isMob || isMobLand ? window.innerHeight * 0.255 : window.innerHeight * 0.50;
        depthScale = 1.04;
      } else if (isMobLand) {
        sx = window.innerWidth * (i % 2 === 0 ? 0.72 : 0.28);
        sy = window.innerHeight * (i < 2 ? 0.28 : 0.68);
        depthScale = 1.0;
      } else if (isPortMob && inConstellationSpread) {
        // Place 2 nodes cleanly above and 2 nodes cleanly below the ~84% width «طالٮ» finale
        const finaleYs = [0.135, 0.24, 0.70, 0.785];
        sx = window.innerWidth * 0.5;
        sy = window.innerHeight * finaleYs[i];
        depthScale = 0.94;
      } else if (isMob) {
        const floatY = (this.profile.reducedMotion || isPortMob) ? 0 : Math.sin(s.time * 0.9 + i * 1.45) * 3;
        const spineX = window.innerWidth - 34;
        const qw = q._cachedW || (window.innerWidth - 88);
        sx = (spineX - 18) - qw * 0.5;
        sy = window.innerHeight * proj.mobilePos.y + floatY;
        depthScale = i === focusNodeIdx ? 1.02 : 0.98;
      } else {
        const floatY = this.profile.reducedMotion ? 0 : Math.sin(s.time * 0.85 + i * 1.6) * 0.14;
        const spreadX = inConstellationSpread ? (proj.depth.x >= 0 ? 1.05 : -1.05) : 0;
        const spreadY = inConstellationSpread ? (proj.depth.y >= 0 ? 0.62 : -0.78) : 0;
        q.worldPos.set(
          c5.s5x + proj.depth.x + spreadX,
          c5.s5y + proj.depth.y + spreadY + floatY,
          proj.depth.z
        );
        const sc = this.stage.worldToScreen(q.worldPos, this._pointPx);
        sx = sc.x;
        sy = sc.y;
        depthScale = (1.0 + proj.depth.z * 0.085) * (inConstellationSpread ? 0.88 : 1.0);
      }

      const nextFocus = isPortMob && !activeId && !inConstellationSpread && i === focusNodeIdx;
      if (q._lastFocus !== nextFocus) {
        q._lastFocus = nextFocus;
        q.el.classList.toggle('is-scroll-focus', nextFocus);
      }

      if (collapse > 0.01) {
        sx = lerp(sx, dotPx.x, collapse * 0.85);
        sy = lerp(sy, dotPx.y, collapse * 0.85);
        depthScale *= (1 - collapse * 0.72);
      }

      const recededScale = (activeId && !isMe) ? 0.84 : 1.0;
      q.screenX = sx;
      q.screenY = sy;
      const tfStr = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(depthScale * recededScale).toFixed(3)})`;
      if (q._lastTransform !== tfStr) {
        q._lastTransform = tfStr;
        q.el.style.transform = tfStr;
      }

      // Update live SVG path — straight lines on desktop; outer-corridor L-routes on mobile finale (ZERO text crossing!)
      const lineObj = this.s5LinesEl[i];
      if (lineObj) {
        const isExplored = this.s5State.openedIds.has(proj.id);
        let x1 = dotPx.x, y1 = dotPx.y;
        let x2 = sx, y2 = sy;
        if (isMe) {
          if (isMob) {
            y1 = dotPx.y + 24;
            y2 = sy - 54;
          } else {
            const sideDir = proj.depth.bubbleSide === 'left' ? 1 : -1;
            x1 = dotPx.x - sideDir * 28;
            x2 = sx + sideDir * 134;
          }
          lineObj.el.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
          lineObj.el.setAttribute('stroke', '#F5F7FF');
          lineObj.el.setAttribute('stroke-width', '1.8');
          lineObj.el.setAttribute('opacity', '0.84');
        } else if ((inConstellationSpread || isExplored) && !activeId) {
          if (inConstellationSpread && isPortMob) {
            const isRightCorridor = i % 2 === 0;
            const corridorX = isRightCorridor ? window.innerWidth - 16 : 16;
            const qEdgeX = sx + (isRightCorridor ? Math.min(window.innerWidth * 0.40, 154) : -Math.min(window.innerWidth * 0.40, 154));
            const targetY = i < 2 ? window.innerHeight * 0.365 : window.innerHeight * 0.615;
            const targetX = isRightCorridor ? window.innerWidth - 34 : 34;
            lineObj.el.setAttribute(
              'd',
              `M ${qEdgeX.toFixed(1)} ${sy.toFixed(1)} L ${corridorX.toFixed(1)} ${sy.toFixed(1)} L ${corridorX.toFixed(1)} ${targetY.toFixed(1)} L ${targetX.toFixed(1)} ${targetY.toFixed(1)}`
            );
            lineObj.el.setAttribute('stroke', isRightCorridor ? '#3D5AFE' : 'rgba(245, 247, 255, 0.82)');
            lineObj.el.setAttribute('stroke-width', '1.6');
            lineObj.el.setAttribute('opacity', (0.86 * (1 - collapse)).toFixed(2));
          } else if (inConstellationSpread) {
            const cx = window.innerWidth * 0.5;
            const cy = window.innerHeight * 0.51;
            const hw = isMob ? Math.min(window.innerWidth * 0.36, 150) : Math.min(window.innerWidth * 0.19, 275);
            const hh = isMob ? 58 : 78;
            x1 = cx + (proj.depth.x >= 0 ? hw : -hw);
            y1 = cy + (proj.depth.y >= 0 ? -hh * 0.65 : hh * 0.72);
            const dxL = x2 - x1;
            const dyL = y2 - y1;
            const distL = Math.hypot(dxL, dyL) || 1;
            const trimEnd = Math.min(distL * 0.34, isMob ? 36 : 56);
            x2 = x2 - (dxL / distL) * trimEnd;
            y2 = y2 - (dyL / distL) * trimEnd;
            lineObj.el.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
            lineObj.el.setAttribute('stroke', i % 2 === 0 ? '#3D5AFE' : 'rgba(245, 247, 255, 0.82)');
            lineObj.el.setAttribute('stroke-width', '1.7');
            lineObj.el.setAttribute('opacity', (0.86 * (1 - collapse)).toFixed(2));
          } else if (isMob) {
            // Explored state on portrait mobile is displayed cleanly on the unified RTL spine nodes
            lineObj.el.setAttribute('opacity', '0');
          } else {
            x1 = window.innerWidth * 0.5;
            y1 = window.innerHeight * 0.5;
            const dxL = x2 - x1;
            const dyL = y2 - y1;
            const distL = Math.hypot(dxL, dyL) || 1;
            const trimEnd = Math.min(distL * 0.35, 52);
            x2 = x2 - (dxL / distL) * trimEnd;
            y2 = y2 - (dyL / distL) * trimEnd;
            x1 = x1 + (dxL / distL) * 26;
            y1 = y1 + (dyL / distL) * 26;
            lineObj.el.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
            lineObj.el.setAttribute('stroke', '#3D5AFE');
            lineObj.el.setAttribute('stroke-width', '1.2');
            lineObj.el.setAttribute('opacity', (0.36 * (1 - collapse)).toFixed(2));
          }
        } else {
          lineObj.el.setAttribute('opacity', '0');
        }
      }
    }

    // Bridge line using CACHED sheet top (ZERO per-frame getBoundingClientRect!)
    if (this.s5PanelBridge) {
      if (activeId) {
        const aq = this.questionButtons.find((item) => item.project.id === activeId);
        if (aq) {
          if (this._isCompactSheet()) {
            const pTop = this._cachedPanelTop || Math.round(window.innerHeight * 0.51);
            this.s5PanelBridge.setAttribute('x1', aq.screenX.toFixed(1));
            this.s5PanelBridge.setAttribute('y1', (aq.screenY + 52).toFixed(1));
            this.s5PanelBridge.setAttribute('x2', (window.innerWidth * 0.5).toFixed(1));
            this.s5PanelBridge.setAttribute('y2', Math.max(aq.screenY + 60, pTop).toFixed(1));
          } else {
            const panelRect = this.dom.projectPanel.getBoundingClientRect();
            const isLeft = aq.project.depth.bubbleSide === 'left';
            const mechEdgeX = aq.screenX + (isLeft ? -128 : 128);
            const panelEdgeX = isLeft ? panelRect.right : panelRect.left;
            this.s5PanelBridge.setAttribute('x1', mechEdgeX.toFixed(1));
            this.s5PanelBridge.setAttribute('y1', aq.screenY.toFixed(1));
            this.s5PanelBridge.setAttribute('x2', panelEdgeX.toFixed(1));
            this.s5PanelBridge.setAttribute('y2', aq.screenY.toFixed(1));
          }
          this.s5PanelBridge.setAttribute('opacity', (0.72 * (1 - collapse)).toFixed(2));
        }
      } else {
        this.s5PanelBridge.setAttribute('opacity', '0');
      }
    }

    // Drag tether line when dragging the gold dot towards a question
    if (this.s5DragLine) {
      if (this.s5Dragging) {
        const originX = window.innerWidth * 0.5;
        const originY = window.innerHeight * 0.5;
        this.s5DragLine.setAttribute('x1', originX.toFixed(1));
        this.s5DragLine.setAttribute('y1', originY.toFixed(1));
        this.s5DragLine.setAttribute('x2', dotPx.x.toFixed(1));
        this.s5DragLine.setAttribute('y2', dotPx.y.toFixed(1));
        this.s5DragLine.setAttribute('opacity', '0.78');
      } else {
        this.s5DragLine.setAttribute('opacity', '0');
      }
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
    // Only prevent wheel scrolling during intro lock; NEVER intercept touchmove globally on phones!
    window.addEventListener('wheel', (e) => { if (!this.scrollUnlocked) e.preventDefault(); }, { passive: false });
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

      // Feed smoothed live pointer (mouse & touch) into Scene 5 intelligent particle swarm
      this.s5PtrScreen.x = e.clientX;
      this.s5PtrScreen.y = e.clientY;
      this.s5PtrScreen.active = true;
      if (this.stage.swarm && this.stage.state.s5Opacity > 0.2 && this.stage.state.s5Collapse < 0.72) {
        this.stage.screenToWorld(e.clientX, e.clientY, 0.25, this._s5SwarmWorld);
        this.stage.swarm.setPointerWorld(this._s5SwarmWorld.x, this._s5SwarmWorld.y);
      }
    }, { passive: true });

    // Touch tap/start acts as pointer + click fires radial GPU ripple through Scene 5 swarm (capture phase so center dot handle never swallows it!)
    window.addEventListener('pointerdown', (e) => {
      this.s5PtrScreen.x = e.clientX;
      this.s5PtrScreen.y = e.clientY;
      this.s5PtrScreen.active = true;
      if (this.stage.swarm && this.stage.state.s5Opacity > 0.2 && this.stage.state.s5Collapse < 0.72) {
        this.stage.screenToWorld(e.clientX, e.clientY, 0.25, this._s5SwarmWorld);
        this.stage.swarm.setPointerWorld(this._s5SwarmWorld.x, this._s5SwarmWorld.y);
        this.stage.swarm.triggerRipple(this._s5SwarmWorld.x, this._s5SwarmWorld.y);
      }
    }, { passive: true, capture: true });

    // Passive touchmove feeds fast finger swipes into swarm burst while native vertical scroll ALWAYS wins!
    window.addEventListener('touchmove', (e) => {
      const t = e.touches && e.touches[0];
      if (!t || !this.stage.swarm) return;
      this.s5PtrScreen.x = t.clientX;
      this.s5PtrScreen.y = t.clientY;
      this.s5PtrScreen.active = true;
      if (this.stage.state.s5Opacity > 0.2 && this.stage.state.s5Collapse < 0.72) {
        this.stage.screenToWorld(t.clientX, t.clientY, 0.25, this._s5SwarmWorld);
        this.stage.swarm.setPointerWorld(this._s5SwarmWorld.x, this._s5SwarmWorld.y);
      }
    }, { passive: true });

    // Linger touch point ~1.8s after finger lifts so particles calmly orbit/settle around the touched spot
    const onTouchRelease = () => {
      if (this.stage.swarm) this.stage.swarm.lingerPointer(1.8);
    };
    window.addEventListener('touchend', onTouchRelease, { passive: true });
    window.addEventListener('touchcancel', onTouchRelease, { passive: true });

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

    this._syncQuestionOverlays();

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
