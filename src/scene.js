// Three.js WebGL Stage: soft bloom, film grain, depth dust, background colour flood,
// Persian particle word («طالٮ»), shockwave ring, warm hero point (#FFB547) & fading trail.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { COLORS } from './config.js';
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
  FILM_POST_SHADER,
} from './shaders.js';

export class PortfolioStage {
  constructor(canvas, profile) {
    this.canvas = canvas;
    this.profile = profile;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, profile.dprCap);

    // Core simulation state driven by timeline.js
    this.state = {
      time: 0,
      frozen: false,
      wordForm: 0,         // 0..1 particles condense into «طالٮ»
      flood: 0,            // 0..1 blue+white colour flood
      idleBreath: 0,       // subtle pre-drop depth cue
      shockProgress: 0,    // 0..1 shockwave plane
      shockActive: 0,
      shockParticleTime: 0,
      magnet: 0,           // 0..1 magnetic tension
      hoverBreath: 0,      // calm post-drop drift
      dustReveal: 0,       // ambient depth field
      pointIntensity: 0.9, // visible immediately as loader
      pointPulse: 0,
      pointScaleCore: 0.92,
      loaderSpin: 0,
      loaderAmt: 1.0,
      pointSizeWorld: profile.isMobile ? 0.85 : 0.92,
      trailAlpha: 1.0,
      cameraZ: 6.4,
      cameraX: 0,
      cameraY: 0,
      parallaxX: 0,
      parallaxY: 0,
      scrollDrift: 0,
      aberration: 0,
      bloomStrength: profile.isLowPower ? 0.42 : 0.56,
    };

    // Hero point position in world coordinates (at z = 0)
    this.pointWorld = new THREE.Vector3(0, 0, 0.25);
    this.wordGroupPos = new THREE.Vector3(0, -0.06, 0);
    this.dotWorldTarget = new THREE.Vector3(0, 0, 0.15);
    this.wordScale = 4.0;
    this.wordData = null;

    // Reusable scratch vectors (zero per-frame allocations)
    this._tmpVec = new THREE.Vector3();
    this._trailData = null;
    this._trailCursor = 0;

    // FPS tracking
    this._fpsFrames = 0;
    this._fpsElapsed = 0;
    this.fps = 60;
    this.avgFrameMs = 16.6;

    this._initRenderer();
    this._initScene();
    this._initPost();
    this._resize();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.profile.isLowPower,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
      depth: true,
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setClearColor(new THREE.Color(COLORS.bg), 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, this.width / this.height, 0.1, 60);
    this.camera.position.set(0, 0, this.state.cameraZ);

    const whiteCol = new THREE.Color(COLORS.white);
    const blueCol = new THREE.Color(COLORS.blue);
    const pointCol = new THREE.Color(COLORS.point);
    const coreHot = new THREE.Color('#FFF0D1');

    // 1. Background colour-flood shader quad (z = -12)
    this.bgMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFlood: { value: 0 },
        uOriginUv: { value: new THREE.Vector2(0.5, 0.5) },
        uResolution: { value: new THREE.Vector2(this.width * this.pixelRatio, this.height * this.pixelRatio) },
        uAspect: { value: this.width / this.height },
        uBlue: { value: blueCol },
        uWhite: { value: whiteCol },
        uIdleBreath: { value: 0 },
      },
      vertexShader: BACKGROUND_FLOOD_VERT,
      fragmentShader: BACKGROUND_FLOOD_FRAG,
      depthWrite: false,
      depthTest: false,
    });
    this.bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bgMat);
    this.bgMesh.position.z = -12;
    this.bgMesh.frustumCulled = false;
    this.scene.add(this.bgMesh);

    // 2. Depth dust particles
    const dCount = this.profile.dustParticles;
    const dPos = new Float32Array(dCount * 3);
    const dSeeds = new Float32Array(dCount);
    const dSizes = new Float32Array(dCount);
    for (let i = 0; i < dCount; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 20;
      dPos[i * 3 + 1] = (Math.random() - 0.5) * 12;
      dPos[i * 3 + 2] = -10.5 + Math.random() * 11.2;
      dSeeds[i] = Math.random();
      dSizes[i] = 1.1 + Math.pow(Math.random(), 2.2) * 3.1;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeeds, 1));
    dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dSizes, 1));

    this.dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
        uReveal: { value: 0 },
        uFlood: { value: 0 },
        uWhite: { value: whiteCol },
        uBlue: { value: blueCol },
      },
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, this.dustMat);
    this.scene.add(this.dustPoints);

    // 3. Shockwave plane (centered on exact dot world position on drop)
    this.shockMat = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uActive: { value: 0 },
        uBlue: { value: blueCol },
        uWhite: { value: whiteCol },
      },
      vertexShader: SHOCKWAVE_VERT,
      fragmentShader: SHOCKWAVE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.shockMesh = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), this.shockMat);
    this.shockMesh.position.set(0, 0, -0.15);
    this.scene.add(this.shockMesh);

    // 4. Fading trail behind the hero point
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
        uPointSize: { value: this.profile.isMobile ? 16 : 20 },
        uPointColor: { value: pointCol },
        uGlobalAlpha: { value: 1.0 },
      },
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.trailPoints = new THREE.Points(this.trailGeo, this.trailMat);
    this.trailPoints.frustumCulled = false;
    this.scene.add(this.trailPoints);

    // 5. The Hero Point of Light (warm #FFB547 strictly here!)
    this.heroMat = new THREE.ShaderMaterial({
      uniforms: {
        uIntensity: { value: 0.9 },
        uPulse: { value: 0 },
        uLoaderSpin: { value: 0 },
        uLoaderAmt: { value: 1.0 },
        uScaleCore: { value: 0.92 },
        uPointColor: { value: pointCol },
        uCoreHot: { value: coreHot },
      },
      vertexShader: HERO_POINT_VERT,
      fragmentShader: HERO_POINT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.heroMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.heroMat);
    this.heroMesh.position.copy(this.pointWorld);
    this.heroMesh.renderOrder = 20;
    this.scene.add(this.heroMesh);
  }

  _initPost() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(this.width * this.profile.bloomScale)),
        Math.max(1, Math.floor(this.height * this.profile.bloomScale))
      ),
      this.state.bloomStrength,
      this.profile.isLowPower ? 0.35 : 0.48,
      0.34
    );
    this.composer.addPass(this.bloomPass);

    this.filmPass = new ShaderPass(FILM_POST_SHADER);
    this.filmPass.uniforms.uGrain.value = this.profile.isMobile ? 0.024 : 0.032;
    this.composer.addPass(this.filmPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  setWordParticles(data) {
    this.wordData = data;
    if (this.wordPoints) {
      this.scene.remove(this.wordPoints);
      this.wordPoints.geometry.dispose();
      this.wordMat.dispose();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(data.scatter, 3));
    geo.setAttribute('aEdge', new THREE.BufferAttribute(data.edgeAttr, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(data.seeds, 1));

    const whiteCol = new THREE.Color(COLORS.white);
    const blueCol = new THREE.Color(COLORS.blue);

    this.wordMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uForm: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
        uWordScale: { value: this.wordScale },
        uPointBase: { value: this.profile.isMobile ? 4.4 : 4.2 },
        uFlood: { value: 0 },
        uDotLocal: { value: new THREE.Vector2(0, 0) },
        uMagnet: { value: 0 },
        uShockTime: { value: 0 },
        uHoverBreath: { value: 0 },
        uWhite: { value: whiteCol },
        uBlue: { value: blueCol },
      },
      vertexShader: WORD_PARTICLES_VERT,
      fragmentShader: WORD_PARTICLES_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.wordPoints = new THREE.Points(geo, this.wordMat);
    this.wordPoints.position.copy(this.wordGroupPos);
    this.wordPoints.frustumCulled = false;
    this.scene.add(this.wordPoints);

    this._updateWordLayout();
  }

  _updateWordLayout() {
    if (!this.wordData) return;

    // Visible world frustum dimensions at z = 0 for resting cameraZ = 6.4
    const vH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * 6.4;
    const vW = vH * (this.width / this.height);

    // Word occupies crisp cinema-title width with generous negative space
    const targetFrac = this.profile.isMobile ? 0.72 : Math.min(0.46, 5.2 / vW);
    this.wordScale = Math.min(vW * targetFrac, this.profile.isMobile ? 3.2 : 4.35);

    // Place slightly below vertical center so «ولی صدام می‌کنن…» sits cleanly above
    const yOffset = this.profile.isMobile ? 0.04 : -0.18;
    this.wordGroupPos.set(0, yOffset, 0);
    if (this.wordPoints) {
      this.wordPoints.position.copy(this.wordGroupPos);
      this.wordMat.uniforms.uWordScale.value = this.wordScale;
    }

    // Exact dot world position calculated directly from canvas diff centroid
    const dx = this.wordData.dotNormalized.x * this.wordScale;
    const dy = this.wordData.dotNormalized.y * this.wordScale;
    this.dotWorldTarget.set(this.wordGroupPos.x + dx, this.wordGroupPos.y + dy, 0.2);

    if (this.wordMat) {
      this.wordMat.uniforms.uDotLocal.value.set(dx, dy);
    }

    // Scale the hero point so when seated in ب it matches the actual typographic dot proportion of Alexandria!
    const exactDotDiam = Math.max(0.14, this.wordData.dotNormalized.radiusNorm * 2 * this.wordScale);
    // In HERO_POINT_FRAG, coreR = 0.088 in [-1,1] UV => diameter = 0.088 of mesh size
    this.state.pointSizeWorld = Math.max(1.15, exactDotDiam / 0.088);
    this.heroMesh.scale.set(this.state.pointSizeWorld, this.state.pointSizeWorld, 1);

    // Ensure background flood plane matches full viewport at z = -12
    const bgDist = 6.4 - (-12);
    const bgH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * bgDist * 1.65;
    const bgW = bgH * (this.width / this.height);
    this.bgMesh.scale.set(bgW * 0.5, bgH * 0.5, 1);
  }

  // Computes resting pre-drag point position offset cleanly below/left of the dot slot
  getRestPointWorld() {
    const vH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * 6.4;
    const vW = vH * (this.width / this.height);
    const x = this.dotWorldTarget.x + (this.profile.isMobile ? 0.55 : 1.05);
    const y = this.dotWorldTarget.y - (this.profile.isMobile ? 1.08 : 0.96);
    // Clamp gracefully inside viewport safe region
    return new THREE.Vector3(
      THREE.MathUtils.clamp(x, -vW * 0.34, vW * 0.34),
      THREE.MathUtils.clamp(y, -vH * 0.28, vH * 0.24),
      0.28
    );
  }

  worldToScreen(vec3) {
    this._tmpVec.copy(vec3).project(this.camera);
    return {
      x: (this._tmpVec.x * 0.5 + 0.5) * this.width,
      y: (-this._tmpVec.y * 0.5 + 0.5) * this.height,
    };
  }

  screenToWorld(sx, sy, targetZ = 0.25) {
    const ndcX = (sx / this.width) * 2 - 1;
    const ndcY = -(sy / this.height) * 2 + 1;
    this._tmpVec.set(ndcX, ndcY, 0.5).unproject(this.camera);
    const dir = this._tmpVec.sub(this.camera.position).normalize();
    const t = (targetZ - this.camera.position.z) / dir.z;
    return this.camera.position.clone().addScaledVector(dir, t);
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
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.profile.isMobile ? 1.25 : 1.5);
    this._resize();
  }

  _resize() {
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);

    this.bloomPass.resolution.set(
      Math.max(1, Math.floor(this.width * this.profile.bloomScale)),
      Math.max(1, Math.floor(this.height * this.profile.bloomScale))
    );

    this.bgMat.uniforms.uAspect.value = this.width / this.height;
    this.bgMat.uniforms.uResolution.value.set(this.width * this.pixelRatio, this.height * this.pixelRatio);
    this.dustMat.uniforms.uPixelRatio.value = this.pixelRatio;
    this.trailMat.uniforms.uPixelRatio.value = this.pixelRatio;
    if (this.wordMat) {
      this.wordMat.uniforms.uPixelRatio.value = this.pixelRatio;
    }
    this._updateWordLayout();
  }

  render(dt) {
    // Smooth FPS telemetry
    this._fpsFrames++;
    this._fpsElapsed += dt;
    if (this._fpsElapsed >= 0.45) {
      this.fps = Math.round(this._fpsFrames / this._fpsElapsed);
      this.avgFrameMs = +(this._fpsElapsed * 1000 / this._fpsFrames).toFixed(2);
      this._fpsFrames = 0;
      this._fpsElapsed = 0;
    }

    // Freeze-frame hitstop keeps simulation time locked while still rendering the frame!
    if (!this.state.frozen) {
      this.state.time += dt;
      // Decay trail lives smoothly
      const decayRate = dt * 2.15;
      for (let i = 0; i < this._trailData.length; i++) {
        const p = this._trailData[i];
        if (p.life > 0) p.life = Math.max(0, p.life - decayRate);
      }
    }

    // Update trail GPU buffers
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

    // Camera composition with subtle parallax + scroll drift (unlocked post-drop)
    const camX = this.state.cameraX + this.state.parallaxX;
    const camY = this.state.cameraY + this.state.parallaxY - this.state.scrollDrift * 0.42;
    const camZ = this.state.cameraZ - this.state.scrollDrift * 0.9;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.state.parallaxX * 0.12, this.state.parallaxY * 0.12 - this.state.scrollDrift * 0.35, 0);

    // Hero point transform
    this.heroMesh.position.copy(this.pointWorld);
    this.heroMat.uniforms.uIntensity.value = this.state.pointIntensity;
    this.heroMat.uniforms.uPulse.value = this.state.pointPulse;
    this.heroMat.uniforms.uLoaderSpin.value = this.state.loaderSpin;
    this.heroMat.uniforms.uLoaderAmt.value = this.state.loaderAmt;
    this.heroMat.uniforms.uScaleCore.value = this.state.pointScaleCore;

    // Keep background flood origin tied precisely to dot screen UV
    const dotUv = this.worldToScreen(this.dotWorldTarget);
    this.bgMat.uniforms.uOriginUv.value.set(
      THREE.MathUtils.clamp(dotUv.x / this.width, 0, 1),
      THREE.MathUtils.clamp(1.0 - dotUv.y / this.height, 0, 1)
    );
    this.bgMat.uniforms.uTime.value = this.state.time;
    this.bgMat.uniforms.uFlood.value = this.state.flood;
    this.bgMat.uniforms.uIdleBreath.value = this.state.idleBreath;

    // Shockwave centered directly on exact dot world location
    this.shockMesh.position.set(this.dotWorldTarget.x, this.dotWorldTarget.y, -0.05);
    this.shockMat.uniforms.uProgress.value = this.state.shockProgress;
    this.shockMat.uniforms.uActive.value = this.state.shockActive;

    // Dust
    this.dustMat.uniforms.uTime.value = this.state.time;
    this.dustMat.uniforms.uReveal.value = this.state.dustReveal;
    this.dustMat.uniforms.uFlood.value = this.state.flood;

    // Word particles
    if (this.wordMat) {
      this.wordMat.uniforms.uTime.value = this.state.time;
      this.wordMat.uniforms.uForm.value = this.state.wordForm;
      this.wordMat.uniforms.uFlood.value = this.state.flood;
      this.wordMat.uniforms.uMagnet.value = this.state.magnet;
      this.wordMat.uniforms.uShockTime.value = this.state.shockParticleTime;
      this.wordMat.uniforms.uHoverBreath.value = this.state.hoverBreath;
    }

    // Post-processing
    this.bloomPass.strength = this.state.bloomStrength;
    this.filmPass.uniforms.uTime.value = this.state.time;
    this.filmPass.uniforms.uAberration.value = this.state.aberration;

    this.composer.render();
  }
}
