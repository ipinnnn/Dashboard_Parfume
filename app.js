(function () {
  'use strict';

  const RAW_INPUT = Array.isArray(window.PARFUM_DATA) ? window.PARFUM_DATA : [];

  const RAW = RAW_INPUT.map((d, idx) => {
    const pr = Number(d?.pr);
    const sz = Number(d?.sz);
    const safePr = Number.isFinite(pr) && pr >= 0 ? pr : 0;
    const safeSz = Number.isFinite(sz) && sz >= 0 ? sz : 0;
    const id = String(d?.id ?? `sku-${idx}`);
    const p = String(d?.p ?? '');
    const b = String(d?.b ?? '');
    const c = String(d?.c ?? '');
    const s = String(d?.s ?? '');
    const g = String(d?.g ?? '');
    const tn = String(d?.tn ?? '');
    const mn = String(d?.mn ?? '');
    const bn = String(d?.bn ?? '');
    const ppm = Number.isFinite(Number(d?.ppm)) && Number(d?.ppm) >= 0
      ? Math.round(Number(d.ppm))
      : (safeSz > 0 ? Math.round(safePr / safeSz) : 0);

    const item = {
      ...d,
      id,
      p,
      b,
      c,
      s,
      g,
      tn,
      mn,
      bn,
      pr: safePr,
      sz: safeSz,
      ppm
    };
    item._hay = `${p} ${b} ${tn} ${mn} ${bn} ${c} ${s} ${g}`.toLowerCase();
    return item;
  });

  const BY_ID = new Map(RAW.map(item => [item.id, item]));

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Palet 4 tema glossy dinamis (selaras CSS + 3D Pie)
  const THEMES = {
    default: {
      key: 'default',
      label: 'Tema: Hitam',
      barShades: ['#0a0a0a', '#18181b', '#27272a', '#3f3f46', '#52525b', '#63636c', '#71717a', '#868690', '#9ca3af', '#aeb3bc'],
      lineStroke: '#0a0a0a',
      lineGradTop: 'rgba(10, 10, 10, 0.24)',
      lineGradMid: 'rgba(10, 10, 10, 0.08)',
      lineGradBot: 'rgba(10, 10, 10, 0.00)',
      pointBg: '#ffffff',
      pie3d: [
        { top: '#f4f4f6', side: '#c2c7d1', ink: '#101216' },
        { top: '#9ea5b0', side: '#6d7480', ink: '#ffffff' },
        { top: '#3c4048', side: '#1f2228', ink: '#ffffff' }
      ],
      legendDots: ['#f4f4f6', '#9ea5b0', '#50545e']
    },
    unisex: {
      key: 'unisex',
      label: 'Abu Glossy',
      barShades: ['#3c434e', '#474f5c', '#535c6b', '#606a7a', '#6d7788', '#7c8696', '#8b95a5', '#9aa3b2', '#abb3c1', '#bcc3cf'],
      lineStroke: '#464d59',
      lineGradTop: 'rgba(92, 102, 118, 0.30)',
      lineGradMid: 'rgba(148, 163, 184, 0.14)',
      lineGradBot: 'rgba(203, 213, 225, 0.00)',
      pointBg: '#f8fafc',
      pie3d: [
        { top: '#f8fafc', side: '#c6d0dc', ink: '#1e242c' },
        { top: '#cbd5e1', side: '#8b96a6', ink: '#1e242c' },
        { top: '#687382', side: '#404854', ink: '#ffffff' }
      ],
      legendDots: ['#f8fafc', '#cbd5e1', '#687382']
    },
    pria: {
      key: 'pria',
      label: 'Biru Navy',
      barShades: ['#081d40', '#0d2957', '#13356d', '#1b4384', '#24529a', '#3062ae', '#4174c0', '#5888ce', '#749fdb', '#94b7e7'],
      lineStroke: '#0f2c5c',
      lineGradTop: 'rgba(15, 44, 92, 0.30)',
      lineGradMid: 'rgba(59, 130, 246, 0.13)',
      lineGradBot: 'rgba(191, 219, 254, 0.00)',
      pointBg: '#eff6ff',
      pie3d: [
        { top: '#eaf2ff', side: '#99bceb', ink: '#0b224a' },
        { top: '#5d9bf0', side: '#2b67bc', ink: '#ffffff' },
        { top: '#1e4d9b', side: '#0f2f66', ink: '#ffffff' }
      ],
      legendDots: ['#eaf2ff', '#5d9bf0', '#1e4d9b']
    },
    wanita: {
      key: 'wanita',
      label: 'Soft Pink',
      barShades: ['#9c3d63', '#ad4971', '#bd5680', '#cb668f', '#d7789e', '#e18cae', '#e99fbd', '#f0b2cb', '#f5c4d8', '#f9d4e3'],
      lineStroke: '#a6466d',
      lineGradTop: 'rgba(214, 108, 150, 0.32)',
      lineGradMid: 'rgba(244, 160, 195, 0.15)',
      lineGradBot: 'rgba(255, 240, 246, 0.00)',
      pointBg: '#fff5f9',
      pie3d: [
        { top: '#fff8fb', side: '#e7bcd0', ink: '#57203a' },
        { top: '#f8bed7', side: '#d27fa4', ink: '#57203a' },
        { top: '#c95786', side: '#8d3158', ink: '#ffffff' }
      ],
      legendDots: ['#fff8fb', '#f8bed7', '#c95786']
    }
  };

  function getThemeKeyByGender(genderVal) {
    if (genderVal === 'Unisex') return 'unisex';
    if (genderVal === 'Pria') return 'pria';
    if (genderVal === 'Wanita') return 'wanita';
    return 'default';
  }

  // State aplikasi
  const state = {
    search: '',
    concentrate: 'ALL',
    situation: 'ALL',
    gender: 'ALL',
    theme: 'default',
    barMode: 'count',
    lineMode: 'priceBin',
    pieMode: 'gender',
    listMode: 'notes',
    sortKey: 'pr',
    sortDir: 'desc',
    page: 1,
    pageSize: 12
  };

  const kpiMem = { sku: 0, brands: 0, median: 0, ppm: 0 };
  const sitMem = {
    Siang: { cnt: 0, pct: 0, avg: 0 },
    Serbaguna: { cnt: 0, pct: 0, avg: 0 },
    Malam: { cnt: 0, pct: 0, avg: 0 }
  };

  let cancelKpiAnim = null;
  let cancelSitAnim = null;
  let listRaf = 0;
  let spyLockUntil = 0;
  let lastFocusedEl = null;
  let toastTimer = null;
  let revealTimer = null;
  let searchTimer = null;

  // Helpers format & math
  const fmtNum = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');
  const fmtRp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  const fmtRpShort = (n) => {
    const v = Number(n) || 0;
    if (v >= 1_000_000) return `Rp${(v / 1_000_000).toFixed(2).replace('.', ',')} jt`;
    if (v >= 1_000) return `Rp${Math.round(v / 1_000)} rb`;
    return fmtRp(v);
  };
  const fmtPct = (n) => `${(Number(n) || 0).toFixed(1).replace('.', ',')}%`;

  const median = (arr) => {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

  const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

  const safeMinMax = (arr) => {
    if (!arr.length) return { min: 0, max: 0 };
    let min = arr[0];
    let max = arr[0];
    for (let i = 1; i < arr.length; i++) {
      const v = arr[i];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return { min, max };
  };

  const escapeHtml = (str) => String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const GLOBAL_MEDIAN = median(RAW.map(d => d.pr));
  const GLOBAL_BRAND_COUNT = new Set(RAW.map(d => d.b).filter(Boolean)).size;

  // Bin harga & ukuran yang ringkas & mudah dibaca
  const PRICE_BINS = [
    { label: '≤100K', fullLabel: '≤ Rp100 rb', test: p => p <= 100000 },
    { label: '100–200K', fullLabel: 'Rp100–200 rb', test: p => p > 100000 && p <= 200000 },
    { label: '200–300K', fullLabel: 'Rp200–300 rb', test: p => p > 200000 && p <= 300000 },
    { label: '300–500K', fullLabel: 'Rp300–500 rb', test: p => p > 300000 && p <= 500000 },
    { label: '500K–1M', fullLabel: 'Rp500 rb–1 jt', test: p => p > 500000 && p <= 1000000 },
    { label: '>1M', fullLabel: '> Rp1 jt', test: p => p > 1000000 }
  ];

  const VOL_GROUPS = [
    { shortLabel: '<30', fullLabel: '< 30 ml', test: s => s < 30 },
    { shortLabel: '30', fullLabel: '30 ml', test: s => s === 30 },
    { shortLabel: '35–40', fullLabel: '35–40 ml', test: s => s >= 35 && s <= 40 },
    { shortLabel: '50', fullLabel: '50 ml', test: s => s === 50 },
    { shortLabel: '60–85', fullLabel: '60–85 ml', test: s => s >= 60 && s <= 85 },
    { shortLabel: '100+', fullLabel: '100+ ml', test: s => s >= 100 }
  ];

  function animateValues(duration, onStep, onDone) {
    if (prefersReducedMotion || duration <= 0) {
      onStep(1);
      if (onDone) onDone();
      return () => {};
    }
    let rafId = 0;
    let cancelled = false;
    const start = performance.now();
    const tick = (now) => {
      if (cancelled) return;
      const t = Math.min(1, (now - start) / duration);
      onStep(easeOutCubic(t));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (onDone) {
        onDone();
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }

  function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function pulse(el) {
    if (!el || prefersReducedMotion) return;
    el.classList.remove('is-pulsing');
    void el.offsetWidth;
    el.classList.add('is-pulsing');
  }

  function scrollToSection(sectionId) {
    const el = document.getElementById(sectionId);
    if (!el) return;
    spyLockUntil = Date.now() + 850;
    setActiveNav(sectionId);
    el.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start'
    });
  }

  function releaseRevealItems() {
    const items = [...document.querySelectorAll('.reveal-item')];
    items.forEach(el => {
      el.addEventListener('animationend', () => {
        el.style.opacity = '1';
        el.style.animation = 'none';
      }, { once: true });
    });
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => {
      items.forEach(el => {
        el.style.opacity = '1';
        el.style.animation = 'none';
      });
    }, 1200);
  }

  function applyTheme(genderVal, announce = false) {
    const key = getThemeKeyByGender(genderVal);
    state.theme = key;
    document.documentElement.setAttribute('data-theme', key);
    const pill = document.getElementById('themeStatusPill');
    if (pill) pill.textContent = THEMES[key].label;
    if (announce && genderVal !== 'ALL') {
      showToast(`${THEMES[key].label} Aktif`);
    }
  }

  const gliderMap = new WeakMap();
  let gliderResizeObserver = null;

  function registerGlider(container) {
    if (!container || gliderMap.has(container)) return;
    const isNav = container.id === 'sidebarNav';
    const isMobile = container.id === 'mobileNav';
    const glider = document.createElement('span');
    glider.setAttribute('aria-hidden', 'true');
    glider.className = isNav ? 'nav-glider' : isMobile ? 'mobile-glider' : 'glider-pill';
    container.prepend(glider);

    const update = (instant = false) => {
      const active = container.querySelector('.active');
      if (!active) {
        glider.style.opacity = '0';
        return;
      }
      const cRect = container.getBoundingClientRect();
      const aRect = active.getBoundingClientRect();
      if (aRect.width === 0 && aRect.height === 0) return;

      const x = aRect.left - cRect.left + container.scrollLeft;
      const y = aRect.top - cRect.top + container.scrollTop;
      glider.style.transition = instant ? 'none' : '';
      glider.style.width = `${aRect.width}px`;
      glider.style.height = `${aRect.height}px`;
      glider.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      glider.style.opacity = '1';
      if (instant) void glider.offsetWidth;
    };

    gliderMap.set(container, update);

    if (typeof ResizeObserver !== 'undefined') {
      if (!gliderResizeObserver) {
        gliderResizeObserver = new ResizeObserver(entries => {
          entries.forEach(entry => {
            const fn = gliderMap.get(entry.target);
            if (fn) fn(true);
          });
        });
      }
      gliderResizeObserver.observe(container);
    }
  }

  function moveGlider(container, instant = false) {
    const fn = gliderMap.get(container);
    if (fn) fn(instant);
  }

  function snapAllGliders() {
    [
      'sidebarNav', 'mobileNav', 'filterConcentrate', 'filterGender', 'filterSituation',
      'toggleBarMode', 'toggleLineMode', 'togglePieMode', 'toggleListMode'
    ].forEach(id => {
      moveGlider(document.getElementById(id), true);
    });
  }

  function extractRowNotes(d) {
    const raw = [d.tn, d.mn, d.bn].filter(Boolean).join(',');
    const out = new Set();
    raw.split(/[,;|/]+/).forEach(tok => {
      const cleaned = tok.replace(/\s+/g, ' ').trim();
      if (cleaned && cleaned !== '-' && cleaned.toLowerCase() !== 'nan') {
        out.add(cleaned);
      }
    });
    return [...out];
  }

  function hasActiveFilters() {
    return (
      state.search.trim() !== '' ||
      state.concentrate !== 'ALL' ||
      state.situation !== 'ALL' ||
      state.gender !== 'ALL'
    );
  }

  function getFiltered() {
    const q = state.search.trim().toLowerCase();
    return RAW.filter(d => {
      if (state.concentrate !== 'ALL' && d.c !== state.concentrate) return false;
      if (state.situation !== 'ALL' && d.s !== state.situation) return false;
      if (state.gender !== 'ALL' && d.g !== state.gender) return false;
      if (q && !d._hay.includes(q)) return false;
      return true;
    });
  }

  function syncTableScrollHint() {
    const wrap = document.getElementById('tableScrollWrap');
    const hint = document.getElementById('tableScrollHint');
    if (!wrap || !hint) return;
    hint.classList.toggle('is-visible', wrap.scrollWidth > wrap.clientWidth + 4);
  }

  function initStaticSubstructures() {
    const sitContainer = document.getElementById('situationBars');
    if (sitContainer) {
      sitContainer.innerHTML = ['Siang', 'Serbaguna', 'Malam'].map(s => `
        <div class="sit-item" data-sit="${s}">
          <div class="sit-top">
            <strong>${s}</strong>
            <span class="sit-stat">0 SKU (0,0%)</span>
          </div>
          <div class="sit-bar-track">
            <div class="sit-bar-fill" style="width: 0%;"></div>
          </div>
          <div class="sit-foot">
            <span>Rata-rata harga</span>
            <span class="sit-avg">-</span>
          </div>
        </div>
      `).join('');
    }
  }

  function updateBarChart(data) {
    const emptyEl = document.getElementById('barEmpty');
    const descEl = document.getElementById('barChartDesc');
    const host = document.getElementById('brandBarChart');
    emptyEl?.classList.toggle('is-visible', data.length === 0);

    if (!data.length) {
      window.ParfumCharts?.renderBrandBars(host, [], { mode: state.barMode });
      return;
    }

    const brandMap = new Map();
    data.forEach(d => {
      const key = d.b || 'Tanpa Brand';
      if (!brandMap.has(key)) brandMap.set(key, []);
      brandMap.get(key).push(d);
    });

    let grouped = [...brandMap.entries()].map(([brand, items]) => ({
      brand,
      count: items.length,
      avgPrice: mean(items.map(x => x.pr)),
      medianPrice: median(items.map(x => x.pr)),
      avgPpm: mean(items.map(x => x.ppm))
    }));

    if (state.barMode === 'count') {
      if (descEl) descEl.textContent = '10 brand dengan jumlah varian produk (SKU) terbanyak';
      grouped.sort((a, b) => b.count - a.count || b.avgPrice - a.avgPrice);
    } else {
      const min5 = grouped.filter(g => g.count >= 5);
      if (min5.length >= 3) {
        grouped = min5;
        if (descEl) descEl.textContent = '10 brand termahal (rata-rata harga, min. 5 SKU)';
      } else if (descEl) {
        descEl.textContent = 'Brand termahal berdasarkan rata-rata harga';
      }
      grouped.sort((a, b) => b.avgPrice - a.avgPrice || b.count - a.count);
    }

    const top10 = grouped.slice(0, 10).map(g => ({
      ...g,
      metric: state.barMode === 'count' ? g.count : g.avgPrice
    }));

    const theme = THEMES[state.theme];
    window.ParfumCharts?.renderBrandBars(host, top10, {
      mode: state.barMode,
      colors: theme.barShades,
      onBrandClick: (brandName) => {
        clearTimeout(searchTimer);
        const searchInput = document.getElementById('searchInput');
        if (searchInput) searchInput.value = brandName;
        document.getElementById('searchClearBtn')?.classList.toggle('is-visible', Boolean(brandName));
        state.search = brandName;
        state.page = 1;
        renderAll(true);
        scrollToSection('katalog');
        showToast(`Filter brand: "${brandName}"`);
      }
    });
  }

  function updateLineChart(data) {
    const emptyEl = document.getElementById('lineEmpty');
    const descEl = document.getElementById('lineChartDesc');
    const heroVal = document.getElementById('lineHeroValue');
    const heroNote = document.getElementById('lineHeroNote');
    const host = document.getElementById('trendLineChart');

    const lbl1 = document.getElementById('lsLabel1');
    const lbl2 = document.getElementById('lsLabel2');
    const lbl3 = document.getElementById('lsLabel3');
    const val1 = document.getElementById('lsVal1');
    const val2 = document.getElementById('lsVal2');
    const val3 = document.getElementById('lsVal3');

    emptyEl?.classList.toggle('is-visible', data.length === 0);
    if (!data.length) {
      if (heroVal) heroVal.textContent = '0,0%';
      if (heroNote) heroNote.textContent = 'Tidak ada produk sesuai filter';
      if (val1) val1.textContent = '-';
      if (val2) val2.textContent = '-';
      if (val3) val3.textContent = '-';
      window.ParfumCharts?.renderTrendSpline(host, [], { mode: state.lineMode });
      return;
    }

    const theme = THEMES[state.theme];
    const prices = data.map(d => d.pr);
    const { max: maxPrice } = safeMinMax(prices);

    if (state.lineMode === 'priceBin') {
      if (descEl) descEl.textContent = 'Kurva kepadatan produk lintas rentang harga';
      const series = PRICE_BINS.map(b => {
        const cnt = data.filter(d => b.test(d.pr)).length;
        return {
          label: b.label,
          fullLabel: b.fullLabel,
          value: cnt,
          pct: (cnt / data.length) * 100
        };
      });
      const peak = series.reduce((a, b) => (b.value > a.value ? b : a), series[0]);
      if (heroVal) heroVal.textContent = fmtPct(peak.pct);
      if (heroNote) heroNote.textContent = `Puncak di ${peak.fullLabel} (${fmtNum(peak.value)} SKU)`;

      if (lbl1) lbl1.textContent = 'Rata-rata Harga';
      if (lbl2) lbl2.textContent = 'Median Harga';
      if (lbl3) lbl3.textContent = 'Harga Tertinggi';
      if (val1) val1.textContent = fmtRp(mean(prices));
      if (val2) val2.textContent = fmtRp(median(prices));
      if (val3) val3.textContent = fmtRp(maxPrice);

      window.ParfumCharts?.renderTrendSpline(host, series, {
        mode: 'priceBin',
        stroke: theme.lineStroke,
        gradTop: theme.lineGradTop,
        gradMid: theme.lineGradMid,
        gradBot: theme.lineGradBot,
        pointBg: theme.pointBg
      });
    } else {
      if (descEl) descEl.textContent = 'Kurva median harga berdasarkan ukuran botol';
      const series = VOL_GROUPS.map(v => {
        const sub = data.filter(d => v.test(d.sz));
        const prs = sub.map(x => x.pr);
        return {
          label: v.shortLabel,
          fullLabel: v.fullLabel,
          value: prs.length ? median(prs) : 0,
          avgPrice: prs.length ? mean(prs) : 0,
          count: sub.length
        };
      }).filter(s => s.count > 0);

      if (!series.length) {
        window.ParfumCharts?.renderTrendSpline(host, [], { mode: 'volume' });
        return;
      }

      const peak = series.reduce((a, b) => (b.value > a.value ? b : a), series[0]);
      const minP = series.reduce((a, b) => (b.value < a.value ? b : a), series[0]);
      const avgSz = mean(data.map(d => d.sz));

      if (heroVal) heroVal.textContent = fmtRpShort(peak.value);
      if (heroNote) heroNote.textContent = `Median tertinggi di ${peak.fullLabel}`;

      if (lbl1) lbl1.textContent = 'Rata-rata Ukuran';
      if (lbl2) lbl2.textContent = 'Median Termurah';
      if (lbl3) lbl3.textContent = 'Median Termahal';
      if (val1) val1.textContent = `${avgSz.toFixed(1).replace('.', ',')} ml`;
      if (val2) val2.textContent = `${minP.label} ml (${fmtRpShort(minP.value)})`;
      if (val3) val3.textContent = `${peak.label} ml (${fmtRpShort(peak.value)})`;

      window.ParfumCharts?.renderTrendSpline(host, series, {
        mode: 'volume',
        stroke: theme.lineStroke,
        gradTop: theme.lineGradTop,
        gradMid: theme.lineGradMid,
        gradBot: theme.lineGradBot,
        pointBg: theme.pointBg
      });
    }
  }

  function updatePieChart(data) {
    const emptyEl = document.getElementById('pieEmpty');
    const descEl = document.getElementById('pieChartDesc');
    const legendEl = document.getElementById('pieLegendList');
    const host = document.getElementById('compositionPieChart');
    emptyEl?.classList.toggle('is-visible', data.length === 0);

    let keys = [];
    let field = 'g';
    if (state.pieMode === 'gender') {
      if (descEl) descEl.textContent = 'Proporsi target gender pada dataset aktif';
      keys = ['Unisex', 'Wanita', 'Pria'];
      field = 'g';
    } else if (state.pieMode === 'concentrate') {
      if (descEl) descEl.textContent = 'Proporsi jenis konsentrasi parfum aktif';
      keys = ['EDP', 'XDP', 'EDT'];
      field = 'c';
    } else {
      if (descEl) descEl.textContent = 'Proporsi rekomendasi waktu pemakaian';
      keys = ['Siang', 'Serbaguna', 'Malam'];
      field = 's';
    }

    const total = data.length;
    const theme = THEMES[state.theme];
    const items = keys.map(k => ({
      label: k,
      value: data.filter(d => d[field] === k).length
    }));

    const syncLegendHover = (activeIdx) => {
      if (!legendEl) return;
      legendEl.querySelectorAll('.pie-legend-row').forEach((row, i) => {
        row.classList.toggle('is-active', activeIdx === i);
        row.classList.toggle('is-dimmed', activeIdx >= 0 && activeIdx !== i);
      });
    };

    if (legendEl) {
      legendEl.innerHTML = items.map((it, i) => {
        const dotColor = theme.legendDots[i] || theme.pie3d[i % theme.pie3d.length]?.top || '#9ea5b0';
        return `
          <div class="pie-legend-row" data-idx="${i}">
            <span class="pie-legend-left">
              <span class="dot" style="background:${dotColor}; box-shadow: 0 0 8px rgba(255,255,255,0.28);"></span>
              <span>${escapeHtml(it.label)}</span>
            </span>
            <span class="pie-legend-right">${fmtNum(it.value)}<strong>${total ? fmtPct((it.value / total) * 100) : '0,0%'}</strong></span>
          </div>
        `;
      }).join('');

      legendEl.querySelectorAll('.pie-legend-row').forEach(row => {
        const idx = Number(row.dataset.idx);
        row.addEventListener('pointerenter', () => {
          syncLegendHover(idx);
          window.ParfumCharts?.setPieHover(idx);
        });
        row.addEventListener('pointerleave', () => {
          syncLegendHover(-1);
          window.ParfumCharts?.setPieHover(-1);
        });
      });
    }

    window.ParfumCharts?.renderPie3D(host, items, {
      mode: state.pieMode,
      themeKey: state.theme,
      palette: theme.pie3d,
      onHover: syncLegendHover
    });
  }

  function updateVolChart(data) {
    const emptyEl = document.getElementById('volEmpty');
    const host = document.getElementById('volumeBarChart');
    emptyEl?.classList.toggle('is-visible', data.length === 0);

    const cols = VOL_GROUPS.map(v => ({
      shortLabel: v.shortLabel,
      fullLabel: v.fullLabel,
      count: data.filter(d => v.test(d.sz)).length
    }));
    window.ParfumCharts?.renderVolumeBars(host, cols);
  }

  function renderHighlightList(data, shouldAnimate = false) {
    const el = document.getElementById('highlightList');
    const emptyEl = document.getElementById('listEmpty');
    const descEl = document.getElementById('listCardDesc');
    if (!el) return;

    if (listRaf) {
      cancelAnimationFrame(listRaf);
      listRaf = 0;
    }

    emptyEl?.classList.toggle('is-visible', data.length === 0);
    if (!data.length) {
      el.innerHTML = '';
      return;
    }

    let html = '';
    const animClass = (shouldAnimate && !prefersReducedMotion) ? ' pill-drop' : '';

    if (state.listMode === 'notes') {
      if (descEl) descEl.textContent = 'Klik note untuk langsung memfilter katalog';
      const counter = new Map();
      data.forEach(d => {
        extractRowNotes(d).forEach(n => counter.set(n, (counter.get(n) || 0) + 1));
      });
      const top = [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
      html = top.map(([note, cnt], i) => `
        <div class="highlight-pill${animClass}" style="--row-delay:${i * 68}ms" data-search="${escapeHtml(note)}" title="Filter katalog dengan note ${escapeHtml(note)}">
          <div class="hl-left">
            <div class="hl-badge">${i + 1}</div>
            <div class="hl-text">
              <strong>${escapeHtml(note)}</strong>
              <span>${fmtPct((cnt / data.length) * 100)} dari koleksi terfilter</span>
            </div>
          </div>
          <div class="hl-val">${fmtNum(cnt)} SKU</div>
        </div>
      `).join('');
    } else if (state.listMode === 'expensive') {
      if (descEl) descEl.textContent = 'Klik produk untuk detail lengkap & notes';
      const top = [...data].sort((a, b) => b.pr - a.pr).slice(0, 6);
      html = top.map((d, i) => `
        <div class="highlight-pill${animClass}" style="--row-delay:${i * 68}ms" data-id="${escapeHtml(d.id)}">
          <div class="hl-left">
            <div class="hl-badge">${i + 1}</div>
            <div class="hl-text">
              <strong>${escapeHtml(d.p)}</strong>
              <span>${escapeHtml(d.b)} • ${d.sz} ml ${escapeHtml(d.c)}</span>
            </div>
          </div>
          <div class="hl-val">${fmtRpShort(d.pr)}</div>
        </div>
      `).join('');
    } else {
      if (descEl) descEl.textContent = 'Harga terendah per mililiter (nilai terbaik)';
      const top = [...data].sort((a, b) => a.ppm - b.ppm || a.pr - b.pr).slice(0, 6);
      html = top.map((d, i) => `
        <div class="highlight-pill${animClass}" style="--row-delay:${i * 68}ms" data-id="${escapeHtml(d.id)}">
          <div class="hl-left">
            <div class="hl-badge">${i + 1}</div>
            <div class="hl-text">
              <strong>${escapeHtml(d.p)}</strong>
              <span>${escapeHtml(d.b)} • ${d.sz} ml (${fmtRpShort(d.pr)})</span>
            </div>
          </div>
          <div class="hl-val">${fmtRp(d.ppm)}/ml</div>
        </div>
      `).join('');
    }

    el.innerHTML = '';
    if (!shouldAnimate || prefersReducedMotion) {
      el.innerHTML = html;
      return;
    }
    listRaf = requestAnimationFrame(() => {
      el.innerHTML = html;
      listRaf = 0;
    });
  }

  function renderKPIs(data, resetBars = false) {
    const targetSku = data.length;
    const targetBrands = new Set(data.map(d => d.b).filter(Boolean)).size;
    const targetMedian = data.length ? median(data.map(d => d.pr)) : 0;
    const targetPpm = data.length ? median(data.map(d => d.ppm)) : 0;
    const avgSz = data.length ? mean(data.map(d => d.sz)) : 0;

    const subSku = document.getElementById('kpiSkuSub');
    const subBrand = document.getElementById('kpiBrandSub');
    const subMed = document.getElementById('kpiMedianSub');
    const subPpm = document.getElementById('kpiPpmSub');
    if (subSku) subSku.textContent = `${fmtPct((targetSku / (RAW.length || 1)) * 100)} dari ${fmtNum(RAW.length)} data`;
    if (subBrand) subBrand.textContent = `dari ${fmtNum(GLOBAL_BRAND_COUNT)} brand total`;
    if (subMed) subMed.textContent = data.length ? `Rata-rata ${fmtRpShort(mean(data.map(d => d.pr)))}` : 'Tidak ada data';
    if (subPpm) subPpm.textContent = data.length ? `Rata-rata botol ${avgSz.toFixed(1).replace('.', ',')} ml` : 'Tidak ada data';

    const mobileBadge = document.getElementById('mobileThemeBadge');
    if (mobileBadge) mobileBadge.textContent = `${fmtNum(targetSku)} SKU`;
    document.getElementById('resetAllBtn')?.classList.toggle('is-idle', !hasActiveFilters());

    const start = { ...kpiMem };
    if (typeof cancelKpiAnim === 'function') cancelKpiAnim();

    const elSku = document.getElementById('kpiSku');
    const elBrand = document.getElementById('kpiBrand');
    const elMed = document.getElementById('kpiMedian');
    const elPpm = document.getElementById('kpiPpm');
    const elBadge = document.getElementById('activeCountBadge');
    const elHeadMed = document.getElementById('headerMedianVal');

    cancelKpiAnim = animateValues(620, (e) => {
      const vSku = start.sku + (targetSku - start.sku) * e;
      const vBrand = start.brands + (targetBrands - start.brands) * e;
      const vMed = start.median + (targetMedian - start.median) * e;
      const vPpm = start.ppm + (targetPpm - start.ppm) * e;

      if (elSku) elSku.textContent = fmtNum(vSku);
      if (elBadge) elBadge.textContent = fmtNum(vSku);
      if (elBrand) elBrand.textContent = fmtNum(vBrand);
      if (elMed) elMed.textContent = data.length ? fmtRp(vMed) : '-';
      if (elHeadMed) elHeadMed.textContent = data.length ? fmtRpShort(vMed) : '-';
      if (elPpm) elPpm.textContent = data.length ? fmtRp(vPpm) : '-';

      kpiMem.sku = vSku;
      kpiMem.brands = vBrand;
      kpiMem.median = vMed;
      kpiMem.ppm = vPpm;
    }, () => {
      kpiMem.sku = targetSku;
      kpiMem.brands = targetBrands;
      kpiMem.median = targetMedian;
      kpiMem.ppm = targetPpm;
    });

    const sitTargets = {};
    ['Siang', 'Serbaguna', 'Malam'].forEach(s => {
      const sub = data.filter(d => d.s === s);
      sitTargets[s] = {
        cnt: sub.length,
        pct: data.length ? (sub.length / data.length) * 100 : 0,
        avg: sub.length ? mean(sub.map(d => d.pr)) : 0
      };
    });

    const sitStarts = {
      Siang: { ...sitMem.Siang },
      Serbaguna: { ...sitMem.Serbaguna },
      Malam: { ...sitMem.Malam }
    };

    const items = [...document.querySelectorAll('#situationBars .sit-item')];
    if (resetBars && !prefersReducedMotion) {
      items.forEach(item => {
        const fill = item.querySelector('.sit-bar-fill');
        if (fill) {
          fill.style.transition = 'none';
          fill.style.width = '0%';
          void fill.offsetWidth;
          fill.style.transition = '';
        }
      });
    }

    items.forEach((item, i) => {
      const key = item.dataset.sit;
      const fill = item.querySelector('.sit-bar-fill');
      if (fill && sitTargets[key]) {
        fill.style.transitionDelay = prefersReducedMotion ? '0ms' : `${i * 75}ms`;
        requestAnimationFrame(() => {
          fill.style.width = `${sitTargets[key].pct.toFixed(1)}%`;
        });
      }
    });

    if (typeof cancelSitAnim === 'function') cancelSitAnim();
    cancelSitAnim = animateValues(600, (e) => {
      items.forEach(item => {
        const key = item.dataset.sit;
        const st = sitStarts[key];
        const tg = sitTargets[key];
        if (!st || !tg) return;
        const c = st.cnt + (tg.cnt - st.cnt) * e;
        const p = st.pct + (tg.pct - st.pct) * e;
        const a = st.avg + (tg.avg - st.avg) * e;

        const statEl = item.querySelector('.sit-stat');
        const avgEl = item.querySelector('.sit-avg');
        if (statEl) statEl.textContent = `${fmtNum(c)} SKU (${fmtPct(p)})`;
        if (avgEl) avgEl.textContent = tg.cnt ? fmtRp(a) : '-';

        sitMem[key].cnt = c;
        sitMem[key].pct = p;
        sitMem[key].avg = a;
      });
    }, () => {
      ['Siang', 'Serbaguna', 'Malam'].forEach(k => {
        sitMem[k] = { ...sitTargets[k] };
      });
    });
  }

  function renderTable(data, shouldAnimate = false) {
    const sorted = [...data].sort((a, b) => {
      let va = a[state.sortKey];
      let vb = b[state.sortKey];
      if (typeof va === 'string' || typeof vb === 'string') {
        va = String(va ?? '').toLowerCase();
        vb = String(vb ?? '').toLowerCase();
        return state.sortDir === 'asc' ? va.localeCompare(vb, 'id') : vb.localeCompare(va, 'id');
      }
      const na = Number(va) || 0;
      const nb = Number(vb) || 0;
      return state.sortDir === 'asc' ? (na - nb) : (nb - na);
    });

    const totalPages = Math.max(1, Math.ceil(sorted.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * state.pageSize;
    const slice = sorted.slice(start, start + state.pageSize);

    const countEl = document.getElementById('tableCountText');
    if (countEl) {
      countEl.textContent = `${fmtNum(data.length)} Klik baris untuk detail piramida notes`;
    }
    document.getElementById('tableEmpty')?.classList.toggle('is-visible', slice.length === 0);

    const animClass = (shouldAnimate && !prefersReducedMotion) ? ' class="row-enter"' : '';
    const tbody = document.getElementById('catalogBody');
    if (tbody) {
      tbody.innerHTML = slice.map((d, i) => `
        <tr${animClass} style="--row-delay:${Math.min(i * 26, 260)}ms" data-id="${escapeHtml(d.id)}" tabindex="0">
          <td class="td-name" title="${escapeHtml(d.p)}">${escapeHtml(d.p)}</td>
          <td class="td-brand" title="${escapeHtml(d.b)}">${escapeHtml(d.b)}</td>
          <td><strong>${fmtRp(d.pr)}</strong></td>
          <td>${d.sz} ml</td>
          <td>${fmtRp(d.ppm)}</td>
          <td><span class="tag ${d.c === 'XDP' ? 'tag-dark' : d.c === 'EDP' ? 'tag-grey' : 'tag-light'}">${escapeHtml(d.c)}</span></td>
          <td><span class="tag tag-light">${escapeHtml(d.s)}</span></td>
          <td><span class="tag tag-light">${escapeHtml(d.g)}</span></td>
        </tr>
      `).join('');
    }

    const pageInfo = document.getElementById('pageInfo');
    if (pageInfo) {
      pageInfo.textContent = sorted.length
        ? `Halaman ${state.page}/${totalPages}`
        : 'Halaman 0/0';
    }
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    if (prevBtn) prevBtn.disabled = state.page <= 1;
    if (nextBtn) nextBtn.disabled = state.page >= totalPages;

    document.querySelectorAll('.catalog-table thead th[data-sort]').forEach(th => {
      const k = th.dataset.sort;
      th.classList.toggle('sorted', k === state.sortKey);
      const ind = th.querySelector('.sort-ind');
      if (ind) ind.textContent = k === state.sortKey ? (state.sortDir === 'asc' ? '▲' : '▼') : '↕';
    });

    syncTableScrollHint();
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function trapModalFocus(e) {
    const modal = document.getElementById('detailModal');
    if (!modal || !modal.classList.contains('open')) return;
    if (e.key === 'Escape') {
      closeModal();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusables = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function openModalById(id) {
    const d = BY_ID.get(String(id));
    const modal = document.getElementById('detailModal');
    if (!d || !modal) return;
    lastFocusedEl = document.activeElement;

    const diffPct = GLOBAL_MEDIAN ? ((d.pr - GLOBAL_MEDIAN) / GLOBAL_MEDIAN) * 100 : 0;
    const diffText = diffPct >= 0 ? `+${fmtPct(diffPct)} di atas median` : `${fmtPct(diffPct)} di bawah median`;

    setText('modalId', d.id);
    setText('modalTitle', d.p);
    setText('modalBrand', `${d.b} • ${d.g} • ${d.s}`);
    setText('modalPrice', fmtRp(d.pr));
    setText('modalPriceDiff', diffText);
    setText('modalSize', `${d.sz} ml (${d.c})`);
    setText('modalPpm', `${fmtRp(d.ppm)}/ml`);
    setText('modalTopNotes', d.tn || '-');
    setText('modalMidNotes', d.mn || '-');
    setText('modalBaseNotes', d.bn || '-');

    document.documentElement.classList.add('modal-open');
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.getElementById('modalCloseBtn')?.focus({ preventScroll: true });
  }

  function closeModal() {
    const modal = document.getElementById('detailModal');
    if (!modal || !modal.classList.contains('open')) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('modal-open');
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus({ preventScroll: true });
      lastFocusedEl = null;
    }
  }

  function exportFilteredCsv() {
    const rows = getFiltered();
    if (!rows.length) {
      showToast('Tidak ada data untuk diunduh.');
      return;
    }
    const headers = [
      'ID_Perfume', 'perfume', 'brand', 'price', 'size', 'price_per_ml',
      'concentrate', 'situation', 'gender', 'top_notes', 'mid_notes', 'base_notes'
    ];
    const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [headers.join(',')];
    rows.forEach(d => {
      lines.push([d.id, d.p, d.b, d.pr, d.sz, d.ppm, d.c, d.s, d.g, d.tn, d.mn, d.bn].map(csvCell).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parfum_filtered_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`CSV diunduh (${fmtNum(rows.length)} produk).`);
  }

  function renderAll(shouldAnimate = false) {
    const filtered = getFiltered();
    renderKPIs(filtered, shouldAnimate);
    updateBarChart(filtered);
    updateLineChart(filtered);
    updatePieChart(filtered);
    updateVolChart(filtered);
    renderHighlightList(filtered, shouldAnimate);
    renderTable(filtered, shouldAnimate);
  }

  function setActiveNav(sectionId) {
    document.querySelectorAll('.nav-item').forEach(x => {
      x.classList.toggle('active', x.dataset.section === sectionId);
    });
    document.querySelectorAll('.mobile-chip').forEach(x => {
      x.classList.toggle('active', x.dataset.section === sectionId);
    });
    moveGlider(document.getElementById('sidebarNav'));
    moveGlider(document.getElementById('mobileNav'));
  }

  function setupScrollSpy() {
    const sections = ['ringkasan', 'visualisasi', 'insight', 'katalog']
      .map(id => document.getElementById(id))
      .filter(Boolean);

    window.addEventListener('scroll', () => {
      window.ParfumCharts?.hideTooltip();
      if (Date.now() < spyLockUntil) return;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24) {
        const activeNav = document.querySelector('.nav-item.active');
        if (activeNav && activeNav.dataset.section !== 'katalog') setActiveNav('katalog');
        return;
      }
      const y = window.scrollY + 190;
      let current = sections[0]?.id || 'ringkasan';
      for (const sec of sections) {
        if (sec.offsetTop <= y) current = sec.id;
      }
      const activeNav = document.querySelector('.nav-item.active');
      if (activeNav && activeNav.dataset.section !== current) setActiveNav(current);
    }, { passive: true });
  }

  function bindSegmented(groupId, stateKey, onChange) {
    const el = document.getElementById(groupId);
    if (!el) return;
    registerGlider(el);

    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-val]');
      if (!btn || btn.dataset.val === state[stateKey]) return;
      el.querySelectorAll('button').forEach(b => {
        const isAct = b === btn;
        b.classList.toggle('active', isAct);
        b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      });
      moveGlider(el);
      state[stateKey] = btn.dataset.val;
      if (onChange) {
        onChange(btn.dataset.val);
      } else {
        state.page = 1;
        renderAll(true);
      }
    });
  }

  function bindEvents() {
    registerGlider(document.getElementById('sidebarNav'));
    registerGlider(document.getElementById('mobileNav'));

    bindSegmented('filterConcentrate', 'concentrate');
    bindSegmented('filterGender', 'gender', (val) => {
      applyTheme(val, true);
      state.page = 1;
      renderAll(true);
    });
    bindSegmented('filterSituation', 'situation');

    bindSegmented('toggleBarMode', 'barMode', () => {
      updateBarChart(getFiltered());
    });
    bindSegmented('toggleLineMode', 'lineMode', () => {
      updateLineChart(getFiltered());
      pulse(document.getElementById('lineHeroBlock'));
    });
    bindSegmented('togglePieMode', 'pieMode', () => {
      updatePieChart(getFiltered());
    });
    bindSegmented('toggleListMode', 'listMode', () => {
      renderHighlightList(getFiltered(), true);
    });

    // Search
    const searchInput = document.getElementById('searchInput');
    const clearBtn = document.getElementById('searchClearBtn');

    const syncSearchClear = () => {
      if (clearBtn && searchInput) {
        clearBtn.classList.toggle('is-visible', searchInput.value.length > 0);
      }
    };

    const runSearch = (immediate = false) => {
      if (!searchInput) return;
      syncSearchClear();
      clearTimeout(searchTimer);
      const val = searchInput.value;
      if (immediate || val === '') {
        state.search = val;
        state.page = 1;
        renderAll(true);
      } else {
        searchTimer = setTimeout(() => {
          state.search = val;
          state.page = 1;
          renderAll(true);
        }, 160);
      }
    };

    if (searchInput) {
      searchInput.addEventListener('input', () => runSearch(false));
      searchInput.addEventListener('search', () => runSearch(true));
    }
    if (clearBtn && searchInput) {
      clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        runSearch(true);
        searchInput.focus();
      });
    }

    // Reset all
    document.getElementById('resetAllBtn')?.addEventListener('click', () => {
      if (!hasActiveFilters()) {
        showToast('Semua filter sudah dalam kondisi default.');
        return;
      }
      clearTimeout(searchTimer);
      state.search = '';
      state.concentrate = 'ALL';
      state.situation = 'ALL';
      state.gender = 'ALL';
      state.page = 1;
      if (searchInput) searchInput.value = '';
      syncSearchClear();
      applyTheme('ALL', false);

      ['filterConcentrate', 'filterGender', 'filterSituation'].forEach(id => {
        const g = document.getElementById(id);
        if (!g) return;
        g.querySelectorAll('button').forEach(b => {
          const isAct = b.dataset.val === 'ALL';
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
        });
        moveGlider(g);
      });
      renderAll(true);
      showToast('Default.');
    });

    // Sorotan aroma klik
    document.getElementById('highlightList')?.addEventListener('click', (e) => {
      const pill = e.target.closest('.highlight-pill');
      if (!pill) return;
      if (pill.dataset.search) {
        clearTimeout(searchTimer);
        if (searchInput) searchInput.value = pill.dataset.search;
        syncSearchClear();
        state.search = pill.dataset.search;
        state.page = 1;
        renderAll(true);
        scrollToSection('katalog');
        showToast(`Filter aroma: "${pill.dataset.search}"`);
      } else if (pill.dataset.id) {
        openModalById(pill.dataset.id);
      }
    });

    // Tabel klik & keyboard
    const tbody = document.getElementById('catalogBody');
    tbody?.addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (tr) openModalById(tr.dataset.id);
    });
    tbody?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tr = e.target.closest('tr[data-id]');
        if (tr) {
          e.preventDefault();
          openModalById(tr.dataset.id);
        }
      }
    });

    // Sort header
    document.querySelectorAll('.catalog-table thead th[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const k = th.dataset.sort;
        if (state.sortKey === k) {
          state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          state.sortKey = k;
          state.sortDir = ['pr', 'sz', 'ppm'].includes(k) ? 'desc' : 'asc';
        }
        renderTable(getFiltered(), true);
      });
    });

    // Pagination
    document.getElementById('prevPageBtn')?.addEventListener('click', () => {
      if (state.page > 1) {
        state.page--;
        renderTable(getFiltered(), true);
      }
    });
    document.getElementById('nextPageBtn')?.addEventListener('click', () => {
      const maxPage = Math.max(1, Math.ceil(getFiltered().length / state.pageSize));
      if (state.page < maxPage) {
        state.page++;
        renderTable(getFiltered(), true);
      }
    });

    document.getElementById('exportCsvBtn')?.addEventListener('click', exportFilteredCsv);
    document.getElementById('modalCloseBtn')?.addEventListener('click', closeModal);
    document.getElementById('detailModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'detailModal') closeModal();
    });
    document.addEventListener('keydown', trapModalFocus);

    document.querySelectorAll('.nav-item, .mobile-chip').forEach(a => {
      a.addEventListener('click', () => {
        const targetId = a.dataset.section;
        if (!targetId) return;
        spyLockUntil = Date.now() + 850;
        setActiveNav(targetId);
      });
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        snapAllGliders();
        syncTableScrollHint();
      });
    }
    window.addEventListener('resize', () => {
      snapAllGliders();
      syncTableScrollHint();
      window.ParfumCharts?.hideTooltip();
    }, { passive: true });
    setupScrollSpy();
  }

  initStaticSubstructures();
  bindEvents();
  applyTheme('ALL', false);
  renderAll(true);
  releaseRevealItems();
  requestAnimationFrame(() => {
    snapAllGliders();
    syncTableScrollHint();
  });
})();