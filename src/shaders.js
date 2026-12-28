// Lightweight single-pass GLSL shaders (NO EffectComposer / NO UnrealBloomPass).
// Exact sRGB colour uniforms under NoToneMapping so #FFB547 stays molten amber,
// #3D5AFE stays deep electric blue over pure black, and #F5F7FF stays crisp cold white.

export const BACKGROUND_FLOOD_VERT = /* glsl */ `
  void main() {
    // True clip-space fullscreen quad: NEVER clips during camera pan, pitch, or dive!
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

export const BACKGROUND_FLOOD_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFlood;       // 0..1 flood expansion after drop
  uniform float uCenterBias;  // 0 = centered on dot (Scene 2 drop), 1 = soft stage center (Scenes 3–4)
  uniform vec2 uOriginUv;     // Dot screen UV (0..1)
  uniform vec2 uResolution;   // Drawing buffer size in pixels
  uniform float uAspect;
  uniform vec3 uBlue;         // #3D5AFE exact sRGB
  uniform vec3 uWhite;        // #F5F7FF exact sRGB
  uniform float uGrain;       // subtle cinema grain integrated here (0 extra passes!)
  uniform float uHighQuality; // 1 = subtle 2-octave texture, 0 = cheapest smooth wash

  // Trig-free Dave Hoskins hash: eliminates float16 diagonal sin() banding on mobile & desktop GPUs!
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    vec2 origin = mix(uOriginUv, vec2(0.5, 0.5), uCenterBias);
    vec2 d = screenUv - origin;
    d.x *= uAspect;
    float dist = length(d);

    // Pure black cinema ground
    vec3 col = vec3(0.0);

    if (uFlood > 0.001) {
      float radius = mix(uFlood * 1.38, 1.85, uCenterBias);
      float edgeSoft = 0.34 + uFlood * 0.36;

      float n = 0.5;
      if (uHighQuality > 0.5) {
        n = 0.65 * noise(d * 2.5 + vec2(uTime * 0.05, -uTime * 0.03))
          + 0.35 * noise(d * 5.2 - vec2(uTime * 0.04, uTime * 0.02));
      }

      float distorted = dist - (n - 0.5) * 0.14 * uFlood;
      float fill = smoothstep(radius, radius - edgeSoft, distorted);

      // Leading electric-blue/cold-white wave crest ONLY during initial drop expansion (no donut in Scene 4!)
      float crest = exp(-pow((distorted - (radius - 0.05)) / 0.09, 2.0))
        * (1.0 - smoothstep(0.52, 0.96, uFlood))
        * (1.0 - uCenterBias);

      // Keep OUTER corners pure black (#000) for dramatic contrast
      vec2 centered = (screenUv - 0.5) * vec2(uAspect * 0.85, 1.2);
      float outerMask = smoothstep(1.08, 0.16, length(centered));

      float wash = fill * exp(-dist * 1.45) * 0.54 * (0.80 + 0.30 * n) * outerMask;
      col += uBlue * wash;
      col += mix(uBlue, uWhite, 0.5) * crest * 0.24 * outerMask;
      col += uWhite * exp(-length((screenUv - vec2(0.5, 0.52)) * vec2(uAspect * 0.85, 2.1)) * 2.8) * 0.03 * uFlood;
    }

    // Subtle integrated 24fps 35mm grain (aspect-correct so portrait stays crisp & streak-free!)
    float frameSeed = floor(uTime * 24.0) * 0.019;
    vec2 grainScale = (uAspect >= 1.0)
      ? vec2(854.0, 480.0)
      : vec2(480.0, 480.0 / max(0.35, uAspect));
    float g = (hash(screenUv * grainScale + frameSeed) - 0.5) * uGrain;
    col = max(col + g, 0.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const WORD_PARTICLES_VERT = /* glsl */ `
  attribute vec3 aScatter;
  attribute vec3 aShapeAI;
  attribute vec3 aShapeCode;
  attribute vec3 aShapeInvent;
  attribute float aEdge;
  attribute float aSeed;

  uniform float uTime;
  uniform float uForm;          // 0 = scattered, 1 = crisp طالٮ
  uniform float uPixelRatio;
  uniform float uWordScale;
  uniform float uSculptScale;   // World scale for Scene 3 morphing shapes
  uniform float uPointBase;
  uniform float uFlood;
  uniform vec2 uDotLocal;       // dot world XY relative to word center
  uniform float uImpactFlash;   // 0..1 single crisp frame boost on drop
  uniform float uShockTime;     // >0 during shockwave ripple
  uniform float uHoverBreath;

  // Scene 3 & 4 continuous scroll morph uniforms
  uniform float uSculptMix;     // 0 = Scene 2 «طالٮ», 1 = Scene 3 sculpture
  uniform float uMorphPhase;    // 0 = AI, 1 = Code, 2 = Invent
  uniform float uFallScatter;   // 0..1 vertical camera-fall disperse into Scene 4

  varying float vAlpha;
  varying float vBlueTint;
  varying float vSpark;

  mat2 rot2(float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    // ------------------------------------------------------------------
    // 1. Scene 2 «طالٮ» position (100% identical to Phase 1 v2 when uSculptMix == 0)
    // ------------------------------------------------------------------
    float delay = (1.0 - aEdge) * 0.16 + aSeed * 0.20;
    float localForm = clamp((uForm * 1.38 - delay) / 1.0, 0.0, 1.0);
    float inv = 1.0 - localForm;
    float ease = 1.0 - inv * inv * inv * inv;
    float overshoot = sin(localForm * 3.14159265) * pow(localForm, 3.0) * 0.045;

    vec3 target = position * uWordScale * (1.0 + overshoot * 0.35);
    vec3 start = aScatter * uWordScale;

    float arc = sin(ease * 3.14159265) * (0.24 + aSeed * 0.3);
    vec3 wordPos = mix(start, target, ease);
    wordPos.z += arc * (aSeed - 0.35) * uWordScale * 0.42;

    float settle = smoothstep(0.7, 1.0, ease);
    float microAmp = (0.0018 + (1.0 - aEdge) * 0.0022) * uWordScale * (0.5 + 0.5 * uHoverBreath);
    wordPos.x += sin(uTime * 1.15 + aSeed * 42.0) * microAmp * settle;
    wordPos.y += cos(uTime * 0.92 + aSeed * 31.7) * microAmp * settle;

    float shockBoost = 0.0;
    if (uShockTime > 0.0) {
      vec2 toP = wordPos.xy - uDotLocal;
      float distDot = length(toP);
      float waveRadius = uShockTime * 5.9;
      float band = exp(-pow((distDot - waveRadius) / 0.36, 2.0));
      float decay = exp(-uShockTime * 2.5);
      vec2 dir = normalize(toP + vec2(0.0001));
      wordPos.xy += dir * band * decay * 0.22 * uWordScale * (0.5 + aSeed * 0.5);
      wordPos.z += band * decay * 0.38 * uWordScale;
      shockBoost = band * decay;
    }

    // ------------------------------------------------------------------
    // 2. Scene 3 continuous morphing shapes (AI -> Code -> Invent)
    // ------------------------------------------------------------------
    vec3 pos = wordPos;
    float sculptBlue = 0.0;
    float fallFade = 1.0;

    if (uSculptMix > 0.001) {
      vec3 aiP = aShapeAI;
      aiP.xz = rot2(uTime * 0.28) * aiP.xz;

      vec3 codeP = aShapeCode;
      codeP.xz = rot2(sin(uTime * 0.55) * 0.24) * codeP.xz;
      codeP.yz = rot2(cos(uTime * 0.42) * 0.08) * codeP.yz;

      vec3 invP = aShapeInvent;
      invP.xy = rot2(-uTime * 0.36) * invP.xy;
      invP.xz = rot2(sin(uTime * 0.4) * 0.14) * invP.xz;

      // Smooth morph blending with subtle curl-twist during transition!
      float m01 = smoothstep(0.0, 1.0, clamp(uMorphPhase, 0.0, 1.0));
      float m12 = smoothstep(0.0, 1.0, clamp(uMorphPhase - 1.0, 0.0, 1.0));

      vec3 sculptP = mix(aiP, codeP, m01);
      sculptP = mix(sculptP, invP, m12);

      // Helical swirl strictly peaks mid-morph so particles flow organically into each shape
      float swirl = (sin(m01 * 3.14159265) + sin(m12 * 3.14159265)) * 0.65;
      sculptP.xy = rot2(swirl * (0.55 + aSeed * 0.65)) * sculptP.xy;
      sculptP.z += swirl * (aSeed - 0.5) * 0.85;

      sculptP *= uSculptScale;
      sculptP.x += sin(uTime * 1.1 + aSeed * 37.0) * 0.018;
      sculptP.y += cos(uTime * 0.9 + aSeed * 29.0) * 0.018;

      // Also apply swirl bridge between Scene 2 «طالٮ» and Scene 3 AI
      float bridgeSwirl = sin(uSculptMix * 3.14159265);
      pos = mix(wordPos, sculptP, uSculptMix);
      pos.z += bridgeSwirl * (aSeed - 0.5) * 1.8;
      pos.y += bridgeSwirl * sin(aSeed * 19.0) * 0.45;

      // Electric blue accents light up outer morph edges & transitions
      sculptBlue = uSculptMix * (0.28 + swirl * 0.35 + smoothstep(0.75, 1.35, length(sculptP.xy / max(0.1, uSculptScale))) * 0.45);
    }

    // ------------------------------------------------------------------
    // 3. Camera Fall (Scene 3 -> Scene 4): gear disperses & streams upward past lens
    // ------------------------------------------------------------------
    if (uFallScatter > 0.001) {
      float f = uFallScatter * uFallScatter;
      pos.y += f * (2.6 + aSeed * 5.8);
      pos.x += (aSeed - 0.5) * f * 4.2;
      pos.z += (fract(aSeed * 7.3) - 0.3) * f * 3.2;
      fallFade = 1.0 - smoothstep(0.12, 0.88, uFallScatter);
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Gentle camera-near fade when diving through the dot in Scene 2 -> 3
    float nearFade = mix(smoothstep(0.25, 1.65, -mvPos.z), 1.0, uSculptMix);

    float sizeFactor = mix(1.06, 0.94, aEdge) + shockBoost * 0.55 + uImpactFlash * 0.28 + uSculptMix * 0.14;
    float distanceAtten = 6.2 / max(1.2, -mvPos.z);
    gl_PointSize = clamp(uPointBase * sizeFactor * uPixelRatio * distanceAtten, 1.8, 9.5 * max(1.0, uPixelRatio * 0.62));

    float twinkle = 0.90 + 0.10 * sin(uTime * (1.7 + aSeed * 2.1) + aSeed * 50.0);
    vAlpha = smoothstep(0.02, 0.28, localForm) * twinkle * mix(0.84, 1.0, aEdge) * nearFade * fallFade;
    float outerDist = smoothstep(0.22 * uWordScale, 0.55 * uWordScale, length(position.xy * uWordScale));
    float baseBlue = clamp(shockBoost * 0.85 + uFlood * outerDist * (0.28 - aEdge * 0.14), 0.0, 0.65);
    vBlueTint = clamp(max(baseBlue, sculptBlue), 0.0, 0.72);
    vSpark = max(shockBoost * 0.8, uImpactFlash * 0.95);
  }
`;

export const WORD_PARTICLES_FRAG = /* glsl */ `
  uniform vec3 uWhite;
  uniform vec3 uBlue;
  varying float vAlpha;
  varying float vBlueTint;
  varying float vSpark;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5) discard;

    // Crisp luminous dot with soft built-in micro-halo (no UnrealBloomPass needed!)
    float core = smoothstep(0.32, 0.06, r);
    float halo = exp(-r * 6.5) * 0.45;
    float a = clamp(core * 0.88 + halo, 0.0, 1.0) * vAlpha;
    vec3 col = mix(uWhite, uBlue, vBlueTint);
    col = mix(col, vec3(1.0), vSpark * 0.35);

    gl_FragColor = vec4(col, a);
  }
`;

export const DUST_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReveal;
  uniform float uFlood;
  uniform vec3 uWhite;
  uniform vec3 uBlue;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.x += sin(uTime * (0.08 + aSeed * 0.12) + aSeed * 31.0) * 0.22;
    pos.y += cos(uTime * (0.06 + aSeed * 0.10) + aSeed * 27.0) * 0.18;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (6.0 / max(1.5, -mvPos.z)), 1.2, max(5.5, 4.2 * uPixelRatio));

    float depthFade = smoothstep(-12.5, -2.2, pos.z);
    vColor = mix(uWhite, uBlue, uFlood * (0.45 + 0.5 * aSeed));
    vAlpha = uReveal * (0.12 + 0.32 * uFlood) * depthFade * (0.5 + 0.5 * sin(uTime * 0.9 + aSeed * 40.0));
  }
`;

export const DUST_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float a = exp(-r * r * 14.0) * vAlpha;
    gl_FragColor = vec4(vColor, a);
  }
`;

export const SHOCKWAVE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SHOCKWAVE_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uActive;
  uniform vec3 uBlue;
  uniform vec3 uWhite;
  varying vec2 vUv;

  void main() {
    if (uActive < 0.001) discard;
    vec2 p = vUv - 0.5;
    float dist = length(p) * 2.0;

    float r1 = uProgress * 1.05;
    float w1 = mix(0.014, 0.068, uProgress);
    float ring1 = exp(-pow((dist - r1) / w1, 2.0));

    float r2 = max(0.0, uProgress - 0.12) * 1.05;
    float ring2 = exp(-pow((dist - r2) / (w1 * 0.55), 2.0)) * 0.36;

    float fade = 1.0 - smoothstep(0.16, 1.0, uProgress);
    float intensity = (ring1 + ring2) * fade * uActive;
    if (intensity < 0.004) discard;

    vec3 col = mix(uBlue, uWhite, smoothstep(0.28, 0.94, ring1));
    gl_FragColor = vec4(col, clamp(intensity * 0.95, 0.0, 1.0));
  }
`;

// Hero point: NormalBlending premultiplied-feel glow so #FFB547 stays rich molten amber
// EVEN directly on top of electric blue #3D5AFE! Zero white blowout, zero lavender shift.
export const HERO_POINT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const HERO_POINT_FRAG = /* glsl */ `
  uniform float uIntensity;
  uniform float uPulse;
  uniform float uLoaderSpin;
  uniform float uLoaderAmt;
  uniform float uScaleCore;
  uniform float uStreak;     // horizontal flare strength on beat/ignition
  uniform vec3 uPointColor;  // exact #FFB547 sRGB
  uniform vec3 uAmberDeep;   // rich deep amber rim #E8820C sRGB
  uniform vec3 uCoreWarm;    // warm gold core #FFD98A sRGB (NOT white!)
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0; // [-1, 1]
    float r = length(p);

    // Crisp jewel-sized physical dot core matching Alexandria's ب dot proportion
    float coreR = 0.072 * uScaleCore * (1.0 + uPulse * 0.06);
    float core = 1.0 - smoothstep(coreR * 0.68, coreR, r);

    // One cheap analytical two-falloff amber halo
    float haloTight = exp(-r * 9.5) * 0.72;
    float haloWide = exp(-r * 3.8) * 0.22 * (1.0 + uPulse * 0.14);

    // Controlled horizontal anamorphic spark streak during ignition/whip/impact
    float streak = exp(-abs(p.y) * 52.0) * exp(-abs(p.x) * 2.8) * uStreak * 0.68;

    // Loader arc rotating smoothly around the SAME single point
    float arc = 0.0;
    if (uLoaderAmt > 0.01) {
      float ringBand = exp(-pow((r - 0.21) / 0.012, 2.0));
      float ang = atan(p.y, p.x);
      float sweep = smoothstep(0.1, 1.0, sin(ang - uLoaderSpin) * 0.5 + 0.5);
      arc = ringBand * sweep * 0.72 * uLoaderAmt;
    }

    float haloAlpha = clamp((haloTight + haloWide + streak + arc) * uIntensity, 0.0, 1.0);
    float alpha = clamp(max(core * uIntensity, haloAlpha), 0.0, 1.0);
    if (alpha < 0.003) discard;

    // Pure rich amber glow outer -> #FFB547 mid -> warm gold inner core (never bleached white!)
    vec3 glowCol = mix(uAmberDeep, uPointColor, clamp(haloTight * 1.35 + streak, 0.0, 1.0));
    vec3 coreCol = mix(uPointColor, uCoreWarm, smoothstep(coreR, 0.0, r) * 0.75);
    vec3 col = mix(glowCol, coreCol, clamp(core, 0.0, 1.0));

    gl_FragColor = vec4(col, alpha);
  }
`;

export const TRAIL_VERT = /* glsl */ `
  attribute float aLife;
  uniform float uPixelRatio;
  uniform float uPointSize;
  varying float vLife;

  void main() {
    vLife = aLife;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(uPointSize * mix(0.24, 1.0, aLife) * uPixelRatio * (6.0 / max(1.2, -mvPos.z)), 1.2, 24.0);
  }
`;

export const TRAIL_FRAG = /* glsl */ `
  uniform vec3 uPointColor;
  uniform float uGlobalAlpha;
  varying float vLife;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float falloff = exp(-r * r * 14.0);
    float a = falloff * pow(vLife, 1.65) * 0.72 * uGlobalAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uPointColor, a);
  }
`;

// Lightweight Fresnel glass sphere shader (zero MeshPhysicalMaterial transmission pass -> locked 60fps!)
export const GLASS_SPHERE_VERT = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const GLASS_SPHERE_FRAG = /* glsl */ `
  uniform vec3 uWhite;    // #F5F7FF
  uniform vec3 uBlue;     // #3D5AFE
  uniform float uOpacity; // global scene reveal/collapse
  uniform float uFocus;   // 0..1 hover/focus emphasis
  uniform float uDim;     // 0..1 dims non-focused siblings when one panel is open
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewDir);
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndv, 2.75);

    // Dual crisp studio specular reflections (pure cold white + subtle blue bounce)
    vec3 L1 = normalize(vec3(0.55, 0.72, 0.85));
    vec3 H1 = normalize(L1 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 42.0) * 0.92;

    vec3 L2 = normalize(vec3(-0.65, -0.42, 0.6));
    vec3 H2 = normalize(L2 + V);
    float spec2 = pow(max(dot(N, H2), 0.0), 18.0) * 0.28;

    vec3 rimCol = mix(uBlue, uWhite, 0.42 + uFocus * 0.4);
    vec3 col = mix(vec3(0.02, 0.04, 0.14), rimCol, fresnel * (0.85 + uFocus * 0.35));
    col += uWhite * spec1 + uBlue * spec2;

    float baseAlpha = (0.14 + fresnel * 0.68 + spec1 * 0.72 + uFocus * 0.18) * uOpacity;
    float finalAlpha = baseAlpha * mix(1.0, 0.32, uDim);
    if (finalAlpha < 0.004) discard;
    gl_FragColor = vec4(col, clamp(finalAlpha, 0.0, 0.94));
  }
`;

// Mini internal particle motif inside each project glass sphere
export const MOTIF_PARTICLES_VERT = /* glsl */ `
  uniform float uPixelRatio;
  uniform float uPointSize;
  uniform float uOpacity;
  uniform float uTime;
  varying float vSeed;

  void main() {
    vSeed = fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 pos = position;
    pos.y += sin(uTime * 1.4 + vSeed * 20.0) * 0.025;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(uPointSize * uPixelRatio * (11.0 / max(2.2, -mvPos.z)), 1.6, 6.2);
  }
`;

export const MOTIF_PARTICLES_FRAG = /* glsl */ `
  uniform vec3 uWhite;
  uniform vec3 uBlue;
  uniform float uOpacity;
  uniform float uFocus;
  uniform float uDim;
  varying float vSeed;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float a = exp(-r * r * 14.0) * uOpacity * mix(1.0, 0.25, uDim) * (0.65 + 0.35 * uFocus);
    vec3 col = mix(uBlue, uWhite, 0.52 + vSeed * 0.45);
    gl_FragColor = vec4(col, a);
  }
`;

// ==========================================================================
// SCENE 5 INTELLIGENT LIVING SWARM SHADERS (GPU ripples, glow, curl shimmer,
// velocity energy shift, and fading comet trails — strictly #F5F7FF & #3D5AFE)
// ==========================================================================
export const SWARM_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aRole;   // 0 = ambient/core, 1 = scout/predictive, 2 = step-top sparkle
  attribute float aSpeed;  // normalized particle speed (0..1+)

  uniform float uPixelRatio;
  uniform float uPointSize;
  uniform float uRefZ;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uStillFactor;
  uniform float uFastFactor;
  uniform float uAgentWeight;
  uniform vec2 uRipple0Origin;
  uniform float uRipple0Age;
  uniform vec2 uRipple1Origin;
  uniform float uRipple1Age;

  varying float vAlpha;
  varying float vBlueMix;
  varying float vSpark;

  void main() {
    vec3 pos = position;

    // Subtle GPU-side harmonic curl micro-shimmer (zero jitter, fades when locked in orderly rings)
    float shimmerAmp = (1.0 - uStillFactor * 0.78) * 0.035;
    pos.x += sin(uTime * 1.65 + pos.y * 1.9 + aSeed * 31.4) * shimmerAmp;
    pos.y += cos(uTime * 1.45 + pos.x * 1.8 + aSeed * 27.1) * shimmerAmp;

    // Dual GPU radial click ripple waves traveling smoothly through the swarm
    float rippleEnergy = 0.0;
    if (uRipple0Age > 0.0 && uRipple0Age < 1.6) {
      vec2 d0 = pos.xy - uRipple0Origin;
      float r0 = length(d0);
      float waveR0 = uRipple0Age * 6.2;
      float band0 = exp(-pow((r0 - waveR0) / 0.42, 2.0)) * (1.0 - uRipple0Age / 1.6);
      vec2 dir0 = d0 / max(r0, 0.05);
      pos.xy += dir0 * band0 * 0.78;
      pos.z += band0 * 0.65;
      rippleEnergy = max(rippleEnergy, band0 * 1.4);
    }
    if (uRipple1Age > 0.0 && uRipple1Age < 1.6) {
      vec2 d1 = pos.xy - uRipple1Origin;
      float r1 = length(d1);
      float waveR1 = uRipple1Age * 6.2;
      float band1 = exp(-pow((r1 - waveR1) / 0.42, 2.0)) * (1.0 - uRipple1Age / 1.6);
      vec2 dir1 = d1 / max(r1, 0.05);
      pos.xy += dir1 * band1 * 0.78;
      pos.z += band1 * 0.65;
      rippleEnergy = max(rippleEnergy, band1 * 1.4);
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float scoutBoost = (aRole > 0.5 && aRole < 1.5) ? uAgentWeight * 0.55 : 0.0;
    float sparkBoost = (aRole > 1.5) ? 0.35 : 0.0;
    float speedClamped = clamp(aSpeed, 0.0, 1.4);

    float pSize = uPointSize * (0.78 + aSeed * 0.48 + speedClamped * 0.36 + rippleEnergy * 0.95 + scoutBoost + sparkBoost);
    gl_PointSize = clamp(pSize * uPixelRatio * (uRefZ / max(2.0, -mvPos.z)), 1.8, max(12.5, 7.2 * uPixelRatio));

    // Electric blue outer / fast wake -> cold white #F5F7FF core / still orderly ring / ripple crest
    vBlueMix = clamp(
      (0.32 + 0.42 * (1.0 - aSeed)) * (1.0 - uStillFactor * 0.45)
        + uFastFactor * 0.25 * (1.0 - speedClamped * 0.4)
        - rippleEnergy * 0.65
        - scoutBoost * 0.55,
      0.06,
      0.92
    );
    vSpark = clamp(rippleEnergy * 0.95 + speedClamped * 0.22 + scoutBoost * 0.55 + sparkBoost * 0.35, 0.0, 1.0);

    float twinkle = 0.88 + 0.12 * sin(uTime * (2.0 + aSeed * 2.2) + aSeed * 43.0);
    vAlpha = clamp((0.52 + 0.36 * uStillFactor + speedClamped * 0.24 + rippleEnergy * 0.35 + scoutBoost * 0.2) * twinkle * uOpacity, 0.0, 1.0);
  }
`;

export const SWARM_FRAG = /* glsl */ `
  uniform vec3 uWhite; // #F5F7FF exact sRGB
  uniform vec3 uBlue;  // #3D5AFE exact sRGB
  varying float vAlpha;
  varying float vBlueMix;
  varying float vSpark;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float core = smoothstep(0.28, 0.04, r);
    float halo = exp(-r * 6.8) * 0.56;
    float a = clamp(core * 0.9 + halo, 0.0, 1.0) * vAlpha;
    if (a < 0.005) discard;

    vec3 col = mix(uWhite, uBlue, vBlueMix);
    col = mix(col, uWhite, vSpark * 0.58);
    gl_FragColor = vec4(col, a);
  }
`;

export const SWARM_TRAIL_VERT = /* glsl */ `
  attribute float aLife; // 0..1 fading history sample
  uniform float uPixelRatio;
  uniform float uPointSize;
  uniform float uRefZ;
  uniform float uOpacity;
  varying float vLife;

  void main() {
    vLife = aLife * uOpacity;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(uPointSize * mix(0.25, 0.82, aLife) * uPixelRatio * (uRefZ / max(2.2, -mvPos.z)), 1.2, max(8.5, 5.2 * uPixelRatio));
  }
`;

export const SWARM_TRAIL_FRAG = /* glsl */ `
  uniform vec3 uWhite;
  uniform vec3 uBlue;
  varying float vLife;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float a = exp(-r * r * 10.5) * pow(vLife, 1.3) * 0.56;
    if (a < 0.004) discard;
    vec3 col = mix(uBlue, uWhite, vLife * 0.72);
    gl_FragColor = vec4(col, a);
  }
`;

export const AGENT_MEMORY_LINE_VERT = /* glsl */ `
  attribute float aProgress; // 0 (oldest memory) -> 1 (predicted future head)
  varying float vProgress;
  void main() {
    vProgress = aProgress;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const AGENT_MEMORY_LINE_FRAG = /* glsl */ `
  uniform vec3 uWhite;
  uniform vec3 uBlue;
  uniform float uOpacity;
  varying float vProgress;
  void main() {
    float a = smoothstep(0.0, 0.25, vProgress) * (1.0 - smoothstep(0.92, 1.0, vProgress)) * uOpacity;
    if (a < 0.005) discard;
    vec3 col = mix(uBlue, uWhite, smoothstep(0.55, 0.92, vProgress));
    gl_FragColor = vec4(col, a);
  }
`;
