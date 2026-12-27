(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // State internal untuk animasi smooth & pembatalan frame lama
  let brandRaf = 0;
  let splineRaf = 0;
  let volRaf = 0;
  let pieRaf = 0;
  let pieState = {
    mode: null,
    items: [],       // [{ label, frac, value, colorTop, colorMid, colorSide, ink }]
    depth: 0,
    hoverIdx: -1,
    hoverOffsets: [],
    onHover: null,
    themeKey: 'default'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function elSvg(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#000000').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    return {
      r: parseInt(full.slice(0, 2), 16) || 0,
      g: parseInt(full.slice(2, 4), 16) || 0,
      b: parseInt(full.slice(4, 6), 16) || 0
    };
  }

  function rgbToHex({ r, g, b }) {
    const toH = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return `#${toH(r)}${toH(g)}${toH(b)}`;
  }

  function lerpColor(c1, c2, t) {
    const a = hexToRgb(c1);
    const b = hexToRgb(c2);
    return rgbToHex({
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t
    });
  }

  function shadeHex(hex, factor) {
    const { r, g, b } = hexToRgb(hex);
    if (factor >= 0) {
      return rgbToHex({
        r: r + (255 - r) * factor,
        g: g + (255 - g) * factor,
        b: b + (255 - b) * factor
      });
    }
    const f = 1 + factor;
    return rgbToHex({ r: r * f, g: g * f, b: b * f });
  }

  function fmtNum(n) {
    return Math.round(Number(n) || 0).toLocaleString('id-ID');
  }

  function fmtRp(n) {
    return 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  }

  function fmtRpShort(n) {
    const v = Number(n) || 0;
    if (v >= 1_000_000) return `Rp${(v / 1_000_000).toFixed(2).replace('.', ',')} jt`;
    if (v >= 1_000) return `Rp${Math.round(v / 1_000)} rb`;
    return fmtRp(v);
  }

  function fmtPct(n) {
    return `${(Number(n) || 0).toFixed(1).replace('.', ',')}%`;
  }

  function showTooltip(clientX, clientY, html, isLightSurface = false) {
    const tt = document.getElementById('chartTooltip');
    if (!tt) return;
    tt.innerHTML = html;
    tt.classList.toggle('is-light', !!isLightSurface);
    tt.classList.add('is-visible');
    tt.setAttribute('aria-hidden', 'false');

    const pad = 12;
    const offset = 14;
    const rect = tt.getBoundingClientRect();
    let left = clientX + offset;
    let top = clientY - rect.height - offset;

    if (left + rect.width > window.innerWidth - pad) {
      left = clientX - rect.width - offset;
    }
    if (left < pad) left = pad;
    if (top < pad) {
      top = Math.min(window.innerHeight - rect.height - pad, clientY + offset + 4);
    }
    tt.style.left = `${Math.round(left)}px`;
    tt.style.top = `${Math.round(top)}px`;
  }

  function hideTooltip() {
    const tt = document.getElementById('chartTooltip');
    if (!tt) return;
    tt.classList.remove('is-visible');
    tt.setAttribute('aria-hidden', 'true');
  }

  function renderBrandBars(container, rows, options = {}) {
    if (!container) return;
    if (brandRaf) {
      cancelAnimationFrame(brandRaf);
      brandRaf = 0;
    }
    hideTooltip();

    if (!rows || !rows.length) {
      container.innerHTML = '';
      return;
    }

    const mode = options.mode || 'count';
    const colors = options.colors || ['#0a0a0a'];
    const maxVal = Math.max(1, ...rows.map(r => r.metric));
    const midVal = mode === 'count' ? Math.round(maxVal / 2) : maxVal / 2;

    const listHtml = rows.map((r, i) => {
      const pct = Math.max(2, (r.metric / maxVal) * 100);
      const color = colors[Math.min(i, colors.length - 1)];
      const valText = mode === 'count' ? `${fmtNum(r.metric)} SKU` : fmtRpShort(r.metric);
      const stepDelay = prefersReducedMotion ? 0 : i * 58;
      return `
        <div class="bb-row" role="button" tabindex="0" data-idx="${i}" data-brand="${escapeHtml(r.brand)}" style="--step-delay:${stepDelay}ms">
          <span class="bb-label" title="${escapeHtml(r.brand)}">${escapeHtml(r.brand)}</span>
          <div class="bb-track">
            <div class="bb-fill" style="--bar-pct:${pct.toFixed(2)}%; --bar-color:${color};"></div>
          </div>
          <span class="bb-val">${valText}</span>
        </div>
      `;
    }).join('');

    const midText = mode === 'count' ? fmtNum(midVal) : fmtRpShort(midVal);
    const maxText = mode === 'count' ? `${fmtNum(maxVal)} SKU` : fmtRpShort(maxVal);

    // Kosongkan dulu agar benar-benar mulai dari kosong tiap filter
    container.innerHTML = `
      <div class="bb-list" id="bbListInner">${listHtml}</div>
      <div class="bb-axis" aria-hidden="true">
        <div class="bb-axis-ticks">
          <span>0</span>
          <span>${midText}</span>
          <span>${maxText}</span>
        </div>
      </div>
    `;

    const listEl = container.querySelector('#bbListInner');
    if (prefersReducedMotion) {
      listEl.classList.add('is-shown');
    } else {
      brandRaf = requestAnimationFrame(() => {
        brandRaf = requestAnimationFrame(() => {
          listEl.classList.add('is-shown');
          brandRaf = 0;
        });
      });
    }

    // Event tooltip & click filter brand
    const bindRow = (rowEl) => {
      const idx = Number(rowEl.dataset.idx);
      const d = rows[idx];
      if (!d) return;
      const tipHtml = `
        <div class="tt-title">${escapeHtml(d.brand)}</div>
        <div class="tt-row"><span>Jumlah SKU</span><strong>${fmtNum(d.count)} produk</strong></div>
        <div class="tt-row"><span>Rata-rata Harga</span><strong>${fmtRp(d.avgPrice)}</strong></div>
        <div class="tt-row"><span>Median Harga</span><strong>${fmtRp(d.medianPrice)}</strong></div>
        <div class="tt-row"><span>Rata-rata/mL</span><strong>${fmtRp(d.avgPpm)}</strong></div>
        <div class="tt-hint">Klik untuk memfilter brand ini</div>
      `;
      rowEl.addEventListener('pointermove', (e) => showTooltip(e.clientX, e.clientY, tipHtml, false));
      rowEl.addEventListener('pointerleave', hideTooltip);
      rowEl.addEventListener('click', () => {
        hideTooltip();
        if (typeof options.onBrandClick === 'function') options.onBrandClick(d.brand);
      });
      rowEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          hideTooltip();
          if (typeof options.onBrandClick === 'function') options.onBrandClick(d.brand);
        }
      });
    };
    container.querySelectorAll('.bb-row').forEach(bindRow);
  }

  function computeMonotoneTangents(pts) {
    const n = pts.length;
    if (n <= 1) return [0];
    const dx = [];
    const m = [];
    for (let i = 0; i < n - 1; i++) {
      dx[i] = pts[i + 1].x - pts[i].x || 1;
      m[i] = (pts[i + 1].y - pts[i].y) / dx[i];
    }
    const tangents = new Array(n).fill(0);
    tangents[0] = m[0];
    tangents[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (m[i - 1] * m[i] <= 0) {
        tangents[i] = 0;
      } else {
        tangents[i] = (m[i - 1] + m[i]) / 2;
      }
    }
    // Fritsch-Carlson overshoot limiter
    for (let i = 0; i < n - 1; i++) {
      if (Math.abs(m[i]) < 1e-9) {
        tangents[i] = 0;
        tangents[i + 1] = 0;
      } else {
        const a = tangents[i] / m[i];
        const b = tangents[i + 1] / m[i];
        const s = a * a + b * b;
        if (s > 9) {
          const tau = 3 / Math.sqrt(s);
          tangents[i] = tau * a * m[i];
          tangents[i + 1] = tau * b * m[i];
        }
      }
    }
    return tangents;
  }

  function buildSplineSegments(pts, yMin, yMax) {
    if (pts.length < 2) return [];
    const tangents = computeMonotoneTangents(pts);
    const clampY = (y) => Math.max(yMin, Math.min(yMax, y));
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const h = (p1.x - p0.x) / 3;
      segs.push({
        p0,
        c1: { x: p0.x + h, y: clampY(p0.y + tangents[i] * h) },
        c2: { x: p1.x - h, y: clampY(p1.y - tangents[i + 1] * h) },
        p1
      });
    }
    return segs;
  }

  function evalCubicPoint(seg, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    return {
      x: uu * u * seg.p0.x + 3 * uu * t * seg.c1.x + 3 * u * tt * seg.c2.x + tt * t * seg.p1.x,
      y: uu * u * seg.p0.y + 3 * uu * t * seg.c1.y + 3 * u * tt * seg.c2.y + tt * t * seg.p1.y
    };
  }

  function sampleSplineYAtX(segs, pts, targetX) {
    if (!pts.length) return 0;
    if (pts.length === 1 || !segs.length) return pts[0].y;
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (targetX <= seg.p1.x || i === segs.length - 1) {
        const span = seg.p1.x - seg.p0.x || 1;
        const t = Math.max(0, Math.min(1, (targetX - seg.p0.x) / span));
        return evalCubicPoint(seg, t).y;
      }
    }
    return pts[pts.length - 1].y;
  }

  function renderTrendSpline(container, series, options = {}) {
    if (!container) return;
    if (splineRaf) {
      cancelAnimationFrame(splineRaf);
      splineRaf = 0;
    }
    hideTooltip();

    if (!series || !series.length) {
      container.innerHTML = '';
      return;
    }

    const mode = options.mode || 'priceBin';
    const stroke = options.stroke || '#0a0a0a';
    const gradTop = options.gradTop || 'rgba(10,10,10,0.24)';
    const gradMid = options.gradMid || 'rgba(10,10,10,0.08)';
    const gradBot = options.gradBot || 'rgba(10,10,10,0.00)';
    const pointBg = options.pointBg || '#ffffff';

    const W = 340;
    const H = 196;
    const padL = 44;
    const padR = 16;
    const padT = 28;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;

    const rawMax = Math.max(1, ...series.map(s => s.value));
    const niceStep = mode === 'priceBin'
      ? Math.max(1, Math.ceil(rawMax / 2 / 5) * 5)
      : Math.max(10000, Math.ceil(rawMax / 2 / 25000) * 25000);
    const maxY = niceStep * 2;

    const pts = series.map((d, i) => {
      const x = series.length === 1
        ? padL + plotW / 2
        : padL + (i / (series.length - 1)) * plotW;
      const y = baseY - (d.value / maxY) * plotH;
      return { ...d, x, y, idx: i };
    });

    const peakPt = pts.reduce((best, p) => (p.value > best.value ? p : best), pts[0]);
    const segs = buildSplineSegments(pts, padT, baseY);

    let lineD = '';
    if (pts.length === 1) {
      lineD = `M ${padL} ${pts[0].y} L ${padL + plotW} ${pts[0].y}`;
    } else {
      lineD = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
      segs.forEach(s => {
        lineD += ` C ${s.c1.x.toFixed(2)} ${s.c1.y.toFixed(2)}, ${s.c2.x.toFixed(2)} ${s.c2.y.toFixed(2)}, ${s.p1.x.toFixed(2)} ${s.p1.y.toFixed(2)}`;
      });
    }
    const areaD = pts.length === 1
      ? `${lineD} L ${padL + plotW} ${baseY} L ${padL} ${baseY} Z`
      : `${lineD} L ${pts[pts.length - 1].x.toFixed(2)} ${baseY} L ${pts[0].x.toFixed(2)} ${baseY} Z`;

    const yTicks = [0, niceStep, maxY];
    const fmtTick = (v) => {
      if (v === 0) return '0';
      if (mode === 'priceBin') return fmtNum(v);
      return v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1).replace('.', ',')}jt` : `${Math.round(v / 1000)}rb`;
    };

    const gridSvg = yTicks.map(v => {
      const y = (baseY - (v / maxY) * plotH).toFixed(2);
      return `
        <line x1="${padL}" y1="${y}" x2="${padL + plotW}" y2="${y}" class="spline-grid-line" />
        <text x="${padL - 8}" y="${(Number(y) + 3).toFixed(2)}" text-anchor="end" class="spline-y-label">${fmtTick(v)}</text>
      `;
    }).join('');

    const xLabelsSvg = pts.map(p => `
      <text x="${p.x.toFixed(2)}" y="${H - 10}" text-anchor="middle" class="spline-x-label" data-idx="${p.idx}">${escapeHtml(p.label)}</text>
    `).join('');

    const nodesSvg = pts.map(p => `
      <circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${p.idx === peakPt.idx ? 4.5 : 3}" fill="${pointBg}" stroke="${stroke}" stroke-width="${p.idx === peakPt.idx ? 2.4 : 1.8}" class="spline-node" data-idx="${p.idx}" />
    `).join('');

    const badgeText = mode === 'priceBin' ? `${fmtNum(peakPt.value)} SKU` : fmtRpShort(peakPt.value);
    const badgeW = Math.max(54, badgeText.length * 6.5 + 14);
    const badgeX = Math.max(padL, Math.min(W - padR - badgeW, peakPt.x - badgeW / 2));
    const badgeY = Math.max(2, peakPt.y - 26);

    container.innerHTML = `
      <svg class="spline-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="splineAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${gradTop}" />
            <stop offset="58%" stop-color="${gradMid}" />
            <stop offset="100%" stop-color="${gradBot}" />
          </linearGradient>
          <clipPath id="splineRevealClip">
            <rect id="splineClipRect" x="${padL - 6}" y="0" width="${prefersReducedMotion ? plotW + 14 : 0}" height="${H}" />
          </clipPath>
        </defs>

        ${gridSvg}

        <g clip-path="url(#splineRevealClip)">
          <path d="${areaD}" fill="url(#splineAreaGrad)" />
          <path d="${lineD}" fill="none" stroke="${stroke}" stroke-opacity="0.18" stroke-width="6.5" stroke-linecap="round" />
          <path d="${lineD}" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          ${nodesSvg}
        </g>

        <line id="splineCursorLine" x1="0" y1="${padT - 4}" x2="0" y2="${baseY}" class="spline-cursor-line" />
        <circle id="splineActiveHalo" cx="0" cy="0" r="9" fill="${stroke}" fill-opacity="0.16" opacity="0" />
        <circle id="splineActiveDot" cx="0" cy="0" r="4.8" fill="${pointBg}" stroke="${stroke}" stroke-width="2.6" opacity="0" />

        <g id="splinePeakBadge" class="spline-peak-badge${prefersReducedMotion ? ' is-shown' : ''}">
          <rect x="${badgeX.toFixed(2)}" y="${badgeY.toFixed(2)}" width="${badgeW.toFixed(2)}" height="18" rx="9" fill="${stroke}" />
          <text x="${(badgeX + badgeW / 2).toFixed(2)}" y="${(badgeY + 12.2).toFixed(2)}" text-anchor="middle" fill="#ffffff" font-size="9.2" font-weight="700" font-family="inherit">${escapeHtml(badgeText)}</text>
        </g>

        <circle id="splineTracer" cx="${pts[0].x.toFixed(2)}" cy="${pts[0].y.toFixed(2)}" r="4.5" fill="#ffffff" stroke="${stroke}" stroke-width="2.5" opacity="0" />

        ${xLabelsSvg}
        <rect id="splineHitZone" x="${padL - 8}" y="0" width="${plotW + 16}" height="${H}" fill="transparent" style="cursor:crosshair;" />
      </svg>
    `;

    const svg = container.querySelector('.spline-svg');
    const clipRect = container.querySelector('#splineClipRect');
    const tracer = container.querySelector('#splineTracer');
    const peakBadge = container.querySelector('#splinePeakBadge');
    const cursorLine = container.querySelector('#splineCursorLine');
    const activeHalo = container.querySelector('#splineActiveHalo');
    const activeDot = container.querySelector('#splineActiveDot');
    const hitZone = container.querySelector('#splineHitZone');
    const xLabelEls = [...container.querySelectorAll('.spline-x-label')];

    // Animasi halus dari kiri ke kanan mengikuti lekukan kurva
    if (!prefersReducedMotion) {
      const dur = 860;
      const start = performance.now();
      let badgeShown = false;

      const step = (now) => {
        const rawT = Math.min(1, (now - start) / dur);
        const e = easeOutCubic(rawT);
        const curW = (plotW + 14) * e;
        clipRect.setAttribute('width', curW.toFixed(2));

        const curX = Math.max(pts[0].x, Math.min(pts[pts.length - 1].x, padL + plotW * e));
        const curY = sampleSplineYAtX(segs, pts, curX);
        tracer.setAttribute('cx', curX.toFixed(2));
        tracer.setAttribute('cy', curY.toFixed(2));
        tracer.setAttribute('opacity', rawT < 0.96 ? '1' : String(((1 - rawT) / 0.04).toFixed(2)));

        if (!badgeShown && curX >= peakPt.x - 4) {
          badgeShown = true;
          peakBadge.classList.add('is-shown');
        }

        if (rawT < 1) {
          splineRaf = requestAnimationFrame(step);
        } else {
          tracer.setAttribute('opacity', '0');
          peakBadge.classList.add('is-shown');
          splineRaf = 0;
        }
      };
      splineRaf = requestAnimationFrame(step);
    }

    // Interactive Hover / Touch Crosshair
    const handlePointer = (e) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const svgX = ((e.clientX - rect.left) / rect.width) * W;
      let nearest = pts[0];
      let bestDist = Infinity;
      for (const p of pts) {
        const dist = Math.abs(p.x - svgX);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = p;
        }
      }
      cursorLine.setAttribute('x1', nearest.x.toFixed(2));
      cursorLine.setAttribute('x2', nearest.x.toFixed(2));
      cursorLine.classList.add('is-visible');
      activeHalo.setAttribute('cx', nearest.x.toFixed(2));
      activeHalo.setAttribute('cy', nearest.y.toFixed(2));
      activeHalo.setAttribute('opacity', '1');
      activeDot.setAttribute('cx', nearest.x.toFixed(2));
      activeDot.setAttribute('cy', nearest.y.toFixed(2));
      activeDot.setAttribute('opacity', '1');
      xLabelEls.forEach(t => t.classList.toggle('is-active', Number(t.dataset.idx) === nearest.idx));

      const tipHtml = mode === 'priceBin'
        ? `
          <div class="tt-title">Rentang ${escapeHtml(nearest.fullLabel || nearest.label)}</div>
          <div class="tt-row"><span>Jumlah Produk</span><strong>${fmtNum(nearest.value)} SKU</strong></div>
          <div class="tt-row"><span>Porsi Pasar</span><strong>${fmtPct(nearest.pct)}</strong></div>
        `
        : `
          <div class="tt-title">Ukuran ${escapeHtml(nearest.fullLabel || nearest.label)}</div>
          <div class="tt-row"><span>Median Harga</span><strong>${fmtRp(nearest.value)}</strong></div>
          <div class="tt-row"><span>Rata-rata</span><strong>${fmtRp(nearest.avgPrice)}</strong></div>
          <div class="tt-row"><span>Jumlah SKU</span><strong>${fmtNum(nearest.count)} produk</strong></div>
        `;
      showTooltip(e.clientX, e.clientY, tipHtml, false);
    };

    const clearPointer = () => {
      cursorLine.classList.remove('is-visible');
      activeHalo.setAttribute('opacity', '0');
      activeDot.setAttribute('opacity', '0');
      xLabelEls.forEach(t => t.classList.remove('is-active'));
      hideTooltip();
    };

    hitZone.addEventListener('pointermove', handlePointer);
    hitZone.addEventListener('pointerdown', handlePointer);
    hitZone.addEventListener('pointerleave', clearPointer);
  }

  function arcPt(cx, cy, rx, ry, a) {
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  }

  function intersectFrontArcs(a0, a1) {
    // Sisi depan elips berada pada sin(theta) >= 0 -> [2k*PI, (2k+1)*PI]
    const segs = [];
    for (let k = -2; k <= 2; k++) {
      const f0 = k * Math.PI * 2;
      const f1 = f0 + Math.PI;
      const s = Math.max(a0, f0);
      const e = Math.min(a1, f1);
      if (e - s > 0.004) segs.push([s, e]);
    }
    return segs;
  }

  function drawPie3DFrame(container, drawItems, depth, offsets) {
    const W = 320;
    const H = 224;
    const cx = 160;
    const cy = 94;
    const rx = 112;
    const ry = 56;

    const svg = container.querySelector('.pie3d-svg');
    if (!svg) return;

    const defsEl = svg.querySelector('#pie3dDynamicDefs');
    const stageEl = svg.querySelector('#pie3dStage');
    const totalFrac = drawItems.reduce((a, b) => a + Math.max(0, b.frac), 0);

    if (totalFrac <= 0.001) {
      stageEl.innerHTML = `<ellipse cx="${cx}" cy="${cy + depth}" rx="${rx}" ry="${ry}" fill="rgba(255,255,255,0.08)" />`;
      return;
    }

    // Hitung sudut tiap potongan dimulai dari jam 12 (-PI/2)
    let cursor = -Math.PI / 2;
    const slices = drawItems.map((item, i) => {
      const sweep = Math.max(0, item.frac) * Math.PI * 2;
      const a0 = cursor;
      const a1 = cursor + sweep;
      cursor = a1;
      const mid = (a0 + a1) / 2;
      const off = offsets[i] || 0;
      const ox = off * Math.cos(mid);
      const oy = off * 0.56 * Math.sin(mid);
      return {
        ...item,
        idx: i,
        a0,
        a1,
        sweep,
        mid,
        ox,
        oy,
        depthScore: Math.sin(mid),
        isHovered: i === pieState.hoverIdx
      };
    }).filter(s => s.sweep > 0.005);

    // Bangun gradient glossy top + side per slice
    const defsParts = [];
    slices.forEach(s => {
      const topHi = shadeHex(s.colorTop, 0.24);
      const topBase = s.colorTop;
      const topEdge = shadeHex(s.colorTop, -0.18);
      const sideDark = shadeHex(s.colorSide, -0.34);
      const sideMid = s.colorSide;
      const sideSpec = shadeHex(s.colorSide, 0.22);

      defsParts.push(`
        <radialGradient id="p3dTop-${s.idx}" gradientUnits="userSpaceOnUse" cx="${(cx + s.ox - rx * 0.34).toFixed(1)}" cy="${(cy + s.oy - ry * 0.42).toFixed(1)}" r="${(rx * 1.48).toFixed(1)}">
          <stop offset="0%" stop-color="${topHi}" />
          <stop offset="52%" stop-color="${topBase}" />
          <stop offset="100%" stop-color="${topEdge}" />
        </radialGradient>
        <linearGradient id="p3dSide-${s.idx}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${sideDark}" />
          <stop offset="28%" stop-color="${sideSpec}" />
          <stop offset="58%" stop-color="${sideMid}" />
          <stop offset="100%" stop-color="${sideDark}" />
        </linearGradient>
      `);
    });
    defsEl.innerHTML = defsParts.join('');

    // Urutkan painter's algorithm: belakang -> depan, slice yang sedang hover selalu paling atas!
    const ordered = [...slices].sort((a, b) => {
      if (a.isHovered !== b.isHovered) return a.isHovered ? 1 : -1;
      return a.depthScore - b.depthScore;
    });

    const groupsHtml = ordered.map(s => {
      const scx = cx + s.ox;
      const scy = cy + s.oy;
      const p0 = arcPt(scx, scy, rx, ry, s.a0);
      const p1 = arcPt(scx, scy, rx, ry, s.a1);
      const isFull = s.sweep >= Math.PI * 2 - 0.006;

      // Dinding potong bagian dalam (terlihat jelas saat slice timbul/ter-hover)
      const cutDark = shadeHex(s.colorSide, -0.22);
      const innerWalls = (!isFull && depth > 1)
        ? `
          <path d="M ${scx.toFixed(2)} ${scy.toFixed(2)} L ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} L ${p0.x.toFixed(2)} ${(p0.y + depth).toFixed(2)} L ${scx.toFixed(2)} ${(scy + depth).toFixed(2)} Z" fill="${cutDark}" />
          <path d="M ${scx.toFixed(2)} ${scy.toFixed(2)} L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} L ${p1.x.toFixed(2)} ${(p1.y + depth).toFixed(2)} L ${scx.toFixed(2)} ${(scy + depth).toFixed(2)} Z" fill="${shadeHex(s.colorSide, -0.10)}" />
        `
        : '';

      // Dinding luar silinder 3D (hanya bagian depan yang menghadap kamera)
      const frontArcs = isFull ? [[0, Math.PI]] : intersectFrontArcs(s.a0, s.a1);
      const outerWalls = frontArcs.map(([fa0, fa1]) => {
        const fp0 = arcPt(scx, scy, rx, ry, fa0);
        const fp1 = arcPt(scx, scy, rx, ry, fa1);
        return `
          <path d="M ${fp0.x.toFixed(2)} ${fp0.y.toFixed(2)} A ${rx} ${ry} 0 0 1 ${fp1.x.toFixed(2)} ${fp1.y.toFixed(2)} L ${fp1.x.toFixed(2)} ${(fp1.y + depth).toFixed(2)} A ${rx} ${ry} 0 0 0 ${fp0.x.toFixed(2)} ${(fp0.y + depth).toFixed(2)} Z" fill="url(#p3dSide-${s.idx})" stroke="rgba(255,255,255,0.12)" stroke-width="0.6" />
        `;
      }).join('');

      // Permukaan atas glossy 3D
      const topShape = isFull
        ? `<ellipse cx="${scx.toFixed(2)}" cy="${scy.toFixed(2)}" rx="${rx}" ry="${ry}" fill="url(#p3dTop-${s.idx})" stroke="rgba(255,255,255,0.45)" stroke-width="1" />`
        : `<path d="M ${scx.toFixed(2)} ${scy.toFixed(2)} L ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${rx} ${ry} 0 ${s.sweep > Math.PI ? 1 : 0} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} Z" fill="url(#p3dTop-${s.idx})" stroke="rgba(255,255,255,0.48)" stroke-width="0.95" stroke-linejoin="round" />`;

      // Highlight kilau kaca di kuadran kiri-atas permukaan atas
      const glossOverlay = isFull
        ? `<ellipse cx="${(scx - rx * 0.14).toFixed(2)}" cy="${(scy - ry * 0.24).toFixed(2)}" rx="${(rx * 0.62).toFixed(2)}" ry="${(ry * 0.34).toFixed(2)}" fill="url(#pieGlassSheen)" pointer-events="none" />`
        : '';

      // Label persentase jika slice cukup besar
      const pctVal = s.frac * 100;
      const lblPt = arcPt(scx, scy, rx * 0.62, ry * 0.60, s.mid);
      const pctLabel = pctVal >= 11
        ? `<text x="${lblPt.x.toFixed(2)}" y="${lblPt.y.toFixed(2)}" fill="${s.ink}" class="pie3d-pct-label">${Math.round(pctVal)}%</text>`
        : '';

      const dimClass = (pieState.hoverIdx >= 0 && !s.isHovered) ? ' is-dimmed' : '';

      return `
        <g class="pie3d-slice-group${dimClass}" data-idx="${s.idx}" tabindex="0" aria-label="${escapeHtml(s.label)}: ${fmtNum(s.value)} SKU (${fmtPct(pctVal)})">
          ${innerWalls}
          ${outerWalls}
          ${topShape}
          ${glossOverlay}
          ${pctLabel}
        </g>
      `;
    }).join('');

    // Tambahkan sheen kaca melengkung global agar tampak seperti akrilik/keramik 3D mengkilap
    const globalSheen = `
      <ellipse cx="${cx - 26}" cy="${cy - 22}" rx="68" ry="20" fill="url(#pieGlassSheen)" transform="rotate(-10 ${cx - 26} ${cy - 22})" pointer-events="none" opacity="0.62" />
    `;

    // Shadow kontak lembut di bawah piringan 3D
    const groundShadow = `
      <ellipse cx="${cx}" cy="${cy + depth + 16}" rx="${rx + 8}" ry="${ry * 0.72}" fill="url(#pieGroundShadow)" pointer-events="none" />
    `;

    stageEl.innerHTML = groundShadow + groupsHtml + globalSheen;

    // Bind interaksi hover & fokus ke potongan 3D
    stageEl.querySelectorAll('.pie3d-slice-group').forEach(g => {
      const idx = Number(g.dataset.idx);
      const item = pieState.items[idx];
      if (!item) return;

      g.addEventListener('pointerenter', () => setPieHover(idx));
      g.addEventListener('pointermove', (e) => {
        const html = `
          <div class="tt-title">${escapeHtml(item.label)}</div>
          <div class="tt-row"><span>Jumlah SKU</span><strong>${fmtNum(item.value)} produk</strong></div>
          <div class="tt-row"><span>Persentase</span><strong>${fmtPct(item.frac * 100)}</strong></div>
        `;
        showTooltip(e.clientX, e.clientY, html, true);
      });
      g.addEventListener('pointerleave', () => {
        setPieHover(-1);
        hideTooltip();
      });
      g.addEventListener('focus', () => setPieHover(idx));
      g.addEventListener('blur', () => setPieHover(-1));
    });
  }

  function animatePieToHover() {
    const container = document.getElementById('compositionPieChart');
    if (!container || !pieState.items.length) return;
    if (pieRaf) cancelAnimationFrame(pieRaf);

    const startOffsets = pieState.items.map((_, i) => pieState.hoverOffsets[i] || 0);
    const targetOffsets = pieState.items.map((_, i) => (i === pieState.hoverIdx ? 11 : 0));

    if (prefersReducedMotion) {
      pieState.hoverOffsets = targetOffsets;
      drawPie3DFrame(container, pieState.items, 28, targetOffsets);
      return;
    }

    const start = performance.now();
    const dur = 240;
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const e = easeOutCubic(t);
      const cur = startOffsets.map((so, i) => so + (targetOffsets[i] - so) * e);
      pieState.hoverOffsets = cur;
      drawPie3DFrame(container, pieState.items, pieState.depth || 28, cur);
      if (t < 1) {
        pieRaf = requestAnimationFrame(step);
      } else {
        pieRaf = 0;
      }
    };
    pieRaf = requestAnimationFrame(step);
  }

  function setPieHover(idx) {
    if (pieState.hoverIdx === idx) return;
    pieState.hoverIdx = idx;
    if (typeof pieState.onHover === 'function') pieState.onHover(idx);
    animatePieToHover();
  }

  function renderPie3D(container, items, options = {}) {
    if (!container) return;
    if (pieRaf) {
      cancelAnimationFrame(pieRaf);
      pieRaf = 0;
    }
    hideTooltip();

    const validItems = (items || []).filter(Boolean);
    const total = validItems.reduce((a, b) => a + (Number(b.value) || 0), 0);
    if (!validItems.length || total <= 0) {
      container.innerHTML = '';
      pieState.items = [];
      pieState.hoverIdx = -1;
      return;
    }

    const palette = options.palette || [
      { top: '#f4f4f6', side: '#c9ccd4', ink: '#0a0a0a' },
      { top: '#9ea5b0', side: '#6e7580', ink: '#ffffff' },
      { top: '#3c4048', side: '#1f2228', ink: '#ffffff' }
    ];

    const normalized = validItems.map((it, i) => {
      const pal = palette[i % palette.length];
      return {
        label: it.label,
        value: Number(it.value) || 0,
        frac: (Number(it.value) || 0) / total,
        colorTop: pal.top,
        colorSide: pal.side,
        ink: pal.ink
      };
    });

    // Pastikan SVG shell hanya dibuat sekali
    if (!container.querySelector('.pie3d-svg')) {
      container.innerHTML = `
        <svg class="pie3d-svg" viewBox="0 0 320 224" preserveAspectRatio="xMidYMid meet">
          <defs>
            <radialGradient id="pieGroundShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="rgba(0,0,0,0.42)" />
              <stop offset="68%" stop-color="rgba(0,0,0,0.16)" />
              <stop offset="100%" stop-color="rgba(0,0,0,0)" />
            </radialGradient>
            <linearGradient id="pieGlassSheen" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="rgba(255,255,255,0.52)" />
              <stop offset="55%" stop-color="rgba(255,255,255,0.12)" />
              <stop offset="100%" stop-color="rgba(255,255,255,0)" />
            </linearGradient>
            <g id="pie3dDynamicDefs"></g>
          </defs>
          <g id="pie3dStage"></g>
        </svg>
      `;
    }

    const prevItems = pieState.items;
    const isInitial = !prevItems.length;
    const prevDepth = isInitial ? 5 : (pieState.depth || 28);
    const targetDepth = 28;

    // Transisi sudut & warna mulus dari state sebelumnya -> target baru
    const fromSlots = normalized.map((target, i) => {
      if (isInitial) {
        return { ...target, frac: 0, value: 0 };
      }
      const sameMode = pieState.mode === options.mode;
      const match = sameMode
        ? prevItems.find(p => p.label === target.label)
        : prevItems[i];
      if (!match) return { ...target, frac: 0, value: 0 };
      return { ...match };
    });

    pieState.mode = options.mode;
    pieState.themeKey = options.themeKey;
    pieState.onHover = options.onHover || null;
    pieState.hoverIdx = -1;
    pieState.hoverOffsets = normalized.map(() => 0);
    pieState.items = normalized;

    if (prefersReducedMotion) {
      pieState.depth = targetDepth;
      drawPie3DFrame(container, normalized, targetDepth, pieState.hoverOffsets);
      return;
    }

    const dur = isInitial ? 760 : 620;
    const start = performance.now();

    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const e = easeOutCubic(t);
      const d = prevDepth + (targetDepth - prevDepth) * e;
      pieState.depth = d;

      const curItems = normalized.map((target, i) => {
        const f = fromSlots[i];
        return {
          ...target,
          frac: f.frac + (target.frac - f.frac) * e,
          colorTop: lerpColor(f.colorTop, target.colorTop, e),
          colorSide: lerpColor(f.colorSide, target.colorSide, e)
        };
      });

      drawPie3DFrame(container, curItems, d, pieState.hoverOffsets);

      if (t < 1) {
        pieRaf = requestAnimationFrame(step);
      } else {
        pieState.depth = targetDepth;
        drawPie3DFrame(container, normalized, targetDepth, pieState.hoverOffsets);
        pieRaf = 0;
      }
    };
    pieRaf = requestAnimationFrame(step);
  }

  function renderVolumeBars(container, cols) {
    if (!container) return;
    if (volRaf) {
      cancelAnimationFrame(volRaf);
      volRaf = 0;
    }
    hideTooltip();

    if (!cols || !cols.length) {
      container.innerHTML = '';
      return;
    }

    const maxCnt = Math.max(1, ...cols.map(c => c.count));
    const total = cols.reduce((a, b) => a + b.count, 0) || 1;
    const peakCount = Math.max(...cols.map(c => c.count));

    const html = cols.map((c, i) => {
      const pctH = c.count === 0 ? 0 : Math.max(6, (c.count / maxCnt) * 100);
      const isPeak = c.count === peakCount && c.count > 0;
      const delay = prefersReducedMotion ? 0 : i * 58;
      return `
        <div class="vol-col${isPeak ? ' is-peak' : ''}" data-idx="${i}" style="--col-delay:${delay}ms;">
          <div class="vol-bar-stage">
            <span class="vol-count">${fmtNum(c.count)}</span>
            <div class="vol-bar-fill" style="--col-pct:${pctH.toFixed(1)}%;"></div>
          </div>
          <span class="vol-x">${escapeHtml(c.shortLabel)}</span>
        </div>
      `;
    }).join('');

    container.innerHTML = `<div class="vol-cols" id="volColsInner">${html}</div>`;
    const inner = container.querySelector('#volColsInner');

    if (prefersReducedMotion) {
      inner.classList.add('is-shown');
    } else {
      volRaf = requestAnimationFrame(() => {
        volRaf = requestAnimationFrame(() => {
          inner.classList.add('is-shown');
          volRaf = 0;
        });
      });
    }

    inner.querySelectorAll('.vol-col').forEach(colEl => {
      const c = cols[Number(colEl.dataset.idx)];
      if (!c) return;
      const tipHtml = `
        <div class="tt-title">Botol ${escapeHtml(c.fullLabel)}</div>
        <div class="tt-row"><span>Jumlah SKU</span><strong>${fmtNum(c.count)} produk</strong></div>
        <div class="tt-row"><span>Porsi Pasar</span><strong>${fmtPct((c.count / total) * 100)}</strong></div>
      `;
      colEl.addEventListener('pointermove', (e) => showTooltip(e.clientX, e.clientY, tipHtml, true));
      colEl.addEventListener('pointerleave', hideTooltip);
    });
  }

  // Export API
  window.ParfumCharts = {
    renderBrandBars,
    renderTrendSpline,
    renderPie3D,
    setPieHover,
    renderVolumeBars,
    hideTooltip
  };
})();