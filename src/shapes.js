// Procedural 3D particle morph targets for Scene 3:
// AI («هوش مصنوعی»), Programming («برنامه‌نویسی»), Inventing («اختراع»).
// All return flat Float32Array(count * 3) centered around origin (scale ~1.0 = ~2.4 world units).

function seeded(i, salt = 1) {
  const x = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Shape 1: AI — 3D neural constellation sphere with Fibonacci hubs,
 * synaptic filaments connecting nearby hubs, and a subtle tilted orbit ring.
 */
export function buildAIShape(count) {
  const out = new Float32Array(count * 3);

  // 18 Fibonacci sphere hub nodes
  const hubs = [];
  const hubCount = 18;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let h = 0; h < hubCount; h++) {
    const y = 1 - (h / (hubCount - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * h;
    const radius = 0.88 + (h % 3 === 0 ? 0.16 : -0.05);
    hubs.push([Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius]);
  }
  // Core hub at center
  hubs.push([0, 0, 0]);

  // Build nearest-neighbor synaptic edges
  const edges = [];
  for (let a = 0; a < hubs.length; a++) {
    for (let b = a + 1; b < hubs.length; b++) {
      const dx = hubs[a][0] - hubs[b][0];
      const dy = hubs[a][1] - hubs[b][1];
      const dz = hubs[a][2] - hubs[b][2];
      const d = Math.hypot(dx, dy, dz);
      if (d < 1.05) edges.push([hubs[a], hubs[b]]);
    }
  }

  for (let i = 0; i < count; i++) {
    const u = seeded(i, 1);
    const v = seeded(i, 2);
    const w = seeded(i, 3);
    let x = 0, y = 0, z = 0;

    if (i < count * 0.28) {
      // Crisp glowing hub clusters
      const h = hubs[i % hubs.length];
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const rad = Math.pow(w, 0.7) * 0.14;
      x = h[0] + Math.sin(phi) * Math.cos(theta) * rad;
      y = h[1] + Math.sin(phi) * Math.sin(theta) * rad;
      z = h[2] + Math.cos(phi) * rad;
    } else if (i < count * 0.82) {
      // Synaptic curved filaments joining hubs
      const e = edges[i % edges.length];
      const t = u;
      const bulge = Math.sin(t * Math.PI) * 0.08 * (w > 0.5 ? 1 : -1);
      x = e[0][0] + (e[1][0] - e[0][0]) * t + (v - 0.5) * 0.025;
      y = e[0][1] + (e[1][1] - e[0][1]) * t + bulge;
      z = e[0][2] + (e[1][2] - e[0][2]) * t + (w - 0.5) * 0.025;
    } else {
      // Tilted equatorial data orbit ring
      const ang = (i / (count * 0.18)) * Math.PI * 2 + u * 0.06;
      const rr = 1.24 + (v - 0.5) * 0.06;
      const rx = Math.cos(ang) * rr;
      const rz = Math.sin(ang) * rr;
      const tilt = 0.36;
      x = rx;
      y = rz * Math.sin(tilt) + (w - 0.5) * 0.02;
      z = rz * Math.cos(tilt);
    }

    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }
  return out;
}

/**
 * Shape 2: Programming — Crisp 3D `< / >` angle-bracket prism
 * framed by structured indented code-line bars in staggered Z planes.
 */
export function buildCodeShape(count) {
  const out = new Float32Array(count * 3);

  // Define crisp polyline segments: [x1,y1,z1, x2,y2,z2]
  const segs = [
    // Left angle bracket <
    [-1.12, 0.0, 0.06, -0.56, 0.56, 0.06],
    [-1.12, 0.0, 0.06, -0.56, -0.56, 0.06],
    // Right angle bracket >
    [1.12, 0.0, 0.06, 0.56, 0.56, 0.06],
    [1.12, 0.0, 0.06, 0.56, -0.56, 0.06],
    // Center forward slash /
    [-0.18, -0.68, 0.16, 0.18, 0.68, 0.16],
    // Outer precision frame corners (back plane)
    [-1.36, 0.78, -0.26, -0.96, 0.78, -0.26],
    [-1.36, 0.78, -0.26, -1.36, 0.42, -0.26],
    [1.36, 0.78, -0.26, 0.96, 0.78, -0.26],
    [1.36, 0.78, -0.26, 1.36, 0.42, -0.26],
    [-1.36, -0.78, -0.26, -0.96, -0.78, -0.26],
    [-1.36, -0.78, -0.26, -1.36, -0.42, -0.26],
    [1.36, -0.78, -0.26, 0.96, -0.78, -0.26],
    [1.36, -0.78, -0.26, 1.36, -0.42, -0.26],
    // Subtle indented syntax bar lines (deep plane)
    [-0.85, 0.92, -0.42, -0.18, 0.92, -0.42],
    [-0.02, 0.92, -0.42, 0.62, 0.92, -0.42],
    [-0.65, -0.92, -0.42, 0.12, -0.92, -0.42],
    [0.28, -0.92, -0.42, 0.85, -0.92, -0.42],
  ];

  // Weight core `< / >` segments more heavily so silhouette is unmistakable
  const pickSeg = (i, r) => {
    if (r < 0.72) return segs[i % 5];
    return segs[5 + (i % (segs.length - 5))];
  };

  for (let i = 0; i < count; i++) {
    const u = seeded(i, 11);
    const v = seeded(i, 12);
    const w = seeded(i, 13);
    const s = pickSeg(i, seeded(i, 14));
    const thickness = s[2] > 0 ? 0.068 : 0.028;

    out[i * 3] = s[0] + (s[3] - s[0]) * u + (v - 0.5) * thickness;
    out[i * 3 + 1] = s[1] + (s[4] - s[1]) * u + (w - 0.5) * thickness;
    out[i * 3 + 2] = s[2] + (s[5] - s[2]) * u + (seeded(i, 15) - 0.5) * 0.06;
  }
  return out;
}

/**
 * Shape 3: Inventing — Precision 12-tooth kinetic gear + inner compass spokes
 * + concentric drafting ring radiating around the warm #FFB547 fulcrum.
 */
export function buildInventShape(count) {
  const out = new Float32Array(count * 3);
  const teeth = 12;

  for (let i = 0; i < count; i++) {
    const u = seeded(i, 21);
    const v = seeded(i, 22);
    const w = seeded(i, 23);
    let x = 0, y = 0, z = 0;

    if (i < count * 0.52) {
      // Crisp 12-tooth outer gear perimeter
      const ang = (i / (count * 0.52)) * Math.PI * 2;
      const toothPhase = ((ang * teeth) / (Math.PI * 2)) % 1;
      const isTooth = toothPhase < 0.42;
      const baseR = isTooth ? 1.06 : 0.84;
      const r = baseR + (u - 0.5) * (isTooth ? 0.05 : 0.04);
      x = Math.cos(ang) * r;
      y = Math.sin(ang) * r;
      z = (v - 0.5) * 0.14;
    } else if (i < count * 0.72) {
      // Inner precision ring
      const ang = u * Math.PI * 2;
      const r = 0.52 + (v - 0.5) * 0.045;
      x = Math.cos(ang) * r;
      y = Math.sin(ang) * r;
      z = 0.08 + (w - 0.5) * 0.05;
    } else if (i < count * 0.86) {
      // 6 radial compass spokes connecting hub -> gear
      const spoke = i % 6;
      const ang = (spoke / 6) * Math.PI * 2 + (w - 0.5) * 0.04;
      const r = 0.2 + u * 0.64;
      x = Math.cos(ang) * r;
      y = Math.sin(ang) * r;
      z = 0.02 + (v - 0.5) * 0.04;
    } else {
      // Outer dashed drafting caliper ticks in back depth plane
      const tick = i % 24;
      const ang = (tick / 24) * Math.PI * 2;
      const r = 1.24 + u * (tick % 3 === 0 ? 0.16 : 0.07);
      x = Math.cos(ang) * r;
      y = Math.sin(ang) * r;
      z = -0.22 + (v - 0.5) * 0.03;
    }

    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }
  return out;
}

/**
 * Unique lightweight particle motif inside each Scene 5 project glass sphere
 * (zero fake screenshots — abstract geometric signature per project).
 */
export function buildProjectMotif(motif, count) {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const u = seeded(i, 31);
    const v = seeded(i, 32);
    let x = 0, y = 0, z = 0;

    if (motif === 'growth') {
      // FarBoo: Ascending double-helix growth path rising inside the sphere
      const turns = t * Math.PI * 5;
      const strand = i % 2 === 0 ? 1 : -1;
      const rad = 0.24 + t * 0.28;
      x = Math.cos(turns) * rad * strand;
      y = (t - 0.5) * 1.15;
      z = Math.sin(turns) * rad * strand;
    } else if (motif === 'island') {
      // Windows Dynamic Island: sleek horizontal top pill + subtle sound-bar wave ticks
      if (t < 0.72) {
        const ang = (t / 0.72) * Math.PI * 2;
        x = Math.cos(ang) * 0.56;
        y = 0.14 + Math.sin(ang) * 0.16;
        z = (u - 0.5) * 0.12;
      } else {
        const bar = i % 7;
        x = (bar - 3) * 0.11;
        y = -0.22 + (u - 0.5) * (0.14 + (bar % 2) * 0.2);
        z = (v - 0.5) * 0.08;
      }
    } else if (motif === 'agent') {
      // Personal Agent: central hub + 3 orbital satellite nodes (clean triad)
      const group = i % 4;
      if (group === 0) {
        const th = u * Math.PI * 2;
        const ph = Math.acos(2 * v - 1);
        const r = 0.19;
        x = Math.sin(ph) * Math.cos(th) * r;
        y = Math.sin(ph) * Math.sin(th) * r;
        z = Math.cos(ph) * r;
      } else {
        const a = ((group - 1) / 3) * Math.PI * 2;
        const cx = Math.cos(a) * 0.48;
        const cy = Math.sin(a) * 0.34;
        const cz = Math.sin(a * 1.5) * 0.22;
        x = cx + (u - 0.5) * 0.16;
        y = cy + (v - 0.5) * 0.16;
        z = cz + (seeded(i, 33) - 0.5) * 0.16;
      }
    } else {
      // Learning AI: pulsing concentric self-organizing neural rings
      const ring = i % 3;
      const ang = t * Math.PI * 2 * (ring + 1);
      const r = 0.22 + ring * 0.18;
      const tilt = (ring - 1) * 0.52;
      const rx = Math.cos(ang) * r;
      const ry = Math.sin(ang) * r;
      x = rx;
      y = ry * Math.cos(tilt);
      z = ry * Math.sin(tilt);
    }

    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }
  return out;
}
