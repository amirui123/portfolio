// Custom GLSL shaders tuned for pure black, #F5F7FF, #3D5AFE, and warm #FFB547 strictly on the point.

export const BACKGROUND_FLOOD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const BACKGROUND_FLOOD_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFlood;       // 0..1 flood expansion after drop
  uniform vec2 uOriginUv;     // Dot screen UV (0..1)
  uniform vec2 uResolution;   // Drawing buffer size in pixels
  uniform float uAspect;
  uniform vec3 uBlue;         // #3D5AFE in linear space
  uniform vec3 uWhite;        // #F5F7FF in linear space
  uniform float uIdleBreath;  // subtle pre-drop depth presence
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    vec2 d = screenUv - uOriginUv;
    d.x *= uAspect;
    float dist = length(d);

    // Pure black pre-drop ground with almost imperceptible depth vignette
    vec3 col = vec3(0.0);

    // Flood wave expanding cleanly from the point using #3D5AFE and #F5F7FF ONLY
    if (uFlood > 0.001) {
      float radius = uFlood * 1.65;
      float edgeSoft = 0.36 + uFlood * 0.28;
      float n = fbm(d * 2.8 + vec2(uTime * 0.06, -uTime * 0.04));
      float distorted = dist - (n - 0.5) * 0.14 * uFlood;

      float fill = smoothstep(radius, radius - edgeSoft, distorted);
      // Crest highlight along advancing front in cold white-blue
      float crest = exp(-pow((distorted - (radius - 0.08)) / 0.13, 2.0)) * (1.0 - smoothstep(0.65, 1.0, uFlood));

      // Deep atmospheric electric blue falloff (keeps pure black edges & cinematic contrast)
      float radialCore = exp(-dist * 1.75) * 0.34;
      float stageWash = (fill * 0.19 + radialCore) * (0.72 + 0.28 * n);

      // Subtle horizon depth band so colour flood feels volumetric, never flat blob
      float vignette = smoothstep(1.35, 0.22, length((screenUv - 0.5) * vec2(uAspect * 0.72, 1.0)));

      col += uBlue * stageWash * vignette;
      col += mix(uBlue, uWhite, 0.55) * crest * 0.22;
      col += uWhite * exp(-dist * 4.2) * 0.075 * uFlood;
    }

    // Ultra-subtle cold pre-drop stage depth near dot slot when words form
    if (uIdleBreath > 0.001) {
      float breath = exp(-dist * 5.0) * 0.024 * uIdleBreath;
      col += uBlue * breath;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const WORD_PARTICLES_VERT = /* glsl */ `
  attribute vec3 aScatter;
  attribute float aEdge;
  attribute float aSeed;

  uniform float uTime;
  uniform float uForm;          // 0 = scattered, 1 = crisp طالٮ
  uniform float uPixelRatio;
  uniform float uWordScale;
  uniform float uPointBase;
  uniform float uFlood;         // 0..1 shifts outer particles subtly with #3D5AFE rim
  uniform vec2 uDotLocal;       // dot world XY relative to word center
  uniform float uMagnet;        // 0..1 gentle pull resonance during drag
  uniform float uShockTime;     // >0 during shockwave ripple
  uniform float uHoverBreath;   // 0..1 calm breathing post-drop

  varying float vAlpha;
  varying float vBlueTint;
  varying float vSpark;

  void main() {
    // Stagger particle arrival based on seed + edge priority so word condenses organically
    float delay = (1.0 - aEdge) * 0.22 + aSeed * 0.24;
    float localForm = clamp((uForm * 1.46 - delay) / 1.0, 0.0, 1.0);
    // Quintic ease-out for silky cinema snap without overshoot jitter
    float inv = 1.0 - localForm;
    float ease = 1.0 - inv * inv * inv * inv * inv;

    vec3 target = position * uWordScale;
    vec3 start = aScatter * uWordScale;

    // Gentle swirl arc along the approach vector
    float arc = sin(ease * 3.14159265) * (0.28 + aSeed * 0.35);
    vec3 pos = mix(start, target, ease);
    pos.z += arc * (aSeed - 0.35) * uWordScale * 0.55;
    pos.x += sin(aSeed * 12.7) * arc * uWordScale * 0.06;

    // Subtle living drift once formed (halted cleanly during 120ms freeze via frozen uTime)
    float settle = smoothstep(0.65, 1.0, ease);
    float microAmp = (0.0022 + (1.0 - aEdge) * 0.0028) * uWordScale * (0.55 + 0.45 * uHoverBreath);
    pos.x += sin(uTime * 1.15 + aSeed * 42.0) * microAmp * settle;
    pos.y += cos(uTime * 0.95 + aSeed * 31.7) * microAmp * settle;
    pos.z += sin(uTime * 0.72 + aSeed * 19.3) * microAmp * 2.2 * settle;

    // Subtle magnetic anticipation near dot slot while dragging
    vec2 toDot = uDotLocal - pos.xy;
    float distDot = length(toDot);
    float magnetInfluence = exp(-distDot * 1.65) * uMagnet;
    pos.xy += normalize(toDot + vec2(0.0001)) * magnetInfluence * 0.045 * uWordScale;

    // Shockwave radial impulse outward from exact dot position on drop
    float shockBoost = 0.0;
    if (uShockTime > 0.0) {
      float waveRadius = uShockTime * 5.8;
      float band = exp(-pow((distDot - waveRadius) / 0.42, 2.0));
      float decay = exp(-uShockTime * 2.4);
      vec2 dir = normalize(pos.xy - uDotLocal + vec2(0.0001));
      pos.xy += dir * band * decay * 0.24 * uWordScale * (0.5 + aSeed * 0.6);
      pos.z += band * decay * 0.45 * uWordScale;
      shockBoost = band * decay;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Keep outline particles finer & crisper, interior softly luminous
    float sizeFactor = mix(1.08, 0.88, aEdge) + shockBoost * 0.72 + magnetInfluence * 0.22;
    float distanceAtten = 6.2 / max(1.2, -mvPos.z);
    gl_PointSize = clamp(uPointBase * sizeFactor * uPixelRatio * distanceAtten, 1.35, 9.0);

    float twinkle = 0.88 + 0.12 * sin(uTime * (1.8 + aSeed * 2.6) + aSeed * 50.0);
    vAlpha = smoothstep(0.02, 0.35, localForm) * twinkle * mix(0.76, 1.0, aEdge);
    // Tint outer fringe subtly electric blue as colour floods in; inner glyphs remain pure #F5F7FF
    float outerDist = smoothstep(0.18 * uWordScale, 0.56 * uWordScale, length(position.xy * uWordScale));
    vBlueTint = clamp((shockBoost * 0.92 + uFlood * (0.28 + outerDist * 0.32) * (1.0 - aEdge * 0.65)), 0.0, 0.78);
    vSpark = shockBoost;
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

    float core = smoothstep(0.5, 0.08, r);
    float bright = pow(core, 1.55);
    vec3 col = mix(uWhite, uBlue, vBlueTint);
    col += uWhite * vSpark * 0.55;

    gl_FragColor = vec4(col, bright * vAlpha);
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
    pos.x += sin(uTime * (0.08 + aSeed * 0.14) + aSeed * 31.0) * 0.25;
    pos.y += cos(uTime * (0.07 + aSeed * 0.12) + aSeed * 27.0) * 0.22;
    pos.z += sin(uTime * 0.09 + aSeed * 15.0) * 0.3;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (6.0 / max(1.5, -mvPos.z)), 1.0, 6.0);

    float depthFade = smoothstep(-14.0, -2.2, pos.z);
    float blueRatio = uFlood * (0.45 + 0.5 * aSeed);
    vColor = mix(uWhite, uBlue, blueRatio);
    vAlpha = uReveal * (0.14 + 0.36 * uFlood) * depthFade * (0.45 + 0.55 * sin(uTime * 0.9 + aSeed * 40.0));
  }
`;

export const DUST_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float a = pow(smoothstep(0.5, 0.0, r), 1.8) * vAlpha;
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
  uniform float uProgress; // 0..1
  uniform float uActive;   // 0 or 1
  uniform vec3 uBlue;
  uniform vec3 uWhite;
  varying vec2 vUv;

  void main() {
    if (uActive < 0.001) discard;
    vec2 p = vUv - 0.5;
    float dist = length(p) * 2.0; // 0..1 at plane edges

    // Primary crisp expanding shock ring + subtle secondary harmonic echo
    float r1 = uProgress * 1.05;
    float w1 = mix(0.022, 0.09, uProgress);
    float ring1 = exp(-pow((dist - r1) / w1, 2.0));

    float r2 = max(0.0, uProgress - 0.14) * 1.05;
    float ring2 = exp(-pow((dist - r2) / (w1 * 0.65), 2.0)) * 0.42;

    float fade = (1.0 - smoothstep(0.18, 1.0, uProgress));
    float intensity = (ring1 + ring2) * fade * uActive;
    if (intensity < 0.003) discard;

    // Electric blue trail + razor white crest (zero #FFB547 in shockwave!)
    vec3 col = mix(uBlue, uWhite, smoothstep(0.25, 0.95, ring1));
    gl_FragColor = vec4(col * intensity * 1.45, clamp(intensity, 0.0, 1.0));
  }
`;

export const HERO_POINT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const HERO_POINT_FRAG = /* glsl */ `
  uniform float uIntensity;   // 0..1 ignition / brightness
  uniform float uPulse;       // subtle breathing
  uniform float uLoaderSpin;  // subtle precision loader arc before ready
  uniform float uLoaderAmt;   // 1 during loading, 0 once ignited
  uniform float uScaleCore;   // slight squash/swell on grab/impact
  uniform vec3 uPointColor;   // #FFB547 in linear space
  uniform vec3 uCoreHot;      // Warm bright core derived from #FFB547
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0; // [-1, 1]
    float r = length(p);

    // Crisp physical dot core (matches the dot of ب cleanly when seated)
    float coreR = 0.088 * uScaleCore * (1.0 + uPulse * 0.08);
    float core = 1.0 - smoothstep(coreR * 0.62, coreR, r);

    // Soft cinema halo tightly around the point (amber #FFB547)
    float haloInner = exp(-r * 6.5) * 0.78;
    float haloOuter = exp(-r * 2.65) * 0.24 * (1.0 + uPulse * 0.14);

    // Subtle anamorphic micro-streak strictly horizontal on intense ignition/impact
    float streak = exp(-abs(p.y) * 42.0) * exp(-abs(p.x) * 3.4) * 0.22 * uScaleCore;

    // Loader arc: single delicate rotating light-sweep around the SAME point
    float arc = 0.0;
    if (uLoaderAmt > 0.01) {
      float ringBand = exp(-pow((r - 0.22) / 0.014, 2.0));
      float ang = atan(p.y, p.x);
      float sweep = smoothstep(0.1, 1.0, sin(ang - uLoaderSpin) * 0.5 + 0.5);
      arc = ringBand * sweep * 0.68 * uLoaderAmt;
    }

    vec3 col = vec3(0.0);
    col += uPointColor * (haloInner + haloOuter + streak + arc);
    col += mix(uPointColor, uCoreHot, 0.72) * core * 1.18;

    float alpha = clamp((core + haloInner + haloOuter + streak + arc) * uIntensity, 0.0, 1.0);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col * uIntensity, alpha);
  }
`;

export const TRAIL_VERT = /* glsl */ `
  attribute float aLife; // 1 = newest near point, 0 = oldest faded
  uniform float uPixelRatio;
  uniform float uPointSize;
  varying float vLife;

  void main() {
    vLife = aLife;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(uPointSize * mix(0.22, 1.0, aLife) * uPixelRatio * (6.0 / max(1.2, -mvPos.z)), 1.0, 26.0);
  }
`;

export const TRAIL_FRAG = /* glsl */ `
  uniform vec3 uPointColor;
  uniform float uGlobalAlpha;
  varying float vLife;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float falloff = pow(smoothstep(0.5, 0.0, r), 2.1);
    float a = falloff * pow(vLife, 1.75) * 0.58 * uGlobalAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uPointColor * (0.85 + 0.35 * vLife), a);
  }
`;

// Post-processing film grain + subtle optical vignette + transient chromatic impulse on drop
export const FILM_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.032 },
    uVignette: { value: 0.34 },
    uAberration: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uAberration;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 dir = vUv - 0.5;
      vec3 col;
      if (uAberration > 0.0001) {
        vec2 off = dir * uAberration;
        col.r = texture2D(tDiffuse, vUv + off).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, vUv - off).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Monochromatic subtle 35mm film grain (quantized time for cinematic shutter feel)
      float frameSeed = floor(uTime * 24.0) * 0.017;
      float g = (rand(vUv * vec2(1024.0, 576.0) + frameSeed) - 0.5) * uGrain;
      col += g;

      // Subtle optical edge vignette preserving pure black floor
      float vig = 1.0 - smoothstep(0.45, 1.05, length(dir * vec2(1.18, 1.08)));
      col *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
