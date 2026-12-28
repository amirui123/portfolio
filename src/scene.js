// Lightweight single-pass Three.js WebGL stage (ZERO EffectComposer / ZERO UnrealBloomPass).
// Hosts the entire continuous journey:
//   Scenes 1–2: ignition -> «طالٮ» -> pointer drag -> drop
//   Scene 3:    dot dive -> pan right -> AI / Code / Invent morph
//   Scene 4:    vertical camera fall -> loose words snap into hairline grid
//   Scene 5:    pan left + pull out -> "Every project is a question" (deep space + #FFB547 dot + «طالب» constellation)
//   Scene 6:    everything collapses into the calm solitary dot

import * as THREE from 'three';
import { COLORS, getSceneCoords } from './config.js';
import { buildAIShape, buildCodeShape, buildInventShape } from './shapes.js';
import { IntelligentSwarm } from './swarm.js';
import {
  BACKGROUND_FLOOD_VERT,
  BACKGROUND_FLOOD_FRAG,
  WORD_PARTICLES_VERT,
  WORD_PARTICLES_FRAG,
  DUST_VERT,
  DUST_FRAG,
  SHOCKWAVE_VERT,
  SHOCKWAVE_FRAG,
  HERO_POINT_VERT,
  HERO_POINT_FRAG,
  TRAIL_VERT,
  TRAIL_FRAG,
} from './shaders.js';

function hexToSRGBVec3(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export class PortfolioStage {
  constructor(canvas, profile) {
    this.canvas = canvas;
    this.profile = profile;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, profile.dprCap);

    this.qualityTier = 0; // Full sharpness & full density by default on mobile AND desktop!
    this._warmupElapsed = 0;
    this._slowWindows = 0;

    this.state = {
      time: 0,
      frozen: false,
      wordForm: 0,
      flood: 0,
      bgCenterBias: 0,
      shockProgress: 0,
      shockActive: 0,
      shockParticleTime: 0,
      impactFlash: 0,
      hoverBreath: 0,
      dustReveal: 0,
      pointIntensity: 0.96,
      pointPulse: 0,
      pointScaleCore: 0.95,
      pointStreak: 0.16,
      loaderSpin: 0,
      loaderAmt: 1.0,
      pointSizeWorld: 1.25,
      sunBoost: 0, // 0 = normal dot size, 1 = solar star in Scene 5
      trailAlpha: 1.0,
      cameraZ: 6.4,
      cameraX: 0,
      cameraY: 0,
      lookX: 0,
      lookY: 0,
      lookZ: 0,
      parallaxX: 0,
      parallaxY: 0,
      scrollDrift: 0,
      sculptMix: 0,
      morphPhase: 0,
      fallScatter: 0,
      gridHorizonAlpha: 0,
      // Scene 5 "Every project is a question" controls
      s5Opacity: 0,
      s5Collapse: 0, // 0 = full constellation/questions, 1 = collapsed into the #FFB547 dot
      s5Constellation: 0, // 0 = hidden, 1 = particle «طالٮ» formed after all 4 questions explored
    };

    this.pointWorld = new THREE.Vector3(0, 0, 0.25);
    this.wordGroupPos = new THREE.Vector3(0, -0.14, 0);
    this.dotWorldTarget = new THREE.Vector3(0, 0, 0.2);
    this.restPointWorld = new THREE.Vector3(0.95, -0.95, 0.28);
    this.wordScale = 4.0;
    this.s5ConstellationScale = 4.8;
    this.sculptScale = 1.45;
    this.wordData = null;

    // Pre-allocated scratch math
    this._tmpVec = new THREE.Vector3();
    this._tmpDir = new THREE.Vector3();
    this._drawingBuf = new THREE.Vector2();
    this._trailCursor = 0;

    this._fpsFrames = 0;
    this._fpsElapsed = 0;
    this.fps = 60;
    this.avgFrameMs = 16.6;

    this._initRenderer();
    this._initScene();
    this._resize();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
      depth: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.getDrawingBufferSize(this._drawingBuf);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, this.width / this.height, 0.1, 80);
    this.camera.position.set(0, 0, this.state.cameraZ);

    const whiteVec = hexToSRGBVec3(COLORS.white);
    const blueVec = hexToSRGBVec3(COLORS.blue);
    const pointVec = hexToSRGBVec3(COLORS.point);
    const amberDeepVec = hexToSRGBVec3('#D97706');
    const coreWarmVec = hexToSRGBVec3('#FFD884');

    // 1. Clip-space fullscreen background shader (never clips during pans/dives!)
    this.bgMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFlood: { value: 0 },
        uCenterBias: { value: 0 },
        uOriginUv: { value: new THREE.Vector2(0.5, 0.5) },
        uResolution: { value: new THREE.Vector2(this._drawingBuf.x, this._drawingBuf.y) },
        uAspect: { value: this.width / this.height },
        uBlue: { value: blueVec },
        uWhite: { value: whiteVec },
        uGrain: { value: this.profile.isMobile ? 0.022 : 0.018 },
        uHighQuality: { value: this.qualityTier === 0 ? 1.0 : 0.0 },
      },
      vertexShader: BACKGROUND_FLOOD_VERT,
      fragmentShader: BACKGROUND_FLOOD_FRAG,
      depthWrite: false,
      depthTest: false,
    });
    this.bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bgMat);
    this.bgMesh.renderOrder = 0;
    this.bgMesh.frustumCulled = false;
    this.scene.add(this.bgMesh);

    // 2. Depth dust spanning Scenes 1–6 (vertical bands on mobile, horizontal+vertical on desktop)
    const coords = getSceneCoords(this.profile.isMobile);
    const dCount = this.profile.dustParticles;
    const dPos = new Float32Array(dCount * 3);
    const dSeeds = new Float32Array(dCount);
    const dSizes = new Float32Array(dCount);
    for (let i = 0; i < dCount; i++) {
      const band = i % 4;
      if (band === 0) {
        dPos[i * 3] = (Math.random() - 0.5) * 18;
        dPos[i * 3 + 1] = (Math.random() - 0.5) * 11;
      } else if (band === 1) {
        dPos[i * 3] = coords.s3x + (Math.random() - 0.5) * 18;
        dPos[i * 3 + 1] = coords.s3y + (Math.random() - 0.5) * 11;
      } else if (band === 2) {
        dPos[i * 3] = coords.s4x + (Math.random() - 0.5) * 16;
        dPos[i * 3 + 1] = coords.s4y + (Math.random() - 0.25) * 18;
      } else {
        dPos[i * 3] = coords.s5x + (Math.random() - 0.5) * 26;
        dPos[i * 3 + 1] = coords.s5y + (Math.random() - 0.5) * 18;
      }
      dPos[i * 3 + 2] = -9.0 + Math.random() * 10.5;
      dSeeds[i] = Math.random();
      dSizes[i] = 1.2 + Math.pow(Math.random(), 2.1) * 2.8;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    this.dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeeds, 1));
    this.dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dSizes, 1));
    this.dustMaxCount = dCount;

    this.dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
        uReveal: { value: 0 },
        uFlood: { value: 0 },
        uWhite: { value: whiteVec },
        uBlue: { value: blueVec },
      },
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.renderOrder = 2;
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);

    // 3. Faint architectural 3D grid lines for Scene 4 fall/hold
    const lineVerts = [];
    const gy = coords.s4y;
    const gx = coords.s4x;
    for (let i = -6; i <= 6; i++) {
      lineVerts.push(gx + i * 1.4, gy + 7.5, -2.5, gx + i * 1.4, gy - 4.5, -2.5);
    }
    for (let j = -3; j <= 5; j++) {
      lineVerts.push(gx - 8.4, gy + j * 1.5, -2.5, gx + 8.4, gy + j * 1.5, -2.5);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
    this.gridMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(COLORS.blue),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.gridLines = new THREE.LineSegments(gridGeo, this.gridMat);
    this.gridLines.renderOrder = 1;
    this.gridLines.visible = false;
    this.scene.add(this.gridLines);
    this.coords = coords;
    this._initGridOrigin = { x: coords.s4x, y: coords.s4y };

    // 4. Scene 5 intelligent living particle swarm (reuses exact sRGB palette & ShaderMaterial;
    //    ONE continuous swarm for FarBoo, Personal Agent, ambient reactivity, AND «طالب» finale).
    this.swarm = new IntelligentSwarm(this.scene, this.profile, this.pixelRatio);
    this.scene5Paused = true;
    this.swarm.setPaused(true);

    // 5. Shockwave plane
    this.shockMat = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uActive: { value: 0 },
        uBlue: { value: blueVec },
        uWhite: { value: whiteVec },
      },
      vertexShader: SHOCKWAVE_VERT,
      fragmentShader: SHOCKWAVE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.shockMesh = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), this.shockMat);
    this.shockMesh.position.set(0, 0, -0.05);
    this.shockMesh.renderOrder = 5;
    this.scene.add(this.shockMesh);

    // 6. Fading warm trail behind the hero point
    const tCount = this.profile.trailLength;
    this._trailPositions = new Float32Array(tCount * 3);
    this._trailLives = new Float32Array(tCount);
    this._trailData = Array.from({ length: tCount }, () => ({ x: 0, y: 0, z: 0.2, life: 0 }));

    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this._trailPositions, 3));
    this.trailGeo.setAttribute('aLife', new THREE.BufferAttribute(this._trailLives, 1));

    this.trailMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: this.pixelRatio },
        uPointSize: { value: this.profile.isMobile ? 17 : 19 },
        uPointColor: { value: pointVec },
        uGlobalAlpha: { value: 1.0 },
      },
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.trailPoints = new THREE.Points(this.trailGeo, this.trailMat);
    this.trailPoints.renderOrder = 15;
    this.trailPoints.frustumCulled = false;
    this.scene.add(this.trailPoints);

    // 7. Hero Point / Scene 5 Sun (#FFB547 strictly here!)
    this.heroMat = new THREE.ShaderMaterial({
      uniforms: {
        uIntensity: { value: 0.96 },
        uPulse: { value: 0 },
        uLoaderSpin: { value: 0 },
        uLoaderAmt: { value: 1.0 },
        uScaleCore: { value: 0.95 },
        uStreak: { value: 0.16 },
        uPointColor: { value: pointVec },
        uAmberDeep: { value: amberDeepVec },
        uCoreWarm: { value: coreWarmVec },
      },
      vertexShader: HERO_POINT_VERT,
      fragmentShader: HERO_POINT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.heroMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.heroMat);
    this.heroMesh.position.copy(this.pointWorld);
    this.heroMesh.renderOrder = 25;
    this.scene.add(this.heroMesh);
  }

  setWordParticles(data) {
    this.wordData = data;
    if (this.wordPoints) {
      this.scene.remove(this.wordPoints);
      this.wordPoints.geometry.dispose();
      this.wordMat.dispose();
    }

    const aiArr = buildAIShape(data.count);
    const codeArr = buildCodeShape(data.count);
    const inventArr = buildInventShape(data.count);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(data.scatter, 3));
    geo.setAttribute('aShapeAI', new THREE.BufferAttribute(aiArr, 3));
    geo.setAttribute('aShapeCode', new THREE.BufferAttribute(codeArr, 3));
    geo.setAttribute('aShapeInvent', new THREE.BufferAttribute(inventArr, 3));
    geo.setAttribute('aEdge', new THREE.BufferAttribute(data.edgeAttr, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(data.seeds, 1));
    this.wordMaxCount = data.count;

    const whiteVec = hexToSRGBVec3(COLORS.white);
    const blueVec = hexToSRGBVec3(COLORS.blue);

    this.wordMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uForm: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
        uWordScale: { value: this.wordScale },
        uSculptScale: { value: this.sculptScale },
        uPointBase: { value: this.profile.isMobile ? (this.pixelRatio >= 1.5 ? 4.4 : 5.6) : 6.1 },
        uFlood: { value: 0 },
        uDotLocal: { value: new THREE.Vector2(0, 0) },
        uImpactFlash: { value: 0 },
        uShockTime: { value: 0 },
        uHoverBreath: { value: 0 },
        uSculptMix: { value: 0 },
        uMorphPhase: { value: 0 },
        uFallScatter: { value: 0 },
        uWhite: { value: whiteVec },
        uBlue: { value: blueVec },
      },
      vertexShader: WORD_PARTICLES_VERT,
      fragmentShader: WORD_PARTICLES_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.wordPoints = new THREE.Points(geo, this.wordMat);
    this.wordPoints.position.copy(this.wordGroupPos);
    this.wordPoints.renderOrder = 10;
    this.wordPoints.frustumCulled = false;
    this.scene.add(this.wordPoints);

    this._updateWordLayout();
    this._applyQualityTier();
    if (this.swarm) {
      this.swarm.setTalabTarget(data.positions, data.count, data.dotNormalized);
    }
  }

  setScene5Paused(paused) {
    this.scene5Paused = paused;
    if (this.swarm) this.swarm.setPaused(paused);
  }

  _applyQualityTier() {
    if (this.profile.isMobile) {
      // Mobile: NEVER lower pixelRatio first! Keep min(devicePixelRatio, 2) sharp;
      // reduce particle counts ONLY if sustained FPS stays < 45.
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2.0);
      if (this.qualityTier === 0) {
        this.bgMat.uniforms.uHighQuality.value = 1.0;
        this.dustGeo.setDrawRange(0, this.dustMaxCount);
        if (this.wordPoints) this.wordPoints.geometry.setDrawRange(0, this.wordMaxCount);
        if (this.swarm) this.swarm.setActiveRatio(1.0);
      } else if (this.qualityTier === 1) {
        this.bgMat.uniforms.uHighQuality.value = 1.0;
        this.dustGeo.setDrawRange(0, Math.floor(this.dustMaxCount * 0.65));
        if (this.wordPoints) this.wordPoints.geometry.setDrawRange(0, Math.floor(this.wordMaxCount * 0.78));
        if (this.swarm) this.swarm.setActiveRatio(0.75);
      } else {
        this.bgMat.uniforms.uHighQuality.value = 0.0;
        this.dustGeo.setDrawRange(0, Math.floor(this.dustMaxCount * 0.40));
        if (this.wordPoints) this.wordPoints.geometry.setDrawRange(0, Math.floor(this.wordMaxCount * 0.58));
        if (this.swarm) this.swarm.setActiveRatio(0.55);
      }
    } else if (this.qualityTier === 0) {
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.profile.dprCap);
      this.bgMat.uniforms.uHighQuality.value = 1.0;
      this.dustGeo.setDrawRange(0, this.dustMaxCount);
      if (this.wordPoints) this.wordPoints.geometry.setDrawRange(0, this.wordMaxCount);
    } else if (this.qualityTier === 1) {
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.0);
      this.bgMat.uniforms.uHighQuality.value = 0.0;
      this.dustGeo.setDrawRange(0, Math.floor(this.dustMaxCount * 0.6));
      if (this.wordPoints) this.wordPoints.geometry.setDrawRange(0, this.wordMaxCount);
    } else {
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 0.85);
      this.bgMat.uniforms.uHighQuality.value = 0.0;
      this.dustGeo.setDrawRange(0, Math.floor(this.dustMaxCount * 0.35));
      if (this.wordPoints) this.wordPoints.geometry.setDrawRange(0, Math.floor(this.wordMaxCount * 0.72));
    }

    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.getDrawingBufferSize(this._drawingBuf);
    this.bgMat.uniforms.uResolution.value.copy(this._drawingBuf);
    this.bgMat.uniforms.uGrain.value = this.profile.isMobile ? 0.022 : 0.018;
    this.dustMat.uniforms.uPixelRatio.value = this.pixelRatio;
    this.trailMat.uniforms.uPixelRatio.value = this.pixelRatio;
    if (this.wordMat) {
      this.wordMat.uniforms.uPixelRatio.value = this.pixelRatio;
      this.wordMat.uniforms.uPointBase.value = this.profile.isMobile ? (this.pixelRatio >= 1.5 ? 4.4 : 5.6) : 6.1;
    }
    if (this.swarm) {
      this.swarm.setCenter(getSceneCoords(this.profile.isMobile).s5x, getSceneCoords(this.profile.isMobile).s5y);
      this.swarm.setPixelRatio(this.pixelRatio);
      this.swarm.setRefZ(this.profile.isMobile ? 14.2 : 11.2);
      this.swarm.talabScale = this.s5ConstellationScale;
    }
  }

  _updateWordLayout() {
    if (!this.wordData) return;

    const vH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * 6.4;
    const vW = vH * (this.width / this.height);
    const vH5 = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * (this.profile.isMobile ? 14.2 : 11.2);
    const vW5 = vH5 * (this.width / this.height);

    const targetFrac = this.profile.isMobile ? 0.89 : Math.min(0.45, 5.0 / vW);
    this.wordScale = this.profile.isMobile ? Math.min(vW * 0.89, 3.6) : Math.min(vW * targetFrac, 4.3);
    this.s5ConstellationScale = this.profile.isMobile ? Math.min(vW5 * 0.84, 5.2) : 5.0;
    this.sculptScale = this.profile.isMobile
      ? Math.min(vW * 0.36, 1.24)
      : Math.min(vH * 0.27, 1.48);
    if (this.swarm) this.swarm.talabScale = this.s5ConstellationScale;

    const yOffset = this.profile.isMobile ? 0.04 : -0.14;
    this.wordGroupPos.set(0, yOffset, 0);
    if (this.wordPoints) {
      if (this.state.scrollDrift < 0.01) {
        this.wordPoints.position.copy(this.wordGroupPos);
      }
      this.wordMat.uniforms.uWordScale.value = this.wordScale;
      this.wordMat.uniforms.uSculptScale.value = this.sculptScale;
    }

    const dx = this.wordData.dotNormalized.x * this.wordScale;
    const dy = this.wordData.dotNormalized.y * this.wordScale;
    this.dotWorldTarget.set(this.wordGroupPos.x + dx, this.wordGroupPos.y + dy, 0.2);

    if (this.wordMat) {
      this.wordMat.uniforms.uDotLocal.value.set(dx, dy);
    }

    const exactDotDiam = Math.max(0.14, this.wordData.dotNormalized.radiusNorm * 2 * this.wordScale);
    this.state.pointSizeWorld = Math.max(1.35, exactDotDiam / 0.072);

    const rx = this.dotWorldTarget.x + (this.profile.isMobile ? 0.65 : 1.15);
    const ry = this.dotWorldTarget.y - (this.profile.isMobile ? 1.02 : 0.92);
    this.restPointWorld.set(
      THREE.MathUtils.clamp(rx, -vW * 0.34, vW * 0.34),
      THREE.MathUtils.clamp(ry, -vH * 0.28, vH * 0.24),
      0.28
    );
  }

  getS5ConstellationDotPos(out) {
    const c = getSceneCoords(this.profile.isMobile);
    if (!this.wordData) return out.set(c.s5x, c.s5y - 0.5, 0.2);
    const cx = c.s5x + this.wordData.dotNormalized.x * this.s5ConstellationScale;
    const cy = c.s5y - 0.08 + this.wordData.dotNormalized.y * this.s5ConstellationScale;
    return out.set(cx, cy, 0.2);
  }

  worldToScreen(vec3, out) {
    this._tmpVec.copy(vec3).project(this.camera);
    out.x = (this._tmpVec.x * 0.5 + 0.5) * this.width;
    out.y = (-this._tmpVec.y * 0.5 + 0.5) * this.height;
    return out;
  }

  screenToWorld(sx, sy, targetZ, out) {
    const ndcX = (sx / this.width) * 2 - 1;
    const ndcY = -(sy / this.height) * 2 + 1;
    this._tmpVec.set(ndcX, ndcY, 0.5).unproject(this.camera);
    this._tmpDir.copy(this._tmpVec).sub(this.camera.position).normalize();
    const t = (targetZ - this.camera.position.z) / this._tmpDir.z;
    out.copy(this.camera.position).addScaledVector(this._tmpDir, t);
    return out;
  }

  pushTrailPoint(x, y, z, strength = 1.0) {
    const p = this._trailData[this._trailCursor];
    p.x = x;
    p.y = y;
    p.z = z;
    p.life = strength;
    this._trailCursor = (this._trailCursor + 1) % this._trailData.length;
  }

  clearTrail() {
    for (let i = 0; i < this._trailData.length; i++) {
      this._trailData[i].life = 0;
    }
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const nextMobile = this.width < 768 || window.matchMedia('(pointer: coarse)').matches;
    const changedMode = nextMobile !== this.profile.isMobile;
    this.profile.isMobile = nextMobile;
    this.coords = getSceneCoords(nextMobile);
    if (changedMode && this.gridLines && this._initGridOrigin) {
      this.gridLines.position.set(
        this.coords.s4x - this._initGridOrigin.x,
        this.coords.s4y - this._initGridOrigin.y,
        0
      );
    }
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this._resize();
  }

  _resize() {
    this.bgMat.uniforms.uAspect.value = this.width / this.height;
    this._applyQualityTier();
    this._updateWordLayout();
  }

  render(dt) {
    this._warmupElapsed += dt;
    this._fpsFrames++;
    this._fpsElapsed += dt;
    if (this._fpsElapsed >= 0.45) {
      this.fps = Math.round(this._fpsFrames / this._fpsElapsed);
      this.avgFrameMs = +(this._fpsElapsed * 1000 / this._fpsFrames).toFixed(2);
      this._fpsFrames = 0;
      this._fpsElapsed = 0;

      if (this._warmupElapsed > 2.2 && this.qualityTier < 2) {
        if (this.fps < (this.profile.isMobile ? 45 : 44)) {
          this._slowWindows++;
          if (this._slowWindows >= 2) {
            this.qualityTier++;
            this._slowWindows = 0;
            this._applyQualityTier();
          }
        } else {
          this._slowWindows = 0;
        }
      }
    }

    if (!this.state.frozen) {
      this.state.time += dt;
      const decay = dt * 2.35;
      for (let i = 0; i < this._trailData.length; i++) {
        const p = this._trailData[i];
        if (p.life > 0) p.life = Math.max(0, p.life - decay);
      }
    }

    for (let i = 0; i < this._trailData.length; i++) {
      const p = this._trailData[i];
      this._trailPositions[i * 3] = p.x;
      this._trailPositions[i * 3 + 1] = p.y;
      this._trailPositions[i * 3 + 2] = p.z - 0.04;
      this._trailLives[i] = p.life;
    }
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailGeo.attributes.aLife.needsUpdate = true;
    this.trailMat.uniforms.uGlobalAlpha.value = this.state.trailAlpha;

    const camX = this.state.cameraX + this.state.parallaxX;
    const camY = this.state.cameraY + this.state.parallaxY;
    const camZ = this.state.cameraZ;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(
      this.state.lookX + this.state.parallaxX * 0.08,
      this.state.lookY + this.state.parallaxY * 0.08,
      this.state.lookZ
    );

    // Hero point / Scene 5 sun scale transition
    const sunSize = this.state.pointSizeWorld * (1 + this.state.sunBoost * 3.8);
    this.heroMesh.scale.set(sunSize, sunSize, 1);
    this.heroMesh.position.copy(this.pointWorld);
    this.heroMat.uniforms.uIntensity.value = this.state.pointIntensity;
    this.heroMat.uniforms.uPulse.value = this.state.pointPulse;
    this.heroMat.uniforms.uLoaderSpin.value = this.state.loaderSpin;
    this.heroMat.uniforms.uLoaderAmt.value = this.state.loaderAmt;
    this.heroMat.uniforms.uScaleCore.value = this.state.pointScaleCore;
    this.heroMat.uniforms.uStreak.value = this.state.pointStreak;

    // Background uniforms
    this._tmpVec.copy(this.pointWorld).project(this.camera);
    this.bgMat.uniforms.uOriginUv.value.set(
      THREE.MathUtils.clamp(this._tmpVec.x * 0.5 + 0.5, 0, 1),
      THREE.MathUtils.clamp(this._tmpVec.y * 0.5 + 0.5, 0, 1)
    );
    this.bgMat.uniforms.uCenterBias.value = this.state.bgCenterBias;
    this.bgMat.uniforms.uTime.value = this.state.time;
    this.bgMat.uniforms.uFlood.value = this.state.flood;

    this.shockMesh.position.set(this.dotWorldTarget.x, this.dotWorldTarget.y, -0.05);
    this.shockMat.uniforms.uProgress.value = this.state.shockProgress;
    this.shockMat.uniforms.uActive.value = this.state.shockActive;

    this.dustMat.uniforms.uTime.value = this.state.time;
    this.dustMat.uniforms.uReveal.value = this.state.dustReveal;
    this.dustMat.uniforms.uFlood.value = this.state.flood;

    // Scene 4 architectural grid rails
    const gridA = this.state.gridHorizonAlpha;
    this.gridLines.visible = gridA > 0.005;
    if (this.gridLines.visible) this.gridMat.opacity = gridA;

    // Word particles: Scenes 1–4 untouched, OR reused in Scene 5 constellation reward («طالٮ» + gold dot = «طالب»)
    if (this.wordPoints) {
      const showConstellation = this.state.s5Constellation > 0.01 && this.state.s5Collapse < 0.99;
      this.wordPoints.visible = this.state.fallScatter < 0.99 || showConstellation;
      if (showConstellation) {
        this.wordPoints.position.set(this.coords.s5x, this.coords.s5y - 0.08, 0);
        this.wordMat.uniforms.uTime.value = this.state.time;
        this.wordMat.uniforms.uForm.value = this.state.s5Constellation;
        this.wordMat.uniforms.uWordScale.value = this.s5ConstellationScale;
        if (this.wordData) {
          this.wordMat.uniforms.uDotLocal.value.set(
            this.wordData.dotNormalized.x * this.s5ConstellationScale,
            this.wordData.dotNormalized.y * this.s5ConstellationScale
          );
        }
        this.wordMat.uniforms.uFlood.value = 0.85 * this.state.s5Constellation * (1 - this.state.s5Collapse);
        this.wordMat.uniforms.uImpactFlash.value = 0;
        this.wordMat.uniforms.uShockTime.value = 0;
        this.wordMat.uniforms.uHoverBreath.value = 0.85 * this.state.s5Constellation;
        this.wordMat.uniforms.uSculptMix.value = 0;
        this.wordMat.uniforms.uMorphPhase.value = 0;
        this.wordMat.uniforms.uFallScatter.value = this.state.s5Collapse;
      } else if (this.wordPoints.visible) {
        if (this.state.scrollDrift < 0.01) {
          this.wordPoints.position.copy(this.wordGroupPos);
        }
        this.wordMat.uniforms.uWordScale.value = this.wordScale;
        if (this.wordData) {
          this.wordMat.uniforms.uDotLocal.value.set(
            this.wordData.dotNormalized.x * this.wordScale,
            this.wordData.dotNormalized.y * this.wordScale
          );
        }
        this.wordMat.uniforms.uTime.value = this.state.time;
        this.wordMat.uniforms.uForm.value = this.state.wordForm;
        this.wordMat.uniforms.uFlood.value = this.state.flood;
        this.wordMat.uniforms.uImpactFlash.value = this.state.impactFlash;
        this.wordMat.uniforms.uShockTime.value = this.state.shockParticleTime;
        this.wordMat.uniforms.uHoverBreath.value = this.state.hoverBreath;
        this.wordMat.uniforms.uSculptMix.value = this.state.sculptMix;
        this.wordMat.uniforms.uMorphPhase.value = this.state.morphPhase;
        this.wordMat.uniforms.uFallScatter.value = this.state.fallScatter;
      }
    }

    if (this.swarm && !this.scene5Paused) {
      this.swarm.update(dt, this.state.time, this.state.s5Opacity, this.state.s5Collapse);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
