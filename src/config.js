// Shared configuration & design tokens sourced strictly from DESIGN.md + Confirmed Decisions + Revision Overrides

export const COLORS = {
  bg: '#000000',
  white: '#F5F7FF',
  blue: '#3D5AFE',
  point: '#FFB547', // Strictly on the point / Scene 5 sun only
};

export const TEXT = {
  greeting: 'سلام، چطوری؟',
  nameIntro: 'من امیرعلی‌ام.',
  aliasIntro: 'ولی صدام می‌کنن…',
  dragPrompt: 'نقطه رو بگیر و بذار اینجا',
  dotlessName: '\u0637\u0627\u0644\u066E', // طالٮ (dotless U+066E)
  fullName: '\u0637\u0627\u0644\u0628',    // طالب
  scene3Labels: ['هوش مصنوعی', 'برنامه‌نویسی', 'اختراع'],
  scene4Words: ['هیچ', 'چیزی', 'رو', 'قبول', 'ندارم،', 'مگر', 'اینکه', 'درست', 'باشه.'],
  scene6Title: 'بیا یه چیزی بسازیم',
};

// Strictly confirmed project data ONLY — NO invented facts, NO unspecified fields!
// (Persian titles can be edited right here if AmirAli prefers alternate wording.)
export const PROJECTS = [
  {
    id: 'farboo',
    titleFa: 'فاربو',
    titleEn: 'FarBoo',
    question: 'می‌شه خودت رو طراحی کنی؟',
    description: 'مسیر رشد شخصی من، در قالب یک سایت',
    status: 'در حال توسعه',
    hosting: 'GitHub Pages',
    link: 'https://amirui123.github.io/jjli/',
    depth: { x: 3.3, y: 1.7, z: 0.9, bubbleSide: 'left' },
    mobilePos: { x: 0, y: 0.20 },
  },
  {
    id: 'dynamic-island',
    titleFa: 'جزیره پویای ویندوز',
    titleEn: 'Windows Dynamic Island',
    question: 'یه فضای کوچیک چقدر می‌تونه بدونه؟',
    description: 'نوار هوشمند بالای صفحه برای ویندوز: ساعت، موزیک، اعلان و اسکرین‌شات',
    status: 'در حال طراحی و توسعه',
    depth: { x: -3.5, y: 1.15, z: -0.6, bubbleSide: 'right' },
    mobilePos: { x: 0, y: 0.355 },
  },
  {
    id: 'personal-agent',
    titleFa: 'دستیار شخصی',
    titleEn: 'Personal Agent',
    question: 'اگه دستیارت هر روز بهتر بشه چی؟',
    description: 'دستیار شخصی‌ای که قرار است از من یاد بگیرد',
    tools: 'Hermes Desktop، Groq، Gemini',
    status: 'در حال توسعه',
    depth: { x: 3.25, y: -1.55, z: 0.4, bubbleSide: 'left' },
    mobilePos: { x: 0, y: 0.51 },
  },
  {
    id: 'learning-ai',
    titleFa: 'هوش مصنوعی یادگیرنده',
    titleEn: 'Learning AI',
    question: 'از بی‌نظمی می‌شه فهم ساخت؟',
    description: 'یک هوش مصنوعی یادگیرنده با رابط کاربری خودش',
    status: 'در حال توسعه',
    depth: { x: -3.35, y: -1.9, z: -1.0, bubbleSide: 'right' },
    mobilePos: { x: 0, y: 0.665 },
  },
];

// Strictly GitHub only per Confirmed Decision #2
export const CONTACT = {
  githubUrl: 'https://github.com/amirui123',
  githubLabel: 'GitHub',
};

export const TIMING = {
  igniteStart: 0.0,
  sliceStart: 0.28,
  greetingStart: 0.85,
  nameStart: 2.52,
  aliasStart: 4.24,
  collideAt: 5.14,
  dragReadyAt: 6.45,  // Comfortably under 7.0s before drag!
  idleHintDelay: 3.0, // Ghost trail HINT only (never auto-moves dot!)
  freezeMs: 120,      // Single crisp 120ms impact frame freeze on drop
};

export const INTERACTION = {
  hitRadius: 64,
  snapRadiusDesktop: 96,
  snapRadiusMobile: 88,
  armRadiusDesktop: 125,
  armRadiusMobile: 112,
};

// Continuous 3D world layout (desktop stays horizontal+vertical; phones flow strictly vertically!)
export const WORLD = {
  s3CenterX: 10.2,    // Scene 3 desktop: right of «طالب»
  s4CenterY: -10.4,   // Scene 4 desktop: straight below Scene 3
  s5CenterX: -12.5,   // Scene 5 desktop: pan left & pull far out!
  s5CenterY: -10.4,
  // Mobile strictly vertical journey (no dizzying horizontal pans on narrow phone screens!)
  mS3CenterX: 0,
  mS3CenterY: -9.2,
  mS4CenterX: 0,
  mS4CenterY: -18.4,
  mS5CenterX: 0,
  mS5CenterY: -27.8,
  s5SkipProgress: 0.72, // Skip jumps straight to Scene 5 projects
};

export function getSceneCoords(isMobile) {
  if (isMobile) {
    return {
      s3x: WORLD.mS3CenterX,
      s3y: WORLD.mS3CenterY,
      s4x: WORLD.mS4CenterX,
      s4y: WORLD.mS4CenterY,
      s5x: WORLD.mS5CenterX,
      s5y: WORLD.mS5CenterY,
    };
  }
  return {
    s3x: WORLD.s3CenterX,
    s3y: 0,
    s4x: WORLD.s3CenterX,
    s4y: WORLD.s4CenterY,
    s5x: WORLD.s5CenterX,
    s5y: WORLD.s5CenterY,
  };
}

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
    dprCap: isMobile ? 2.0 : 1.5,
    wordParticles: isMobile ? 1650 : isLowPower ? 1650 : 2200,
    dustParticles: isMobile ? 160 : isLowPower ? 160 : 240,
    sphereParticles: isMobile ? 96 : 112,
    trailLength: isMobile ? 28 : 34,
  };
}
