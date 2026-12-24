// Lightweight single-pass Three.js WebGL stage (ZERO EffectComposer / ZERO UnrealBloomPass).
// Hosts the entire continuous journey:
//   Scenes 1–2: ignition -> «طالٮ» -> pointer drag -> drop
//   Scene 3:    dot dive -> pan right -> AI / Code / Invent morph
//   Scene 4:    vertical camera fall -> loose words snap into hairline grid
//   Scene 5:    pan left + pull far out -> #FFB547 sun + 4 orbiting Fresnel glass spheres
//   Scene 6:    everything collapses into the calm solitary dot

import * as THREE from 'three';
import { COLORS, WORLD, PROJECTS } from './config.js';
import { buildAIShape, buildCodeShape, buildInventShape, buildProjectMotif } from './shapes.js';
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
  GLASS_SPHERE_VERT,
  GLASS_SPHERE_FRAG,
  MOTIF_PARTICLES_VERT,
  MOTIF_PARTICLES_FRAG,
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

    this.qualityTier = profile.isMobile ? 1 : 0;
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
      // Scene 5 solar system controls
      s5Opacity: 0,
      s5Collapse: 0, // 0 = full orbits, 1 = collapsed into the #FFB547 dot
      orbitTime: 0,
      orbitSpeedTarget: 1.0,
      orbitSpeedCurrent: 1.0,
      focusedProjectId: null,
    };

    this.pointWorld = new THREE.Vector3(0, 0, 0.25);
    this.wordGroupPos = new THREE.Vector3(0, -0.14, 0);
    this.dotWorldTarget = new THREE.Vector3(0, 0, 0.2);
    this.restPointWorld = new THREE.Vector3(0.95, -0.95, 0.28);
    this.wordScale = 4.0;
    this.sculptScale = 1.45;
    this.orbitScale = profile.isMobile ? 0.42 : 1.0;
    this.wordData = null;
    this.planets = [];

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
        uGrain: { value: this.profile.isMobile ? 0.014 : 0.018 },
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

    // 2. Depth dust spanning Scenes 1–6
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
        dPos[i * 3] = WORLD.s3CenterX + (Math.random() - 0.5) * 18;
        dPos[i * 3 + 1] = (Math.random() - 0.5) * 11;
      } else if (band === 2) {
        dPos[i * 3] = WORLD.s3CenterX + (Math.random() - 0.5) * 16;
        dPos[i * 3 + 1] = WORLD.s4CenterY + (Math.random() - 0.25) * 18;
      } else {
        dPos[i * 3] = WORLD.s5CenterX + (Math.random() - 0.5) * 26;
        dPos[i * 3 + 1] = WORLD.s5CenterY + (Math.random() - 0.5) * 18;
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
    const gy = WORLD.s4CenterY;
    const gx = WORLD.s3CenterX;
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

    // 4. Scene 5 Solar System: 4 elliptical orbital hairline rings + 4 Fresnel glass spheres with unique particle motifs!
    this.s5Group = new THREE.Group();
    this.s5Group.position.set(WORLD.s5CenterX, WORLD.s5CenterY, 0);
    this.s5Group.visible = false;
    this.scene.add(this.s5Group);

    this.sharedSphereGeo = new THREE.SphereGeometry(1, 24, 18);
    this.orbitRingMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(COLORS.white),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    this.orbitRings = [];
    for (const proj of PROJECTS) {
      // Hairline orbit loop
      const ringPts = [];
      const segs = 72;
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        ringPts.push(
          Math.cos(a) * proj.orbit.rx,
          Math.sin(a) * proj.orbit.yAmp,
          Math.sin(a) * proj.orbit.rz
        );
      }
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
      const ring = new THREE.LineLoop(rGeo, this.orbitRingMat);
      ring.renderOrder = 3;
      this.s5Group.add(ring);
      this.orbitRings.push(ring);

      // Sphere container group (orbits around the #FFB547 sun)
      const pGroup = new THREE.Group();
      const glassMat = new THREE.ShaderMaterial({
        uniforms: {
          uWhite: { value: whiteVec },
          uBlue: { value: blueVec },
          uOpacity: { value: 0 },
          uFocus: { value: 0 },
          uDim: { value: 0 },
        },
        vertexShader: GLASS_SPHERE_VERT,
        fragmentShader: GLASS_SPHERE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      const sphereMesh = new THREE.Mesh(this.sharedSphereGeo, glassMat);
      sphereMesh.renderOrder = 18;
      pGroup.add(sphereMesh);

      // Unique particle motif swirling inside this glass sphere (zero fake screenshots!)
      const mArr = buildProjectMotif(proj.motif, this.profile.sphereParticles);
      const mGeo = new THREE.BufferGeometry();
      mGeo.setAttribute('position', new THREE.BufferAttribute(mArr, 3));
      const mMat = new THREE.ShaderMaterial({
        uniforms: {
          uPixelRatio: { value: this.pixelRatio },
          uPointSize: { value: this.profile.isMobile ? 4.4 : 4.8 },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
          uFocus: { value: 0 },
          uDim: { value: 0 },
          uWhite: { value: whiteVec },
          uBlue: { value: blueVec },
        },
        vertexShader: MOTIF_PARTICLES_VERT,
        fragmentShader: MOTIF_PARTICLES_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const motifPoints = new THREE.Points(mGeo, mMat);
      motifPoints.renderOrder = 17;
      pGroup.add(motifPoints);

      this.s5Group.add(pGroup);
      this.planets.push({
        project: proj,
        group: pGroup,
        sphereMesh,
        glassMat,
        motifPoints,
        motifMat: mMat,
        focusLerp: 0,
        dimLerp: 0,
        worldPos: new THREE.Vector3(),
      });
    }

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
        uPointSize: { value: this.profile.isMobile ? 16 : 19 },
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
        uPointBase: { value: this.profile.isMobile ? 5.6 : 6.1 },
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
  }

  _applyQualityTier() {
    if (this.qualityTier === 0) {
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.profile.dprCap);
      this.bgMat.uniforms.uHighQuality.value = 1.0;
      this.dustGeo.setDrawRange(0, this.dustMaxCount);
      if (this.wordPoints) this.wordPoints.geometry.setDrawRange(0, this.wordMaxCount);
    } else if (this.qualityTier === 1) {
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.profile.isMobile ? 1.15 : 1.0);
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
    this.dustMat.uniforms.uPixelRatio.value = this.pixelRatio;
    this.trailMat.uniforms.uPixelRatio.value = this.pixelRatio;
    if (this.wordMat) this.wordMat.uniforms.uPixelRatio.value = this.pixelRatio;
    for (const pl of this.planets) pl.motifMat.uniforms.uPixelRatio.value = this.pixelRatio;
  }

  _updateWordLayout() {
    if (!this.wordData) return;

    const vH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * 6.4;
    const vW = vH * (this.width / this.height);

    const targetFrac = this.profile.isMobile ? 0.74 : Math.min(0.45, 5.0 / vW);
    this.wordScale = Math.min(vW * targetFrac, this.profile.isMobile ? 3.2 : 4.3);
    this.sculptScale = this.profile.isMobile
      ? Math.min(vW * 0.30, 1.02)
      : Math.min(vH * 0.27, 1.48);
    this.orbitScale = this.profile.isMobile ? 0.38 : 1.0;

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
    this.profile.isMobile = this.width < 768 || window.matchMedia('(pointer: coarse)').matches;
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
        if (this.fps < 44) {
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

    // Hide word particles completely once past Scene 4 (saves GPU during Scene 5 & 6!)
    if (this.wordPoints) {
      this.wordPoints.visible = this.state.fallScatter < 0.99;
      if (this.wordPoints.visible) {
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

    // Scene 5 solar system orbits + glass spheres + internal motifs
    const s5Op = this.state.s5Opacity;
    const collapse = this.state.s5Collapse;
    this.s5Group.visible = s5Op > 0.01 && collapse < 0.99;
    if (this.s5Group.visible) {
      // Smoothly damp orbit speed (slows down on hover/tap/focus!)
      const targetSpd = this.profile.reducedMotion
        ? 0.08
        : (this.state.focusedProjectId ? 0.12 : 1.0);
      this.state.orbitSpeedCurrent += (targetSpd - this.state.orbitSpeedCurrent) * Math.min(1, dt * 5.0);
      this.state.orbitTime += dt * this.state.orbitSpeedCurrent;

      const radScale = this.orbitScale * (1 - collapse * collapse);
      const mobRingScaleY = this.profile.isMobile ? 2.55 : 1.0;

      this.orbitRingMat.opacity = s5Op * 0.16 * (1 - collapse);
      for (const r of this.orbitRings) {
        r.scale.set(radScale, radScale * mobRingScaleY, radScale);
      }

      const anyFocus = Boolean(this.state.focusedProjectId);
      for (const pl of this.planets) {
        const o = pl.project.orbit;
        const ang = o.phase + this.state.orbitTime * o.speed + collapse * 3.8;
        const lx = Math.cos(ang) * o.rx * radScale;
        const ly = Math.sin(ang) * o.yAmp * radScale * mobRingScaleY + Math.sin(this.state.time * 1.1 + o.phase) * 0.06;
        const lz = Math.sin(ang) * o.rz * radScale;

        pl.group.position.set(lx, ly, lz);
        pl.worldPos.set(WORLD.s5CenterX + lx, WORLD.s5CenterY + ly, lz);

        const isFocused = pl.project.id === this.state.focusedProjectId;
        pl.focusLerp += ((isFocused ? 1 : 0) - pl.focusLerp) * Math.min(1, dt * 7.5);
        pl.dimLerp += ((anyFocus && !isFocused ? 1 : 0) - pl.dimLerp) * Math.min(1, dt * 7.5);

        const sphereR = o.radius * (this.profile.isMobile ? 0.85 : 1.0) * (1 - collapse * 0.92) * (1 + pl.focusLerp * 0.34);
        pl.group.scale.setScalar(Math.max(0.001, sphereR));
        pl.motifPoints.rotation.y += dt * (isFocused ? 0.95 : 0.42);
        pl.motifPoints.rotation.x = Math.sin(this.state.time * 0.5 + o.phase) * 0.25;

        pl.glassMat.uniforms.uOpacity.value = s5Op * (1 - collapse);
        pl.glassMat.uniforms.uFocus.value = pl.focusLerp;
        pl.glassMat.uniforms.uDim.value = pl.dimLerp;

        pl.motifMat.uniforms.uOpacity.value = s5Op * (1 - collapse);
        pl.motifMat.uniforms.uTime.value = this.state.time;
        pl.motifMat.uniforms.uFocus.value = pl.focusLerp;
        pl.motifMat.uniforms.uDim.value = pl.dimLerp;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
