// Font loader & canvas-based Persian text particle sampler.
// Never splits Persian words into letters: always renders the full connected word on canvas.

import { TEXT } from './config.js';

export async function waitForFonts() {
  const required = [
    '700 120px "Alexandria"',
    '600 72px "Alexandria"',
    '500 36px "Alexandria"',
    '400 20px "Vazirmatn"',
  ];

  const loadPromise = Promise.allSettled(
    required.map((spec) => document.fonts.load(spec, 'سلام طالب طالٮ امیرعلی'))
  ).then(() => document.fonts.ready);

  // Cap waiting so a slow font CDN never traps the loader forever
  const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 4500));
  await Promise.race([loadPromise, timeoutPromise]);

  const loadedFamilies = new Set(
    [...document.fonts]
      .filter((f) => f.status === 'loaded')
      .map((f) => f.family.replace(/["']/g, ''))
  );

  return {
    alexandria: loadedFamilies.has('Alexandria'),
    vazirmatn: loadedFamilies.has('Vazirmatn'),
    loadedCount: [...document.fonts].filter((f) => f.status === 'loaded').length,
  };
}

/**
 * Renders both «طالٮ» (U+066E) and «طالب» onto identical offscreen canvases.
 * Computes:
 *   1) Crisp edge-emphasized particle targets from «طالٮ»
 *   2) Exact dot centroid from pixels present in «طالب» and absent in «طالٮ»
 *   3) Exact bounding metrics to keep world sizing balanced on desktop & mobile
 */
export function samplePersianWordParticles({ count, isMobile }) {
  const canvasW = isMobile ? 960 : 1440;
  const canvasH = isMobile ? 420 : 580;
  const fontSize = isMobile ? 235 : 340;
  const fontSpec = `700 ${fontSize}px "Alexandria", "Vazirmatn", sans-serif`;
  const centerX = canvasW / 2;
  const baselineY = Math.round(canvasH * 0.65);

  const makeCanvas = () => {
    const c = document.createElement('canvas');
    c.width = canvasW;
    c.height = canvasH;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, canvasW, canvasH);
    ctx.direction = 'rtl';
    ctx.font = fontSpec;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFFFFF';
    return { c, ctx };
  };

  const dotless = makeCanvas();
  dotless.ctx.fillText(TEXT.dotlessName, centerX, baselineY);
  const dotlessImg = dotless.ctx.getImageData(0, 0, canvasW, canvasH).data;

  const dotted = makeCanvas();
  dotted.ctx.fillText(TEXT.fullName, centerX, baselineY);
  const dottedImg = dotted.ctx.getImageData(0, 0, canvasW, canvasH).data;

  // 1. Measure word bounding box from dotless canvas
  let minX = canvasW, maxX = 0, minY = canvasH, maxY = 0;
  for (let y = 0; y < canvasH; y++) {
    const rowOff = y * canvasW;
    for (let x = 0; x < canvasW; x++) {
      if (dotlessImg[(rowOff + x) * 4 + 3] > 120) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fallback guard if canvas ever stayed blank
  if (maxX <= minX || maxY <= minY) {
    minX = canvasW * 0.25;
    maxX = canvasW * 0.75;
    minY = canvasH * 0.25;
    maxY = canvasH * 0.65;
  }

  const wordCenterX = (minX + maxX) * 0.5;
  const wordCenterY = (minY + maxY) * 0.5;
  const wordW = maxX - minX;
  const wordH = maxY - minY;

  // 2. Locate exact dot center from (dotted - dotless)
  let dotSumX = 0, dotSumY = 0, dotCount = 0;
  let dMinX = canvasW, dMaxX = 0, dMinY = canvasH, dMaxY = 0;
  for (let y = 0; y < canvasH; y++) {
    const rowOff = y * canvasW;
    for (let x = 0; x < canvasW; x++) {
      const idx = (rowOff + x) * 4 + 3;
      const diff = dottedImg[idx] - dotlessImg[idx];
      if (diff > 100) {
        dotSumX += x;
        dotSumY += y;
        dotCount++;
        if (x < dMinX) dMinX = x;
        if (x > dMaxX) dMaxX = x;
        if (y < dMinY) dMinY = y;
        if (y > dMaxY) dMaxY = y;
      }
    }
  }

  const hasExactDotDiff = dotCount > 30;
  const dotCanvasX = hasExactDotDiff ? dotSumX / dotCount : minX + wordW * 0.14;
  const dotCanvasY = hasExactDotDiff ? dotSumY / dotCount : maxY + wordH * 0.24;
  const dotCanvasRadius = hasExactDotDiff ? Math.max(dMaxX - dMinX, dMaxY - dMinY) * 0.5 : wordH * 0.1;

  // 3. Collect edge pixels & interior pixels from dotless word
  const edgeCandidates = [];
  const fillCandidates = [];
  const step = isMobile ? 3 : 2;

  for (let y = minY; y <= maxY; y += step) {
    for (let x = minX; x <= maxX; x += step) {
      const a = dotlessImg[(y * canvasW + x) * 4 + 3];
      if (a < 130) continue;

      // Sample 4 neighbors to detect crisp outline edge
      const aL = x > 1 ? dotlessImg[(y * canvasW + (x - 2)) * 4 + 3] : 0;
      const aR = x < canvasW - 2 ? dotlessImg[(y * canvasW + (x + 2)) * 4 + 3] : 0;
      const aU = y > 1 ? dotlessImg[((y - 2) * canvasW + x) * 4 + 3] : 0;
      const aD = y < canvasH - 2 ? dotlessImg[((y + 2) * canvasW + x) * 4 + 3] : 0;

      const isEdge = aL < 120 || aR < 120 || aU < 120 || aD < 120;
      const nx = (x - wordCenterX) / wordW; // [-0.5, +0.5]
      const ny = (wordCenterY - y) / wordW; // flip Y for WebGL, scaled by wordW

      if (isEdge) {
        edgeCandidates.push([nx, ny, 1.0]);
      } else {
        fillCandidates.push([nx, ny, 0.0]);
      }
    }
  }

  // Shuffle deterministically-ish (fast Fisher-Yates) for uniform density
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };
  shuffle(edgeCandidates);
  shuffle(fillCandidates);

  const edgeTargetCount = Math.min(edgeCandidates.length, Math.floor(count * 0.44));
  const fillTargetCount = Math.max(0, count - edgeTargetCount);

  const positions = new Float32Array(count * 3); // normalized to wordW = 1
  const scatter = new Float32Array(count * 3);
  const edgeAttr = new Float32Array(count);
  const seeds = new Float32Array(count);

  const pick = (i) => {
    if (i < edgeTargetCount) {
      return edgeCandidates[i % edgeCandidates.length];
    }
    if (fillCandidates.length > 0) {
      return fillCandidates[(i - edgeTargetCount) % fillCandidates.length];
    }
    return edgeCandidates[i % edgeCandidates.length] || [0, 0, 1];
  };

  for (let i = 0; i < count; i++) {
    const p = pick(i);
    const jx = (Math.random() - 0.5) * (p[2] > 0.5 ? 0.0012 : 0.0042);
    const jy = (Math.random() - 0.5) * (p[2] > 0.5 ? 0.0012 : 0.0042);
    const jz = (Math.random() - 0.5) * 0.025;

    positions[i * 3] = p[0] + jx;
    positions[i * 3 + 1] = p[1] + jy;
    positions[i * 3 + 2] = jz;

    // Wide cinematic swirl scatter in 3D space (oriented away from the center dot)
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.55 + Math.pow(Math.random(), 0.72) * 1.45;
    scatter[i * 3] = Math.cos(angle) * radius * 1.3;
    scatter[i * 3 + 1] = Math.sin(angle) * radius * 0.72 + (Math.random() - 0.5) * 0.35;
    scatter[i * 3 + 2] = (Math.random() - 0.3) * 1.6;

    edgeAttr[i] = p[2];
    seeds[i] = Math.random();
  }

  return {
    positions,
    scatter,
    edgeAttr,
    seeds,
    count,
    aspect: wordH / wordW,
    dotNormalized: {
      x: (dotCanvasX - wordCenterX) / wordW,
      y: (wordCenterY - dotCanvasY) / wordW,
      radiusNorm: dotCanvasRadius / wordW,
    },
    diagnostics: {
      hasExactDotDiff,
      dotDiffPixels: dotCount,
      edgeCandidates: edgeCandidates.length,
      fillCandidates: fillCandidates.length,
      wordAspect: +(wordH / wordW).toFixed(3),
    },
  };
}
