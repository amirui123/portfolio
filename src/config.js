// Shared configuration & design tokens sourced strictly from DESIGN.md

export const COLORS = {
  bg: '#000000',
  white: '#F5F7FF',
  blue: '#3D5AFE',
  point: '#FFB547', // Strictly on the point only
};

export const TEXT = {
  greeting: 'سلام، چطوری؟',
  nameIntro: 'من امیرعلی‌ام.',
  aliasIntro: 'ولی صدام می‌کنن…',
  dragPrompt: 'نقطه‌ام رو بذار سر جاش',
  dotlessName: '\u0637\u0627\u0644\u066E', // طالٮ (dotless U+066E)
  fullName: '\u0637\u0627\u0644\u0628',    // طالب
};

// Exact scene timings from DESIGN.md (in seconds)
export const TIMING = {
  igniteStart: 0.0,
  igniteEnd: 0.8,
  greetingStart: 0.8,
  greetingEnd: 2.0,
  nameStart: 2.0,
  nameEnd: 3.2,
  aliasStart: 3.2,
  aliasEnd: 4.5,
  idleAutoDrop: 3.0,   // 3s idle -> auto travel into slot
  freezeMs: 120,       // Exact 120ms freeze on drop
};

export const INTERACTION = {
  magneticRadiusDesktop: 175,
  magneticRadiusMobile: 135,
  snapRadiusDesktop: 88,
  snapRadiusMobile: 82,
  grabRadiusDesktop: 76,
  grabRadiusMobile: 96,
};

export function detectDeviceProfile() {
  const isMobile =
    window.innerWidth < 768 ||
    window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const isLowPower = isMobile || cores <= 4;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    isMobile,
    isLowPower,
    reducedMotion,
    dprCap: isMobile ? 1.25 : 1.5,
    bloomScale: isLowPower ? 0.5 : 0.75,
    wordParticles: isMobile ? 2200 : isLowPower ? 3600 : 5400,
    dustParticles: isMobile ? 280 : isLowPower ? 520 : 860,
    trailLength: isMobile ? 28 : 44,
  };
}
