// Living mechanisms for Scene 5: "Every project is a question".
// Strictly ONLY ONE mechanism animates at a time (start() stops any previous one).
// Respects prefers-reduced-motion cleanly (static settled state with zero loop overhead).

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export class QuestionMechanisms {
  constructor(reducedMotion = false) {
    this.reducedMotion = reducedMotion;
    this.activeStop = null;
    this.activeId = null;
  }

  stop() {
    if (this.activeStop) {
      this.activeStop();
      this.activeStop = null;
    }
    this.activeId = null;
  }

  /**
   * Builds and starts the living mechanism inside `container` for `projectId`.
   * Automatically stops any previously running mechanism first.
   */
  activate(projectId, container) {
    this.stop();
    if (!container) return;
    container.innerHTML = '';
    this.activeId = projectId;

    if (projectId === 'farboo') {
      this.activeStop = this._runStepsMechanism(container);
    } else if (projectId === 'dynamic-island') {
      this.activeStop = this._runCapsuleMechanism(container);
    } else if (projectId === 'personal-agent') {
      this.activeStop = this._runRewireMechanism(container);
    } else if (projectId === 'learning-ai') {
      this.activeStop = this._runOrganiseMechanism(container);
    }
  }

  // FarBoo: steps of light build upward
  _runStepsMechanism(container) {
    const svg = createSvgEl('svg', { viewBox: '0 0 220 96', class: 'mech-svg mech-steps', 'aria-hidden': 'true' });
    const count = 6;
    const bars = [];
    for (let i = 0; i < count; i++) {
      const w = 36 + i * 24;
      const x = 18 + i * 12;
      const y = 78 - i * 13;
      const rect = createSvgEl('rect', {
        x, y, width: w, height: 6, rx: 3,
        fill: i === count - 1 ? '#F5F7FF' : 'rgba(61, 90, 254, 0.88)',
        opacity: this.reducedMotion ? (0.45 + i * 0.1) : 0,
      });
      rect.style.transformOrigin = `${x}px ${y + 3}px`;
      rect.style.transform = this.reducedMotion ? 'scaleX(1)' : 'scaleX(0.1)';
      rect.style.transition = 'opacity 0.35s ease, transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)';
      svg.appendChild(rect);
      bars.push(rect);
    }
    container.appendChild(svg);

    if (this.reducedMotion) return () => {};

    let step = 0;
    const tick = () => {
      for (let i = 0; i < bars.length; i++) {
        const lit = i <= step;
        bars[i].setAttribute('opacity', lit ? String(0.52 + (i / bars.length) * 0.48) : '0.12');
        bars[i].style.transform = lit ? 'scaleX(1)' : 'scaleX(0.2)';
        bars[i].setAttribute('fill', i === step ? '#F5F7FF' : 'rgba(61, 90, 254, 0.82)');
      }
      step = (step + 1) % (count + 2);
    };
    tick();
    const id = window.setInterval(tick, 380);
    return () => window.clearInterval(id);
  }

  // Windows Dynamic Island: a capsule stretches and morphs
  _runCapsuleMechanism(container) {
    const wrap = document.createElement('div');
    wrap.className = 'mech-capsule-wrap';
    wrap.setAttribute('aria-hidden', 'true');

    const pill = document.createElement('div');
    pill.className = 'mech-capsule';
    const bars = document.createElement('div');
    bars.className = 'mech-wave';
    for (let i = 0; i < 5; i++) {
      bars.appendChild(document.createElement('i'));
    }
    const dot = document.createElement('span');
    dot.className = 'mech-pill-dot';
    const time = document.createElement('span');
    time.className = 'mech-pill-line';
    pill.append(dot, time, bars);
    wrap.appendChild(pill);
    container.appendChild(wrap);

    if (this.reducedMotion) {
      pill.classList.add('is-expanded');
      return () => {};
    }

    let phase = 0;
    const states = ['is-compact', 'is-wide', 'is-expanded'];
    const apply = () => {
      pill.classList.remove(...states);
      pill.classList.add(states[phase]);
      phase = (phase + 1) % states.length;
    };
    apply();
    const id = window.setInterval(apply, 950);
    return () => window.clearInterval(id);
  }

  // Personal Agent: nodes rewire themselves
  _runRewireMechanism(container) {
    const svg = createSvgEl('svg', { viewBox: '0 0 220 96', class: 'mech-svg mech-rewire', 'aria-hidden': 'true' });
    const nodes = [
      [34, 48], [80, 20], [82, 76], [136, 22], [138, 76], [186, 48],
    ];
    const allEdges = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const line = createSvgEl('line', {
          x1: nodes[i][0], y1: nodes[i][1], x2: nodes[j][0], y2: nodes[j][1],
          stroke: 'rgba(61, 90, 254, 0.2)', 'stroke-width': 1.2,
        });
        line.style.transition = 'stroke 0.45s ease, stroke-width 0.45s ease, opacity 0.45s ease';
        svg.appendChild(line);
        allEdges.push({ line, i, j });
      }
    }
    const circles = nodes.map(([cx, cy], idx) => {
      const c = createSvgEl('circle', {
        cx, cy, r: idx === 0 || idx === 5 ? 5.5 : 4.2,
        fill: '#F5F7FF', opacity: 0.9,
      });
      svg.appendChild(c);
      return c;
    });
    container.appendChild(svg);

    const patterns = [
      [0, 1, 3, 5],
      [0, 2, 4, 5],
      [0, 1, 4, 5],
      [0, 2, 3, 5],
    ];
    let patIdx = 0;

    const apply = () => {
      const pathNodes = patterns[patIdx % patterns.length];
      for (const e of allEdges) {
        let onPath = false;
        for (let k = 0; k < pathNodes.length - 1; k++) {
          const a = pathNodes[k], b = pathNodes[k + 1];
          if ((e.i === a && e.j === b) || (e.i === b && e.j === a)) onPath = true;
        }
        e.line.setAttribute('stroke', onPath ? '#F5F7FF' : 'rgba(61, 90, 254, 0.16)');
        e.line.setAttribute('stroke-width', onPath ? 2.1 : 1.0);
        e.line.setAttribute('opacity', onPath ? 0.95 : 0.45);
      }
      circles.forEach((c, idx) => {
        c.setAttribute('fill', pathNodes.includes(idx) ? '#F5F7FF' : 'rgba(61, 90, 254, 0.65)');
      });
      patIdx++;
    };
    apply();
    if (this.reducedMotion) return () => {};
    const id = window.setInterval(apply, 780);
    return () => window.clearInterval(id);
  }

  // Learning AI: chaotic particles organise into a crisp lattice grid
  _runOrganiseMechanism(container) {
    const svg = createSvgEl('svg', { viewBox: '0 0 220 96', class: 'mech-svg mech-organise', 'aria-hidden': 'true' });
    const cols = 8;
    const rows = 4;
    const dots = [];
    for (let i = 0; i < cols * rows; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const gx = 32 + c * 22;
      const gy = 18 + r * 20;
      const seed = Math.sin((i + 1) * 91.3) * 43758.5;
      const frac = seed - Math.floor(seed);
      const seed2 = Math.sin((i + 1) * 147.7) * 29183.1;
      const frac2 = seed2 - Math.floor(seed2);
      const cx = 20 + frac * 180;
      const cy = 10 + frac2 * 76;

      const dot = createSvgEl('circle', {
        cx: gx, cy: gy, r: 2.6,
        fill: (i % 3 === 0) ? '#3D5AFE' : '#F5F7FF',
      });
      dot.style.transition = 'transform 0.9s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.6s ease';
      svg.appendChild(dot);
      dots.push({ el: dot, dx: cx - gx, dy: cy - gy });
    }
    container.appendChild(svg);

    if (this.reducedMotion) return () => {};

    let organised = false;
    const toggle = () => {
      organised = !organised;
      for (const d of dots) {
        d.el.style.transform = organised
          ? 'translate3d(0px, 0px, 0px)'
          : `translate3d(${d.dx.toFixed(1)}px, ${d.dy.toFixed(1)}px, 0px)`;
        d.el.setAttribute('opacity', organised ? '0.96' : '0.48');
      }
    };
    toggle();
    window.setTimeout(toggle, 420);
    const id = window.setInterval(toggle, 1350);
    return () => window.clearInterval(id);
  }
}
