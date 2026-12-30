// Scene 5 Intelligent Living Particle Swarm (ONE continuous swarm — ZERO respawn/fade!)
// Reuses existing Three.js ShaderMaterial, NoToneMapping exact sRGB palette (#F5F7FF, #3D5AFE),
// zero per-frame allocations, curl noise + attraction + repulsion + swirl + damping.
// Phase 1 temperaments: FarBoo (stacking growth steps) & Personal Agent (path memory + prediction).

import * as THREE from 'three';
import { COLORS, getSceneCoords } from './config.js';
import {
  SWARM_VERT,
  SWARM_FRAG,
  SWARM_TRAIL_VERT,
  SWARM_TRAIL_FRAG,
  AGENT_MEMORY_LINE_VERT,
  AGENT_MEMORY_LINE_FRAG,
} from './shaders.js';

function seeded(i, salt = 1) {
  const x = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hexToSRGBVec3(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Fast divergence-free 2D curl noise (smooth analytical trigonometric basis -> zero jitter!)
function curl2D(x, y, t, out) {
  const f = 0.48;
  const s1 = Math.sin(x * f + t * 0.55);
  const c1 = Math.cos(y * f * 1.13 - t * 0.42);
  const s2 = Math.sin(y * f * 0.91 + t * 0.37 + 1.7);
  const c2 = Math.cos(x * f * 1.07 - t * 0.49 + 2.3);
  // dPsi/dy, -dPsi/dx
  out.x = c1 * s2 * 0.65 + Math.cos(y * 0.85 + t * 0.6) * 0.35;
  out.y = -s1 * c2 * 0.65 - Math.sin(x * 0.82 - t * 0.5) * 0.35;
}

export class IntelligentSwarm {
  constructor(scene, profile, pixelRatio) {
    this.scene = scene;
    this.profile = profile;
    this.pixelRatio = pixelRatio;

    // Sleek, crisp density tuned for locked 60fps on real phones while keeping desktop untouched!
    // Particle count reduces ONLY via setActiveRatio() if sustained FPS drops below 45.
    this.count = profile.isMobile ? 240 : profile.isLowPower ? 420 : 520;
    this.trailEchoes = profile.isMobile ? 3 : 6;
    this.trailStride = profile.isMobile ? 96 : 280; // Leading curious particles leave crisp comet trails
    this.activeRatio = 1.0;
    this._trailDirty = true;

    const s5c = getSceneCoords(profile.isMobile);
    this.cx = s5c.s5x;
    this.cy = s5c.s5y;

    // Typed-array physics state (ZERO per-frame allocations!)
    this.pos = new Float32Array(this.count * 3);
    this.vel = new Float32Array(this.count * 3);
    this.seeds = new Float32Array(this.count);
    this.roles = new Float32Array(this.count); // 0=core, 1=agent scout, 2=step crown
    this.speeds = new Float32Array(this.count);

    // Pre-computed project shape targets (relative to local project anchor!)
    this.ambientOffset = new Float32Array(this.count * 3);
    this.ringOffset = new Float32Array(this.count * 3);
    this.farbooTarget = new Float32Array(this.count * 3);
    this.farbooTier = new Uint8Array(this.count); // 1..6 step index per particle
    this.agentTarget = new Float32Array(this.count * 3);
    this.talabTarget = new Float32Array(this.count * 3);
    this.talabScale = profile.isMobile ? 3.6 : 5.0;
    this.talabDotNorm = { x: -0.34, y: -0.14 };
    this.paused = false;

    // Finale state (same particles throughout — zero respawn!)
    this.finalePhase = 'idle'; // 'idle' | 'connect' | 'form' | 'hold' | 'burst' | 'settle'
    this.finaleDone = false;
    this.fourAnchors = [
      { x: this.cx + 3.3, y: this.cy + 1.7 },
      { x: this.cx - 3.5, y: this.cy + 1.15 },
      { x: this.cx + 3.25, y: this.cy - 1.55 },
      { x: this.cx - 3.35, y: this.cy - 1.9 },
    ];

    // Trail history ring buffer for leading particles
    this.trailTotal = this.trailStride * this.trailEchoes;
    this.trailPos = new Float32Array(this.trailTotal * 3);
    this.trailLife = new Float32Array(this.trailTotal);
    this._history = new Float32Array(this.trailEchoes * this.trailStride * 3);
    this._histHead = 0;
    this._histAccum = 0;

    // Pointer kinematics (smoothed velocity, acceleration, stillness, hesitation)
    this.pointerActive = false;
    this.pointerLinger = 0;
    this.rawPtrX = this.cx;
    this.rawPtrY = this.cy;
    this.ptrX = this.cx;
    this.ptrY = this.cy;
    this.prevPtrX = this.cx;
    this.prevPtrY = this.cy;
    this.smoothVx = 0;
    this.smoothVy = 0;
    this.prevVx = 0;
    this.prevVy = 0;
    this.smoothAx = 0;
    this.smoothAy = 0;
    this.pointerSpeed = 0;

    this.slowFactor = 0;
    this.fastFactor = 0;
    this.hesitate = 0; // Decays slowly after fast burst -> hesitant return!
    this.stillTime = 0;
    this.stillFactor = 0;

    // Project temperament state
    this.hoveredProject = null;
    this.activeProject = null;
    this._lastHoverId = null;
    this.farbooStep = 0;       // 0..6 (increments +1 on every approach to FarBoo!)
    this.farbooGrowthAnim = 0; // Smoothly lerps toward farbooStep
    this.farbooWeight = 0;
    this.agentWeight = 0;
    this.constellationDim = 0;
    this.farbooAnchor = { x: this.cx + 3.3, y: this.cy + 1.7 };
    this.agentAnchor = { x: this.cx + 3.25, y: this.cy - 1.55 };

    // Personal Agent path memory buffer (28 real samples -> predicts future cursor position!)
    this.memCap = 28;
    this.memX = new Float32Array(this.memCap);
    this.memY = new Float32Array(this.memCap);
    this.memHead = 0;
    this.memCount = 0;
    this.memAccum = 0;
    this.predictedX = this.cx + 3.25;
    this.predictedY = this.cy - 1.55;
    this.predictLead = 0;

    // Click ripple slots (2 overlapping GPU shock ripples)
    this.ripples = [
      { x: this.cx, y: this.cy, age: 9.9 },
      { x: this.cx, y: this.cy, age: 9.9 },
    ];
    this._rippleSlot = 0;
    this.rippleCount = 0;

    // Pre-allocated scratch
    this._curl = { x: 0, y: 0 };
    this._diagPred = { x: 0, y: 0 };
    this._diagPtr = { x: 0, y: 0 };
    this._diagAvgCursor = 0;
    this._diagAvgPred = 0;
    this._diagFrame = 0;

    this._buildTargets();
    this._initMeshes();
  }

  _buildTargets() {
    const N = this.count;
    // 1. Personal Agent 6 neural hubs (central core + 5 memory satellites)
    const hubs = [[0, 0, 0.15]];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI * 0.5;
      hubs.push([Math.cos(a) * 1.15, Math.sin(a) * 0.78, Math.sin(a * 2.0) * 0.28]);
    }
    const edges = [];
    for (let a = 0; a < hubs.length; a++) {
      edges.push([hubs[0], hubs[a]]);
      if (a > 0) edges.push([hubs[a], hubs[1 + (a % 5)]]);
    }

    for (let i = 0; i < N; i++) {
      const u = seeded(i, 41);
      const v = seeded(i, 42);
      const w = seeded(i, 43);
      this.seeds[i] = u;

      // Ambient resting deep-space cloud (wide on desktop, tall portrait constellation spread on mobile!)
      const ambAng = u * Math.PI * 2;
      const ambRad = 1.6 + Math.pow(v, 0.65) * 4.4;
      if (this.profile.isMobile && window.innerHeight > window.innerWidth) {
        this.ambientOffset[i * 3] = (u - 0.5) * 4.8;
        this.ambientOffset[i * 3 + 1] = (v - 0.5) * 9.2;
        this.ambientOffset[i * 3 + 2] = (w - 0.5) * 1.8;
      } else {
        this.ambientOffset[i * 3] = Math.cos(ambAng) * ambRad * 1.18;
        this.ambientOffset[i * 3 + 1] = Math.sin(ambAng) * ambRad * 0.68;
        this.ambientOffset[i * 3 + 2] = (w - 0.5) * 1.8;
      }

      // Orderly concentric rings target (3 razor-crisp spaced rings when still for 1s!)
      const ringIdx = i % 3;
      const perRing = Math.ceil(N / 3);
      const slot = Math.floor(i / 3);
      const rAng = (slot / perRing) * Math.PI * 2 + ringIdx * 0.45;
      const rRad = ringIdx === 0 ? 0.76 : (ringIdx === 1 ? 1.56 : 2.38);
      this.ringOffset[i * 3] = Math.cos(rAng) * rRad;
      this.ringOffset[i * 3 + 1] = Math.sin(rAng) * rRad;
      this.ringOffset[i * 3 + 2] = 0.0;

      // Initial spawn positions inside Scene 5 space
      this.pos[i * 3] = this.cx + this.ambientOffset[i * 3];
      this.pos[i * 3 + 1] = this.cy + this.ambientOffset[i * 3 + 1];
      this.pos[i * 3 + 2] = this.ambientOffset[i * 3 + 2];

      // FarBoo: 6 razor-crisp ascending luminous growth steps rising clearly upward!
      const tier = (i % 6) + 1; // 1..6
      this.farbooTier[i] = tier;
      const stepIdx = tier - 1;
      const stepW = 0.76;
      const stepX = -1.05 + stepIdx * 0.39 + (u - 0.5) * stepW;
      const stepY = -0.86 + stepIdx * 0.32 + (v - 0.5) * 0.04;
      const stepZ = (w - 0.5) * 0.12 + stepIdx * 0.04;
      this.farbooTarget[i * 3] = stepX;
      this.farbooTarget[i * 3 + 1] = stepY;
      this.farbooTarget[i * 3 + 2] = stepZ;

      // Personal Agent: central hub + 5 orbital nodes + connecting synaptic filaments
      // Assign ~34% of particles as predictive scout nodes (`aRole = 1`)
      const isScout = i < Math.floor(N * 0.34);
      if (isScout) {
        this.roles[i] = 1.0;
      } else if (v > 0.86) {
        this.roles[i] = 2.0; // subtle step crown / sparkle
      } else {
        this.roles[i] = 0.0;
      }

      if (i % 5 < 2) {
        const h = hubs[i % hubs.length];
        const th = u * Math.PI * 2;
        const ph = Math.acos(2 * v - 1);
        const rr = Math.pow(w, 0.72) * (i % 6 === 0 ? 0.24 : 0.15);
        this.agentTarget[i * 3] = h[0] + Math.sin(ph) * Math.cos(th) * rr;
        this.agentTarget[i * 3 + 1] = h[1] + Math.sin(ph) * Math.sin(th) * rr;
        this.agentTarget[i * 3 + 2] = h[2] + Math.cos(ph) * rr;
      } else {
        const e = edges[i % edges.length];
        const t = u;
        this.agentTarget[i * 3] = e[0][0] + (e[1][0] - e[0][0]) * t + (v - 0.5) * 0.03;
        this.agentTarget[i * 3 + 1] = e[0][1] + (e[1][1] - e[0][1]) * t + Math.sin(t * Math.PI) * 0.08;
        this.agentTarget[i * 3 + 2] = e[0][2] + (e[1][2] - e[0][2]) * t + (w - 0.5) * 0.04;
      }
    }

    // Seed trail history with initial positions
    for (let e = 0; e < this.trailEchoes; e++) {
      for (let i = 0; i < this.trailStride; i++) {
        const hIdx = (e * this.trailStride + i) * 3;
        this._history[hIdx] = this.pos[i * 3];
        this._history[hIdx + 1] = this.pos[i * 3 + 1];
        this._history[hIdx + 2] = this.pos[i * 3 + 2];
      }
    }
  }

  _initMeshes() {
    const whiteVec = hexToSRGBVec3(COLORS.white);
    const blueVec = hexToSRGBVec3(COLORS.blue);

    // Main living swarm Points mesh
    this.geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3);
    this.speedAttr = new THREE.BufferAttribute(this.speeds, 1);
    this.geo.setAttribute('position', this.posAttr);
    this.geo.setAttribute('aSeed', new THREE.BufferAttribute(this.seeds, 1));
    this.geo.setAttribute('aRole', new THREE.BufferAttribute(this.roles, 1));
    this.geo.setAttribute('aSpeed', this.speedAttr);

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: this.pixelRatio },
        uPointSize: { value: this.profile.isMobile ? (this.pixelRatio >= 1.5 ? 4.4 : 5.8) : 6.2 },
        uRefZ: { value: this.profile.isMobile ? 14.2 : 11.2 },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uStillFactor: { value: 0 },
        uFastFactor: { value: 0 },
        uAgentWeight: { value: 0 },
        uRipple0Origin: { value: new THREE.Vector2(this.cx, this.cy) },
        uRipple0Age: { value: 9.9 },
        uRipple1Origin: { value: new THREE.Vector2(this.cx, this.cy) },
        uRipple1Age: { value: 9.9 },
        uWhite: { value: whiteVec },
        uBlue: { value: blueVec },
      },
      vertexShader: SWARM_VERT,
      fragmentShader: SWARM_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.renderOrder = 8;
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.scene.add(this.points);

    // Soft fading comet trails for leading curious particles
    this.trailGeo = new THREE.BufferGeometry();
    this.trailPosAttr = new THREE.BufferAttribute(this.trailPos, 3);
    this.trailLifeAttr = new THREE.BufferAttribute(this.trailLife, 1);
    this.trailGeo.setAttribute('position', this.trailPosAttr);
    this.trailGeo.setAttribute('aLife', this.trailLifeAttr);

    this.trailMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: this.pixelRatio },
        uPointSize: { value: this.profile.isMobile ? (this.pixelRatio >= 1.5 ? 3.4 : 4.4) : 4.8 },
        uRefZ: { value: this.profile.isMobile ? 14.2 : 11.2 },
        uOpacity: { value: 0 },
        uWhite: { value: whiteVec },
        uBlue: { value: blueVec },
      },
      vertexShader: SWARM_TRAIL_VERT,
      fragmentShader: SWARM_TRAIL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.trailPoints = new THREE.Points(this.trailGeo, this.trailMat);
    this.trailPoints.renderOrder = 7;
    this.trailPoints.frustumCulled = false;
    this.trailPoints.visible = false;
    this.scene.add(this.trailPoints);

    // Personal Agent subtle memory->prediction trajectory ribbon (ZERO clutter unless active!)
    this.memVerts = new Float32Array((this.memCap + 1) * 3);
    this.memProg = new Float32Array(this.memCap + 1);
    for (let i = 0; i <= this.memCap; i++) this.memProg[i] = i / this.memCap;
    this.memGeo = new THREE.BufferGeometry();
    this.memPosAttr = new THREE.BufferAttribute(this.memVerts, 3);
    this.memGeo.setAttribute('position', this.memPosAttr);
    this.memGeo.setAttribute('aProgress', new THREE.BufferAttribute(this.memProg, 1));
    this.memMat = new THREE.ShaderMaterial({
      uniforms: {
        uWhite: { value: whiteVec },
        uBlue: { value: blueVec },
        uOpacity: { value: 0 },
      },
      vertexShader: AGENT_MEMORY_LINE_VERT,
      fragmentShader: AGENT_MEMORY_LINE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.memLine = new THREE.Line(this.memGeo, this.memMat);
    this.memLine.renderOrder = 9;
    this.memLine.frustumCulled = false;
    this.memLine.visible = false;
    this.scene.add(this.memLine);
  }

  setCenter(cx, cy) {
    if (cx === this.cx && cy === this.cy) return;
    const dx = cx - this.cx;
    const dy = cy - this.cy;
    this.cx = cx;
    this.cy = cy;
    this.rawPtrX += dx; this.rawPtrY += dy;
    this.ptrX += dx; this.ptrY += dy;
    this.prevPtrX += dx; this.prevPtrY += dy;
    this.predictedX += dx; this.predictedY += dy;
    this.farbooAnchor.x += dx; this.farbooAnchor.y += dy;
    this.agentAnchor.x += dx; this.agentAnchor.y += dy;
    for (let k = 0; k < 4; k++) { this.fourAnchors[k].x += dx; this.fourAnchors[k].y += dy; }
    const activeCount = Math.max(40, Math.floor(this.count * this.activeRatio));
    for (let i = 0; i < activeCount; i++) { this.pos[i * 3] += dx; this.pos[i * 3 + 1] += dy; }
  }

  setPixelRatio(dpr) {
    this.pixelRatio = dpr;
    this.mat.uniforms.uPixelRatio.value = dpr;
    this.trailMat.uniforms.uPixelRatio.value = dpr;
    if (this.profile.isMobile) {
      this.mat.uniforms.uPointSize.value = dpr >= 1.5 ? 4.4 : 5.8;
      this.trailMat.uniforms.uPointSize.value = dpr >= 1.5 ? 3.4 : 4.4;
    } else {
      this.mat.uniforms.uPointSize.value = 6.2;
      this.trailMat.uniforms.uPointSize.value = 4.8;
    }
  }

  setRefZ(z) {
    if (this.mat.uniforms.uRefZ) this.mat.uniforms.uRefZ.value = z;
    if (this.trailMat.uniforms.uRefZ) this.trailMat.uniforms.uRefZ.value = z;
  }

  setActiveRatio(ratio) {
    const r = clamp01(ratio);
    this.activeRatio = r;
    const activeN = Math.max(40, Math.floor(this.count * r));
    this.geo.setDrawRange(0, activeN);
    const activeTrail = Math.max(30, Math.floor(this.trailStride * r));
    this.trailGeo.setDrawRange(0, activeTrail * this.trailEchoes);
  }

  /**
   * Reuses the EXACT canvas-sampled «طالٮ» particles from src/fonts.js (no second canvas!).
   */
  setTalabTarget(positions, srcCount, dotNormalized) {
    if (!positions || !srcCount) return;
    if (dotNormalized) {
      this.talabDotNorm.x = dotNormalized.x;
      this.talabDotNorm.y = dotNormalized.y;
    }
    this.talabScale = this.talabScale || (this.profile.isMobile ? 4.4 : 5.0);
    const activeCount = Math.max(40, Math.floor(this.count * this.activeRatio));
    for (let i = 0; i < activeCount; i++) {
      const si = Math.floor((i / this.count) * srcCount) * 3;
      this.talabTarget[i * 3] = positions[si];
      this.talabTarget[i * 3 + 1] = positions[si + 1];
      this.talabTarget[i * 3 + 2] = positions[si + 2] * 0.4;
    }
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused) {
      this.points.visible = false;
      this.trailPoints.visible = false;
      this.memLine.visible = false;
    }
  }

  setFinaleState(phase, anchors = null, finaleDone = false) {
    this.finalePhase = phase || 'idle';
    this.finaleDone = Boolean(finaleDone);
    if (anchors && anchors.length === 4) {
      for (let k = 0; k < 4; k++) {
        this.fourAnchors[k].x = anchors[k].x;
        this.fourAnchors[k].y = anchors[k].y;
      }
    }
  }

  triggerBurst() {
    this.triggerRipple(this.cx, this.cy);
    const reduced = this.profile.reducedMotion;
    const activeCount = Math.max(40, Math.floor(this.count * this.activeRatio));
    for (let i = 0; i < activeCount; i++) {
      const i3 = i * 3;
      const dx = this.pos[i3] - this.cx;
      const dy = this.pos[i3 + 1] - this.cy;
      const dist = Math.hypot(dx, dy) + 0.05;
      const nx = dx / dist;
      const ny = dy / dist;
      const impulse = reduced ? 2.4 : (9.5 + this.seeds[i] * 7.2);
      this.vel[i3] += nx * impulse;
      this.vel[i3 + 1] += ny * impulse;
      this.vel[i3 + 2] += (this.seeds[i] - 0.5) * (reduced ? 0.5 : 3.2);
    }
  }

  /**
   * Deterministically rebuilds swarm positions from canonical Scene 5 state
   * upon re-entering Scene 5 from either direction — zero stale burst velocity!
   */
  rebuildFromState({ finaleDone, anchors }) {
    this.finalePhase = 'idle';
    this.finaleDone = Boolean(finaleDone);
    this.farbooWeight = 0;
    this.agentWeight = 0;
    this.slowFactor = 0;
    this.fastFactor = 0;
    this.hesitate = 0;
    this.stillTime = 0;
    this.stillFactor = 0;
    this.pointerActive = false;
    this.pointerLinger = 0;
    this.smoothVx = 0;
    this.smoothVy = 0;
    this.smoothAx = 0;
    this.smoothAy = 0;
    this.memCount = 0;
    this.memHead = 0;
    this.ripples[0].age = 9.9;
    this.ripples[1].age = 9.9;
    if (anchors && anchors.length === 4) {
      for (let k = 0; k < 4; k++) {
        this.fourAnchors[k].x = anchors[k].x;
        this.fourAnchors[k].y = anchors[k].y;
      }
    }

    const activeCount = Math.max(40, Math.floor(this.count * this.activeRatio));
    for (let i = 0; i < activeCount; i++) {
      const i3 = i * 3;
      if (this.finaleDone) {
        const a = this.fourAnchors[i % 4];
        const ang = this.seeds[i] * Math.PI * 2;
        const r = 0.55 + ((i % 7) / 7) * 0.65;
        this.pos[i3] = a.x + Math.cos(ang) * r * 1.25;
        this.pos[i3 + 1] = a.y + Math.sin(ang) * r * 0.72;
        this.pos[i3 + 2] = (this.seeds[i] - 0.5) * 0.35;
      } else {
        this.pos[i3] = this.cx + this.ambientOffset[i3];
        this.pos[i3 + 1] = this.cy + this.ambientOffset[i3 + 1];
        this.pos[i3 + 2] = this.ambientOffset[i3 + 2];
      }
      this.vel[i3] = 0;
      this.vel[i3 + 1] = 0;
      this.vel[i3 + 2] = 0;
      this.speeds[i] = 0;
    }

    for (let e = 0; e < this.trailEchoes; e++) {
      for (let i = 0; i < this.trailStride; i++) {
        const hIdx = (e * this.trailStride + i) * 3;
        this._history[hIdx] = this.pos[i * 3];
        this._history[hIdx + 1] = this.pos[i * 3 + 1];
        this._history[hIdx + 2] = this.pos[i * 3 + 2];
      }
    }
    this.posAttr.needsUpdate = true;
    this.speedAttr.needsUpdate = true;
    this.trailPosAttr.needsUpdate = true;
    this.trailLifeAttr.needsUpdate = true;
  }

  setPointerWorld(x, y) {
    this.rawPtrX = x;
    this.rawPtrY = y;
    this.pointerActive = true;
    this.pointerLinger = 0;
  }

  lingerPointer(seconds = 1.8) {
    if (this.pointerActive) this.pointerLinger = seconds;
  }

  clearPointer() {
    this.pointerActive = false;
    this.pointerLinger = 0;
  }

  setProjectContext({ hoveredId, activeId, farbooAnchor, agentAnchor, constellationMode }) {
    this.hoveredProject = hoveredId || null;
    this.activeProject = activeId || null;
    if (farbooAnchor) {
      this.farbooAnchor.x = farbooAnchor.x;
      this.farbooAnchor.y = farbooAnchor.y;
    }
    if (agentAnchor) {
      this.agentAnchor.x = agentAnchor.x;
      this.agentAnchor.y = agentAnchor.y;
    }
    this.constellationTarget = constellationMode ? 1 : 0;

    // FarBoo growth: EVERY new approach stacks particles ONE STEP higher!
    const currentFarboo = this.hoveredProject === 'farboo' || this.activeProject === 'farboo';
    const prevFarboo = this._lastHoverId === 'farboo';
    if (currentFarboo && !prevFarboo) {
      this.farbooStep = this.farbooStep >= 6 ? 6 : this.farbooStep + 1;
    }
    this._lastHoverId = this.hoveredProject || this.activeProject || null;
  }

  triggerRipple(worldX, worldY) {
    const r = this.ripples[this._rippleSlot];
    r.x = worldX;
    r.y = worldY;
    r.age = 0.001;
    this._rippleSlot = (this._rippleSlot + 1) % 2;
    this.rippleCount++;
  }

  update(dt, time, opacity, collapse) {
    const visible = !this.paused && opacity > 0.01 && collapse < 0.99;
    this.points.visible = visible;
    this.trailPoints.visible = visible && !this.profile.reducedMotion;
    this.memLine.visible = visible && this.agentWeight > 0.12 && this.memCount > 3 && this.finalePhase === 'idle';

    if (!visible) return;

    const clampedDt = Math.min(dt, 0.033);
    const reduced = this.profile.reducedMotion;
    // Soften idle overview swarm slightly on mobile so Persian typography stays ultra-crisp
    const idleContrast = (this.profile.isMobile && this.finalePhase === 'idle' && !this.activeProject) ? 0.62 : 1.0;
    const effectiveOpacity = opacity * (1 - collapse * 0.95) * idleContrast;

    // Smooth pointer tracking & velocity kinematics (no jitter!)
    const ptrFollow = 1 - Math.exp(-clampedDt * (reduced ? 8 : 16));
    const goalX = this.pointerActive ? this.rawPtrX : this.cx;
    const goalY = this.pointerActive ? this.rawPtrY : this.cy;
    this.ptrX += (goalX - this.ptrX) * ptrFollow;
    this.ptrY += (goalY - this.ptrY) * ptrFollow;

    const instVx = (this.ptrX - this.prevPtrX) / Math.max(clampedDt, 0.004);
    const instVy = (this.ptrY - this.prevPtrY) / Math.max(clampedDt, 0.004);
    this.prevPtrX = this.ptrX;
    this.prevPtrY = this.ptrY;

    const velSmooth = 1 - Math.exp(-clampedDt * 12);
    this.prevVx = this.smoothVx;
    this.prevVy = this.smoothVy;
    this.smoothVx += (instVx - this.smoothVx) * velSmooth;
    this.smoothVy += (instVy - this.smoothVy) * velSmooth;

    const instAx = (this.smoothVx - this.prevVx) / Math.max(clampedDt, 0.008);
    const instAy = (this.smoothVy - this.prevVy) / Math.max(clampedDt, 0.008);
    const accSmooth = 1 - Math.exp(-clampedDt * 6);
    this.smoothAx += (Math.max(-25, Math.min(25, instAx)) - this.smoothAx) * accSmooth;
    this.smoothAy += (Math.max(-25, Math.min(25, instAy)) - this.smoothAy) * accSmooth;

    const speed = Math.hypot(this.smoothVx, this.smoothVy);
    this.pointerSpeed = speed;

    // Continuous smooth mode blending: slow -> orbit, fast -> burst+hesitate, still >= 1s -> rings+complete shape
    const rawFast = reduced ? 0 : smoothstep(3.2, 8.2, speed);
    const rawSlow = (this.pointerActive && speed > 0.14 && speed < 4.5) ? smoothstep(0.14, 0.65, speed) * (1 - rawFast * 0.85) : 0;

    if (speed < 0.55) {
      this.stillTime = Math.min(3.0, this.stillTime + clampedDt);
    } else {
      this.stillTime = Math.max(0, this.stillTime - clampedDt * 3.8);
    }
    const targetStill = smoothstep(0.68, 1.0, this.stillTime);

    const modeLerp = 1 - Math.exp(-clampedDt * 5.0);
    this.fastFactor += (rawFast - this.fastFactor) * (1 - Math.exp(-clampedDt * (rawFast > this.fastFactor ? 11.0 : 2.6)));
    this.slowFactor += (rawSlow - this.slowFactor) * modeLerp;
    this.stillFactor += (targetStill - this.stillFactor) * (1 - Math.exp(-clampedDt * 6.5));

    // Hesitant return lingers smoothly after any fast burst!
    if (rawFast > 0.35) {
      this.hesitate = Math.min(1.0, this.hesitate + clampedDt * 4.5);
    } else {
      this.hesitate = Math.max(0, this.hesitate - clampedDt * 0.92);
    }

    // Smooth project temperament weights (SAME particles flow seamlessly between shapes!)
    const fTarget = (this.hoveredProject === 'farboo' || this.activeProject === 'farboo') ? 1 : 0;
    const aTarget = (this.hoveredProject === 'personal-agent' || this.activeProject === 'personal-agent') ? 1 : 0;
    const wLerp = 1 - Math.exp(-clampedDt * 3.2);
    this.farbooWeight += (fTarget - this.farbooWeight) * wLerp;
    this.agentWeight += (aTarget - this.agentWeight) * wLerp;
    this.farbooGrowthAnim += (Math.max(1, this.farbooStep) - this.farbooGrowthAnim) * (1 - Math.exp(-clampedDt * 2.8));
    this.constellationDim += ((this.constellationTarget || 0) - this.constellationDim) * (1 - Math.exp(-clampedDt * 2.6));

    // Record visitor path memory buffer for Personal Agent prediction
    this.memAccum += clampedDt;
    if (this.pointerActive && this.memAccum >= 0.045) {
      this.memAccum = 0;
      const moveFromLast = this.memCount === 0 ? 1 : Math.hypot(
        this.ptrX - this.memX[(this.memHead - 1 + this.memCap) % this.memCap],
        this.ptrY - this.memY[(this.memHead - 1 + this.memCap) % this.memCap]
      );
      if (moveFromLast > 0.04 || this.memCount < 4) {
        this.memX[this.memHead] = this.ptrX;
        this.memY[this.memHead] = this.ptrY;
        this.memHead = (this.memHead + 1) % this.memCap;
        if (this.memCount < this.memCap) this.memCount++;
      }
    }

    // Predictive lead position ahead of the visitor's smoothed trajectory!
    const lookahead = clamp01(speed / 3.8) * 0.44;
    const targetPredX = this.ptrX + this.smoothVx * lookahead + this.smoothAx * 0.045 * lookahead;
    const targetPredY = this.ptrY + this.smoothVy * lookahead + this.smoothAy * 0.045 * lookahead;
    const predClampX = Math.max(this.cx - 6.8, Math.min(this.cx + 6.8, targetPredX));
    const predClampY = Math.max(this.cy - 4.0, Math.min(this.cy + 4.0, targetPredY));
    this.predictedX += (predClampX - this.predictedX) * (1 - Math.exp(-clampedDt * 12));
    this.predictedY += (predClampY - this.predictedY) * (1 - Math.exp(-clampedDt * 12));
    this.predictLead = Math.hypot(this.predictedX - this.ptrX, this.predictedY - this.ptrY);

    if (this.pointerActive && this.pointerLinger > 0) {
      this.pointerLinger -= clampedDt;
      if (this.pointerLinger <= 0) this.pointerActive = false;
    }

    // Update GPU ripple wave timers
    for (let r = 0; r < 2; r++) {
      if (this.ripples[r].age < 1.8) this.ripples[r].age += clampedDt;
    }

    // Blend force weights smoothly
    const vDirX = speed > 0.05 ? this.smoothVx / speed : 0;
    const vDirY = speed > 0.05 ? this.smoothVy / speed : 0;
    const baseDamp = Math.exp(-clampedDt * (reduced ? 7.5 : (2.6 + this.stillFactor * 5.6 + this.fastFactor * 0.4 - this.hesitate * 0.6)));
    const ringSpin = time * 0.28;
    const cSpin = Math.cos(ringSpin);
    const sSpin = Math.sin(ringSpin);
    const cRev = Math.cos(-ringSpin * 0.72);
    const sRev = Math.sin(-ringSpin * 0.72);

    const ambW = Math.max(0, 1 - this.farbooWeight - this.agentWeight);
    const fScale = this.activeProject === 'farboo' ? 1.15 : 0.92;
    const aScale = this.activeProject === 'personal-agent' ? 1.15 : 0.95;

    let sumCursorDist = 0;
    let sumPredDist = 0;
    let predCount = 0;

    const activeCount = Math.max(40, Math.floor(this.count * this.activeRatio));
    for (let i = 0; i < activeCount; i++) {
      const i3 = i * 3;
      const px = this.pos[i3];
      const py = this.pos[i3 + 1];
      const pz = this.pos[i3 + 2];
      let vx = this.vel[i3];
      let vy = this.vel[i3 + 1];
      let vz = this.vel[i3 + 2];

      const seed = this.seeds[i];
      const isScout = this.roles[i] > 0.5 && this.roles[i] < 1.5;

      // 1. Continuous blended base target across Ambient / Four-Project Settle / FarBoo / Personal Agent / Finale «طالب»!
      let tx = this.cx + this.ambientOffset[i3];
      let ty = this.cy + this.ambientOffset[i3 + 1];
      let tz = this.ambientOffset[i3 + 2];

      const fp = this.finalePhase;
      const inFinale = fp !== 'idle';

      if (fp === 'connect') {
        // Particles stream from the 4 questions straight inward along their connecting lines!
        const a = this.fourAnchors[i % 4];
        const pull = 0.65;
        tx = a.x + (this.cx - a.x) * pull + (seed - 0.5) * 0.45;
        ty = a.y + (this.cy - a.y) * pull + (seeded(i, 91) - 0.5) * 0.45;
        tz = 0.25;
      } else if (fp === 'form' || fp === 'hold') {
        // EXACT canvas-sampled «طالٮ» word completed by the #FFB547 dot under «ٮ»!
        tx = this.cx + this.talabTarget[i3] * this.talabScale;
        ty = this.cy - 0.08 + this.talabTarget[i3 + 1] * this.talabScale;
        tz = this.talabTarget[i3 + 2] * this.talabScale * 0.25;
      } else if (fp === 'burst') {
        // Hold target gently outward so the radial burst wave shines before settling back
        const angB = seed * Math.PI * 2;
        tx = this.cx + Math.cos(angB) * 5.2;
        ty = this.cy + Math.sin(angB) * 3.1;
        tz = (seed - 0.5) * 1.4;
      } else if (fp === 'settle' || (this.finaleDone && !this.hoveredProject && !this.activeProject)) {
        // Settle cleanly back into living orbital clusters around the 4 projects!
        const a = this.fourAnchors[i % 4];
        const ang = seed * Math.PI * 2 + time * 0.42 * (i % 2 === 0 ? 1 : -1);
        const r = 0.68 + ((i % 9) / 9) * 0.72;
        tx = a.x + Math.cos(ang) * r * 1.28;
        ty = a.y + Math.sin(ang) * r * 0.68;
        tz = (seed - 0.5) * 0.35;
      }

      if (!inFinale && (this.farbooWeight > 0.005 || this.agentWeight > 0.005)) {
        // FarBoo target: every approach stacks particles one step higher!
        const tier = this.farbooTier[i];
        const unlockedRatio = clamp01(this.farbooGrowthAnim - (tier - 1));
        const baseStepY = this.farbooTarget[i3 + 1];
        const foundationY = -1.02 + seed * 0.14;
        const ftx = this.farbooAnchor.x + this.farbooTarget[i3] * fScale;
        const fty = this.farbooAnchor.y + (foundationY + (baseStepY - foundationY) * unlockedRatio) * fScale;
        const ftz = this.farbooTarget[i3 + 2] + (tier <= Math.ceil(this.farbooGrowthAnim) ? 0.2 : -0.35);

        // Personal Agent target: neural triad, OR predictive scout cluster ahead of moving cursor!
        let atx = this.agentAnchor.x + this.agentTarget[i3] * aScale;
        let aty = this.agentAnchor.y + this.agentTarget[i3 + 1] * aScale;
        let atz = this.agentTarget[i3 + 2];
        if (isScout && speed > 0.22 && this.stillFactor < 0.72) {
          const scoutAng = seed * Math.PI * 2 + time * 1.9;
          const scoutR = 0.26 + (i % 7) * 0.075;
          atx = this.predictedX + Math.cos(scoutAng) * scoutR;
          aty = this.predictedY + Math.sin(scoutAng) * scoutR;
          atz = 0.35;
        }

        tx = tx * ambW + ftx * this.farbooWeight + atx * this.agentWeight;
        ty = ty * ambW + fty * this.farbooWeight + aty * this.agentWeight;
        tz = tz * ambW + ftz * this.farbooWeight + atz * this.agentWeight;
      }

      // 2. When still >= 1s (and NOT during «طالب» finale): settle into orderly concentric rings!
      //    If hovering FarBoo or Personal Agent, outer ring frames the completed project shape!
      const ringCenterX = (this.farbooWeight > 0.4)
        ? this.farbooAnchor.x
        : (this.agentWeight > 0.4 ? this.agentAnchor.x : (this.pointerActive ? this.ptrX : this.cx));
      const ringCenterY = (this.farbooWeight > 0.4)
        ? this.farbooAnchor.y
        : (this.agentWeight > 0.4 ? this.agentAnchor.y : (this.pointerActive ? this.ptrY : this.cy));

      const isOuterFrame = (i % 3 === 2) || (this.farbooWeight < 0.35 && this.agentWeight < 0.35);
      if (!inFinale && !this.finaleDone && this.stillFactor > 0.01 && isOuterFrame) {
        const ox = this.ringOffset[i3];
        const oy = this.ringOffset[i3 + 1];
        const useRev = (i % 3 === 1);
        const rx = useRev ? (ox * cRev - oy * sRev) : (ox * cSpin - oy * sSpin);
        const ry = useRev ? (ox * sRev + oy * cRev) : (ox * sSpin + oy * cSpin);
        const ringScale = (this.farbooWeight > 0.35 || this.agentWeight > 0.35) ? 1.18 : 1.0;
        const rtx = ringCenterX + rx * ringScale;
        const rty = ringCenterY + ry * ringScale;
        const rtz = this.ringOffset[i3 + 2];
        const rf = this.stillFactor * (ambW > 0.5 ? 0.94 : 0.76);
        tx = tx + (rtx - tx) * rf;
        ty = ty + (rty - ty) * rf;
        tz = tz + (rtz - tz) * rf;
      }

      // 3. Base damped spring attraction (extra crisp during finale «طالب» formation & hold!)
      let returnStiff = reduced ? 4.2 : (
        (3.4 + this.stillFactor * 14.5 + (this.farbooWeight + this.agentWeight) * 5.2) * (1 - this.hesitate * 0.58)
      );
      if (fp === 'connect') returnStiff = 6.2;
      else if (fp === 'form' || fp === 'hold') returnStiff = reduced ? 9.0 : 18.0;
      else if (fp === 'burst') returnStiff = 1.6;
      else if (fp === 'settle') returnStiff = 6.8;

      vx += (tx - px) * returnStiff * clampedDt;
      vy += (ty - py) * returnStiff * clampedDt;
      vz += (tz - pz) * (returnStiff * 0.85) * clampedDt;

      // 4. Slow pointer curiosity: approach & spring-orbit around cursor with strong soft comet trails!
      const dxC = this.ptrX - px;
      const dyC = this.ptrY - py;
      const distC = Math.hypot(dxC, dyC) + 0.001;
      sumCursorDist += distC;

      if (this.pointerActive && !reduced && !inFinale) {
        if (this.slowFactor > 0.01 && distC < 6.8) {
          const curStr = this.slowFactor * (1 - this.stillFactor * 0.82) * (0.58 + seed * 0.52);
          const falloff = 1 - smoothstep(1.1, 6.8, distC);
          const desiredOrbitR = 0.48 + seed * 0.72;
          const radialPull = (distC - desiredOrbitR) * 8.2;
          // Tangential swirl around cursor
          const nx = dxC / distC;
          const ny = dyC / distC;
          const dirSign = (i % 2 === 0) ? 1 : -1;
          vx += (nx * radialPull - ny * 6.4 * dirSign) * falloff * curStr * clampedDt;
          vy += (ny * radialPull + nx * 6.4 * dirSign) * falloff * curStr * clampedDt;
        }

        // Gentle short-range repulsion so particles never clump dead on top of cursor tip
        if (distC < 0.48) {
          const rep = (0.48 - distC) * 14.0 * (1 - this.stillFactor * 0.35);
          vx -= (dxC / distC) * rep * clampedDt;
          vy -= (dyC / distC) * rep * clampedDt;
        }

        // 5. Fast pointer burst: blast outward along movement direction!
        if (this.fastFactor > 0.01 && distC < 4.2) {
          const blast = this.fastFactor * (1 - smoothstep(0.6, 4.2, distC)) * (14.5 + seed * 9.5);
          // Cone combines movement direction + radial scatter away from cursor
          const scX = vDirX * 0.78 - (dxC / distC) * 0.48;
          const scY = vDirY * 0.78 - (dyC / distC) * 0.48;
          const scLen = Math.hypot(scX, scY) || 1;
          vx += (scX / scLen) * blast * clampedDt;
          vy += (scY / scLen) * blast * clampedDt;
          vz += (seed - 0.5) * blast * 0.25 * clampedDt;
        }
      }

      // Personal Agent predictive scout diagnostic measurement
      if (isScout) {
        sumPredDist += Math.hypot(this.predictedX - px, this.predictedY - py);
        predCount++;
      }

      // 6. Smooth divergence-free curl noise drift (zero jitter; silenced when still or during «طالب» hold!)
      if (!reduced && fp !== 'form' && fp !== 'hold' && this.stillFactor < 0.9) {
        curl2D(px * 0.8, py * 0.8, time, this._curl);
        const curlAmp = (0.65 + this.hesitate * 1.45) * (1 - this.stillFactor * 0.96);
        vx += this._curl.x * curlAmp * clampedDt;
        vy += this._curl.y * curlAmp * clampedDt;
      }

      // Collapse inward smoothly into Scene 6's solitary dot
      if (collapse > 0.01) {
        vx += (this.cx - px) * collapse * 16.0 * clampedDt;
        vy += (this.cy - py) * collapse * 16.0 * clampedDt;
      }

      // Damping + velocity clamp (mathematically guaranteed smooth, zero blow-up!)
      vx *= baseDamp;
      vy *= baseDamp;
      vz *= baseDamp;
      const spd = Math.hypot(vx, vy, vz);
      const maxSpd = reduced ? 3.5 : 13.5;
      if (spd > maxSpd) {
        const sc = maxSpd / spd;
        vx *= sc; vy *= sc; vz *= sc;
      }

      this.vel[i3] = vx;
      this.vel[i3 + 1] = vy;
      this.vel[i3 + 2] = vz;
      this.pos[i3] = px + vx * clampedDt;
      this.pos[i3 + 1] = py + vy * clampedDt;
      this.pos[i3 + 2] = pz + vz * clampedDt;
      this.speeds[i] = Math.min(1.4, spd * 0.16);
    }

    this._diagAvgCursor = sumCursorDist / Math.max(1, activeCount);
    this._diagAvgPred = predCount ? sumPredDist / predCount : 0;

    // Push & upload trailing history buffer ONLY when history steps (~30Hz -> saves 50% GPU upload overhead!)
    this._histAccum += clampedDt;
    const trailStep = this.profile.isMobile ? 0.036 : 0.028;
    if (this._histAccum >= trailStep || this._trailDirty) {
      this._histAccum = 0;
      this._trailDirty = false;
      const headOffset = this._histHead * this.trailStride * 3;
      const stride = Math.min(this.trailStride, activeCount);
      for (let i = 0; i < stride; i++) {
        this._history[headOffset + i * 3] = this.pos[i * 3];
        this._history[headOffset + i * 3 + 1] = this.pos[i * 3 + 1];
        this._history[headOffset + i * 3 + 2] = this.pos[i * 3 + 2];
      }
      this._histHead = (this._histHead + 1) % this.trailEchoes;

      // Write trail buffer oldest -> newest
      for (let e = 0; e < this.trailEchoes; e++) {
        const histSlot = (this._histHead + e) % this.trailEchoes;
        const life = (e + 1) / (this.trailEchoes + 1);
        const srcBase = histSlot * this.trailStride * 3;
        const dstBase = e * this.trailStride;
        for (let i = 0; i < stride; i++) {
          const di = (dstBase + i) * 3;
          this.trailPos[di] = this._history[srcBase + i * 3];
          this.trailPos[di + 1] = this._history[srcBase + i * 3 + 1];
          this.trailPos[di + 2] = this._history[srcBase + i * 3 + 2];
          this.trailLife[dstBase + i] = life * clamp01(this.speeds[i] * 1.45 + this.slowFactor * 0.55);
        }
      }
      this.trailPosAttr.needsUpdate = true;
      this.trailLifeAttr.needsUpdate = true;
    }

    // Update Personal Agent memory -> prediction ribbon line
    if (this.memLine.visible) {
      const oldest = (this.memHead - this.memCount + this.memCap) % this.memCap;
      for (let k = 0; k < this.memCap; k++) {
        let sx = this.ptrX, sy = this.ptrY;
        if (k < this.memCount) {
          const idx = (oldest + k) % this.memCap;
          sx = this.memX[idx];
          sy = this.memY[idx];
        }
        this.memVerts[k * 3] = sx;
        this.memVerts[k * 3 + 1] = sy;
        this.memVerts[k * 3 + 2] = 0.25;
      }
      // Final vertex shoots forward to Personal Agent's predicted future position!
      this.memVerts[this.memCap * 3] = this.predictedX;
      this.memVerts[this.memCap * 3 + 1] = this.predictedY;
      this.memVerts[this.memCap * 3 + 2] = 0.30;
      this.memPosAttr.needsUpdate = true;
      this.memMat.uniforms.uOpacity.value = effectiveOpacity * this.agentWeight * (0.48 + clamp01(speed / 3.5) * 0.35) * (1 - this.stillFactor * 0.55);
    }

    // Upload active GPU attributes & shader uniforms
    this.posAttr.needsUpdate = true;
    this.speedAttr.needsUpdate = true;

    this.mat.uniforms.uTime.value = time;
    this.mat.uniforms.uOpacity.value = effectiveOpacity;
    this.mat.uniforms.uStillFactor.value = (this.finalePhase === 'form' || this.finalePhase === 'hold') ? Math.max(this.stillFactor, 0.95) : this.stillFactor;
    this.mat.uniforms.uFastFactor.value = this.fastFactor;
    this.mat.uniforms.uAgentWeight.value = this.agentWeight;
    this.mat.uniforms.uRipple0Origin.value.set(this.ripples[0].x, this.ripples[0].y);
    this.mat.uniforms.uRipple0Age.value = this.ripples[0].age;
    this.mat.uniforms.uRipple1Origin.value.set(this.ripples[1].x, this.ripples[1].y);
    this.mat.uniforms.uRipple1Age.value = this.ripples[1].age;

    this.trailMat.uniforms.uOpacity.value = effectiveOpacity;
  }

  getDiagnostics() {
    return {
      count: this.count,
      activeRatio: this.activeRatio,
      activeCount: Math.floor(this.count * this.activeRatio),
      pointerSpeed: +this.pointerSpeed.toFixed(2),
      slowFactor: +this.slowFactor.toFixed(3),
      fastFactor: +this.fastFactor.toFixed(3),
      hesitate: +this.hesitate.toFixed(3),
      stillTime: +this.stillTime.toFixed(2),
      stillFactor: +this.stillFactor.toFixed(3),
      hoveredProject: this.hoveredProject,
      farbooStep: this.farbooStep,
      farbooWeight: +this.farbooWeight.toFixed(3),
      agentWeight: +this.agentWeight.toFixed(3),
      rippleCount: this.rippleCount,
      predictLead: +this.predictLead.toFixed(2),
      avgDistToCursor: +this._diagAvgCursor.toFixed(2),
      avgDistToPredicted: +this._diagAvgPred.toFixed(2),
      memSamples: this.memCount,
    };
  }
}
