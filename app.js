'use strict';

(() => {
  const data = window.ATLAS || [];
  const byId = id => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'className') node.className = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k in node) node[k] = v;
      else node.setAttribute(k, v);
    }
    if (kids.length) node.append(...kids.filter(Boolean));
    return node;
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function icon(paths, viewBox = '0 0 16 16') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '1.4');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      svg.append(p);
    }
    return svg;
  }

  const FAMILY_LABEL = {
    Nature: 'Nature 系列',
    Cell: 'Cell 系列',
    Science: 'Science 系列',
    CS: '计算机顶会',
  };

  const SHOWCASE_IDS = [18, 42, 62, 22, 8, 100];

  const CURATED_ROWS = [
    { className: 'curated-row curated-row-pair-a', ids: [88, 87] },
    { className: 'curated-row curated-row-pair-b', ids: [63, 30] },
    { className: 'curated-row curated-row-pano', ids: [13] },
  ];

  // Hand-curated opening sequence highlighting fresh visual & disciplinary diversity
  // (avoids duplicating the hero cover & curated wall immediately above)
  const CURATED_LEAD = [
    90, 94, 6, 7, 26, 84, 59, 79, 95, 1, 4, 24,
    5, 9, 10, 17, 28, 31, 41, 64, 19, 32, 2, 11,
    18, 42, 62, 100, 22, 8, 88, 87, 63, 30, 13, 60,
    14, 15, 21, 23, 27, 46, 68, 70, 85,
  ];
  const curatedRank = new Map(CURATED_LEAD.map((n, i) => [n, i]));

  const pad3 = n => String(n).padStart(3, '0');
  const normalize = s => String(s || '').normalize('NFKC').toLowerCase();
  const isJournal = row => row.family !== 'CS';

  function figureLabel(row) {
    const [where, num] = row.figure.split(':');
    const prefix = where === 'main'
      ? '图 '
      : where.toLowerCase().includes('ext')
        ? '扩展数据图 '
        : '附图 ';
    return prefix + (num || row.figure);
  }

  function makeImg(asset, alt, loading = 'lazy') {
    return el('img', {
      loading,
      decoding: loading === 'eager' ? 'sync' : 'async',
      width: asset.w,
      height: asset.h,
      alt,
      src: asset.src,
    });
  }

  function externalLink(href, text, extraClass = '') {
    const a = el(
      'a',
      {
        href,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: ('prov-link ' + extraClass).trim(),
      },
      el('span', { textContent: text }),
      icon(['M5 11L11 5M6.5 5H11v4.5']),
    );
    return a;
  }

  function formatSourceUrl(url) {
    try {
      const u = new URL(url);
      if (u.hostname === 'doi.org' || u.hostname === 'dx.doi.org') {
        return 'DOI: ' + decodeURIComponent(u.pathname.slice(1));
      }
      if (u.hostname.includes('github.com')) {
        const parts = u.pathname.split('/').filter(Boolean);
        return parts.length >= 2 ? `GitHub · ${parts[0]}/${parts[1]}` : 'GitHub 仓库';
      }
      if (u.hostname.includes('huggingface.co')) {
        const parts = u.pathname.split('/').filter(Boolean);
        return parts.length >= 3 && parts[0] === 'datasets'
          ? `Hugging Face · ${parts[1]}/${parts[2]}`
          : 'Hugging Face 数据集';
      }
      if (u.hostname.includes('archive.ics.uci.edu')) return 'UCI 机器学习数据档案';
      if (u.hostname.includes('noaa.gov')) return 'NOAA 公开气象数据';
      if (u.hostname.includes('zenodo.org')) {
        const m = u.pathname.match(/records?\/(\d+)/);
        return m ? `Zenodo Record ${m[1]}` : 'Zenodo 公开档案';
      }
      if (u.hostname.includes('openneuro.org')) {
        const m = u.pathname.match(/(ds\d+)/);
        return m ? `OpenNeuro · ${m[1]}` : 'OpenNeuro 数据集';
      }
      if (u.hostname.includes('pangaea.de')) return 'PANGAEA 地球科学数据';
      if (u.hostname.includes('figshare.com')) return 'Figshare 数据档案';
      if (u.hostname.includes('datadryad.org')) return 'Dryad 公开数据';
      return u.hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  }

  function formatPaperId(paper) {
    if (paper.startsWith('10.')) return 'DOI: ' + paper;
    if (paper.startsWith('pmlr:')) return 'PMLR · ' + paper.slice(5);
    if (paper.startsWith('acl:')) return 'ACL Anthology · ' + paper.slice(4);
    return paper;
  }

  function canCurtainCompare(row) {
    if (!row.media.r || !row.media.o) return false;
    const ar = row.media.r.w / row.media.r.h;
    const ao = row.media.o.w / row.media.o.h;
    return Math.abs(ar - ao) < 0.02;
  }

  // Application state
  const PAGE_SIZE = 24;
  let filter = '*';
  let viewMode = 'transfer'; // 'transfer' | 'compare'
  let layoutMode = 'masonry'; // 'masonry' | 'grid'
  let sortMode = 'curated'; // 'curated' | 'desc' | 'asc'
  let limit = PAGE_SIZE;
  let found = [];
  let current = null;
  let detailTab = 'both';
  let triggerEl = null;
  let zoomTriggerEl = null;
  let showcaseIdx = 0;
  let lastColCount = 0;

  const detailDialog = byId('detail');
  const zoomDialog = byId('zoom');
  const cardsHost = byId('cards');
  const searchInput = byId('search');
  const searchClear = byId('search-clear');
  const sortSelect = byId('sort');

  // --- Series Quick Index in Hero ---
  function renderSeriesIndex() {
    const host = byId('series-index');
    host.replaceChildren(
      ...Object.entries(FAMILY_LABEL).map(([key, label]) => {
        const count = data.filter(r => r.family === key).length;
        const btn = el(
          'button',
          { type: 'button', className: 'series-link' },
          el('span', { textContent: label }),
          el('span', { className: 'series-link-count', textContent: String(count) }),
        );
        btn.addEventListener('click', () => {
          filter = key;
          limit = PAGE_SIZE;
          renderFilters();
          renderGallery();
          byId('collection').scrollIntoView({ behavior: 'smooth' });
        });
        return el('li', {}, btn);
      }),
    );
  }

  // --- Interactive Hero Showcase ---
  const showcaseRows = SHOWCASE_IDS
    .map(n => data.find(r => r.n === n))
    .filter(Boolean);

  function initShowcase() {
    if (!showcaseRows.length) return;
    const canvas = byId('showcase-canvas');
    const dots = byId('showcase-dots');

    canvas.replaceChildren(
      ...showcaseRows.map((row, idx) => {
        const image = el('img', {
          loading: idx <= 1 ? 'eager' : 'lazy',
          decoding: idx === 0 ? 'sync' : 'async',
          width: row.media.t.w,
          height: row.media.t.h,
          alt: `${row.transfer}（${row.venue} ${figureLabel(row)}）`,
          className: 'showcase-slide' + (idx === 0 ? ' is-active' : ''),
          src: row.media.t.src,
        });
        return image;
      }),
    );

    dots.replaceChildren(
      ...showcaseRows.map((row, idx) => {
        const b = el('button', {
          type: 'button',
          role: 'tab',
          textContent: String(idx + 1),
          'aria-selected': String(idx === 0),
          'aria-label': `精选 ${idx + 1}：${row.transfer}`,
        });
        b.addEventListener('click', () => setShowcase(idx));
        return b;
      }),
    );

    const openCurrent = source => openCase(showcaseRows[showcaseIdx], source);
    byId('showcase-open').addEventListener('click', e => openCurrent(e.currentTarget));
    byId('showcase-meta').addEventListener('click', e => openCurrent(e.currentTarget));

    byId('showcase-prev').addEventListener('click', () => {
      setShowcase((showcaseIdx - 1 + showcaseRows.length) % showcaseRows.length);
    });
    byId('showcase-next').addEventListener('click', () => {
      setShowcase((showcaseIdx + 1) % showcaseRows.length);
    });

    setShowcase(0);
  }

  function setShowcase(idx) {
    showcaseIdx = idx;
    const row = showcaseRows[idx];
    const slides = byId('showcase-canvas').children;
    const dots = byId('showcase-dots').children;
    for (let i = 0; i < slides.length; i++) {
      slides[i].classList.toggle('is-active', i === idx);
      dots[i].setAttribute('aria-selected', String(i === idx));
    }
    byId('showcase-open').setAttribute('aria-label', `打开展品 No.${pad3(row.n)}：${row.transfer}`);
    byId('showcase-meta').replaceChildren(
      el('span', { className: 'showcase-num', textContent: `No. ${pad3(row.n)}` }),
      el('span', { className: 'showcase-caption', textContent: row.transfer }),
      el('span', { className: 'showcase-venue', textContent: row.venue }),
    );
  }

  // --- Curated Highlights Wall ---
  function buildPlateCard(row, { mode = 'transfer', curated = false, uniform = false, eager = false } = {}) {
    const compare = mode === 'compare';
    let asset = row.media.t;
    let isStitchedPair = false;
    let isWithheldCompare = false;

    if (compare) {
      if (row.media.c) {
        asset = row.media.c;
        isStitchedPair = true;
      } else if (row.media.r) {
        asset = row.media.r;
      } else {
        asset = row.media.t;
        isWithheldCompare = Boolean(row.withheld);
      }
    }

    const primaryTitle = compare ? row.title : row.transfer;
    const secondaryText = compare
      ? `迁移 · ${row.transfer}`
      : `参考 · ${row.title}`;

    const frame = el('span', { className: 'plate-frame' });
    if (!uniform) {
      // Reserve exact natural aspect ratio to eliminate cumulative layout shift
      const ratio = asset.w / asset.h;
      const clamped = curated ? ratio : Math.max(0.66, Math.min(ratio, 4.4));
      frame.style.aspectRatio = String(clamped);
    }
    const altPrefix = compare
      ? (isStitchedPair ? '复刻与原刊对照' : isWithheldCompare ? '独立数据迁移图版' : '原刊复刻图')
      : '独立数据迁移图版';
    frame.append(makeImg(asset, `${altPrefix}：${primaryTitle}`, (curated || eager) ? 'eager' : 'lazy'));

    const mat = el('span', { className: 'plate-mat' });
    if (isStitchedPair) {
      mat.append(
        el(
          'span',
          { className: 'pair-rail', 'aria-hidden': 'true' },
          el('span', { textContent: '左 · 复刻图' }),
          el('span', { textContent: '右 · 原刊图' }),
        ),
      );
    } else if (compare && row.media.r) {
      mat.append(el('span', { className: 'pair-note', textContent: '复刻图 · 点击查看原刊对照' }));
    } else if (isWithheldCompare) {
      mat.append(el('span', { className: 'pair-note', textContent: '原刊图受插画授权限制 · 仅展迁移图版' }));
    }
    mat.append(frame);

    const placard = el(
      'span',
      { className: 'plate-placard' },
      el(
        'span',
        { className: 'plate-meta-row' },
        el(
          'span',
          { className: 'plate-source' },
          el('span', {
            className: 'plate-venue' + (isJournal(row) ? ' is-journal' : ''),
            textContent: row.venue,
          }),
          el('span', { className: 'plate-fig', textContent: `· ${figureLabel(row)}` }),
        ),
        el('span', { className: 'plate-num', textContent: `No. ${pad3(row.n)}` }),
      ),
      el('span', { className: 'plate-title', textContent: primaryTitle }),
      el('span', { className: 'plate-sub', textContent: secondaryText }),
    );

    const btn = el(
      'button',
      {
        type: 'button',
        className: 'plate' + (curated ? ' plate-curated' : ''),
      },
      mat,
      placard,
    );
    btn.addEventListener('click', () => openCase(row, btn));
    return btn;
  }

  function renderCuratedWall() {
    const wall = byId('curated-wall');
    wall.replaceChildren(
      ...CURATED_ROWS.map(spec => {
        const items = spec.ids
          .map(n => data.find(r => r.n === n))
          .filter(Boolean)
          .map(row => buildPlateCard(row, { mode: 'transfer', curated: true }));
        return el('div', { className: spec.className }, ...items);
      }),
    );
  }

  // --- Filters & Sorting ---
  function renderFilters() {
    const host = byId('filters');
    const keys = ['*', ...Object.keys(FAMILY_LABEL)];
    host.replaceChildren(
      ...keys.map(key => {
        const count = key === '*' ? data.length : data.filter(r => r.family === key).length;
        const btn = el(
          'button',
          { type: 'button', className: 'filter-btn' },
          el('span', { textContent: key === '*' ? '全部' : FAMILY_LABEL[key] }),
          el('span', { className: 'filter-count', textContent: String(count) }),
        );
        btn.setAttribute('aria-pressed', String(filter === key));
        btn.addEventListener('click', () => {
          filter = key;
          limit = PAGE_SIZE;
          renderFilters();
          renderGallery();
          const active = [...host.children].find(x => x.getAttribute('aria-pressed') === 'true');
          active?.focus();
        });
        return btn;
      }),
    );
  }

  function sortRows(a, b) {
    if (sortMode === 'asc') return a.n - b.n;
    if (sortMode === 'desc') return b.n - a.n;
    const ra = curatedRank.has(a.n) ? curatedRank.get(a.n) : 1000 + (100 - a.n);
    const rb = curatedRank.has(b.n) ? curatedRank.get(b.n) : 1000 + (100 - b.n);
    return ra - rb;
  }

  function getMasonryColumnCount() {
    const w = window.innerWidth;
    if (viewMode === 'compare') {
      return w >= 880 ? 2 : 1;
    }
    if (w >= 1060) return 3;
    if (w >= 640) return 2;
    return 1;
  }

  function estimateCardHeightWeight(row) {
    let asset = row.media.t;
    if (viewMode === 'compare') {
      asset = row.media.c ?? row.media.r ?? row.media.t;
    }
    const ratio = Math.max(0.66, Math.min(asset.w / asset.h, 4.4));
    // Relative image height for unit column width + placard/gap baseline
    return (1 / ratio) + 0.30;
  }

  function renderGallery() {
    const rawQuery = searchInput.value.trim();
    searchClear.hidden = rawQuery.length === 0;
    const tokens = normalize(rawQuery).split(/\s+/).filter(Boolean);

    found = data
      .filter(r => {
        if (filter !== '*' && r.family !== filter) return false;
        if (!tokens.length) return true;
        const hay = normalize([
          r.transfer,
          r.title,
          r.venue,
          FAMILY_LABEL[r.family],
          r.paper,
          r.figure,
          figureLabel(r),
          r.n,
          pad3(r.n),
          `no.${pad3(r.n)}`,
        ].join(' '));
        return tokens.every(t => hay.includes(t));
      })
      .sort(sortRows);

    const shown = Math.min(limit, found.length);
    const resultsEl = byId('results');
    if (!found.length) {
      resultsEl.textContent = '0 组展品';
    } else if (shown === found.length) {
      resultsEl.textContent = `共 ${found.length} 组展品`;
    } else {
      resultsEl.textContent = `显示 ${shown} / ${found.length} 组展品`;
    }

    if (!found.length) {
      const resetBtn = el('button', {
        type: 'button',
        className: 'btn-outline',
        textContent: '重置筛选与搜索',
      });
      resetBtn.addEventListener('click', () => {
        filter = '*';
        searchInput.value = '';
        limit = PAGE_SIZE;
        renderFilters();
        renderGallery();
        searchInput.focus();
      });
      cardsHost.replaceChildren(
        el(
          'div',
          { className: 'empty-state' },
          el('h3', { textContent: rawQuery ? `未找到与“${rawQuery}”相关的展品` : '当前筛选下暂无展品' }),
          el('p', { textContent: '可以尝试输入作者姓氏、期刊或会议名称（如 Nature、Cell、ICML）、数据集关键词或 DOI 片段。' }),
          resetBtn,
        ),
      );
      byId('pagination').hidden = true;
      return;
    }

    const slice = found.slice(0, limit);
    const useUniform = layoutMode === 'grid' && window.innerWidth > 600;

    if (useUniform) {
      const grid = el(
        'div',
        { className: 'uniform-grid' + (viewMode === 'compare' ? ' is-compare' : '') },
        ...slice.map((row, idx) => buildPlateCard(row, { mode: viewMode, uniform: true, eager: idx < 9 })),
      );
      cardsHost.replaceChildren(grid);
      lastColCount = 0;
    } else {
      const colCount = getMasonryColumnCount();
      lastColCount = colCount;
      const cols = Array.from({ length: colCount }, () => el('div', { className: 'masonry-col' }));
      const heights = new Array(colCount).fill(0);

      for (let idx = 0; idx < slice.length; idx++) {
        const row = slice[idx];
        let best = 0;
        for (let i = 1; i < colCount; i++) {
          if (heights[i] < heights[best]) best = i;
        }
        cols[best].append(buildPlateCard(row, { mode: viewMode, uniform: false, eager: idx < 9 }));
        heights[best] += estimateCardHeightWeight(row);
      }

      cardsHost.replaceChildren(el('div', { className: 'masonry-columns' }, ...cols));
    }

    const remaining = found.length - shown;
    const pagination = byId('pagination');
    if (remaining > 0) {
      pagination.hidden = false;
      byId('progress-fill').style.width = `${(shown / found.length) * 100}%`;
      byId('progress-label').textContent = `已展示 ${shown} / ${found.length} 组展品`;
      byId('more').textContent = `加载更多（剩余 ${remaining} 组）`;
    } else {
      pagination.hidden = true;
    }
  }

  // --- Detail Plate Reading Room ---
  function makeDetailPanel(key, row) {
    const asset = row.media[key];
    const titles = {
      t: '独立数据迁移图版',
      c: '复刻图与原刊图并列对照',
      r: '复刻图',
      o: '原刊图',
    };
    const labelText = titles[key];
    const zoomBtn = el(
      'button',
      { type: 'button', className: 'zoom-trigger' },
      icon(['M7 7m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M10 10l3.5 3.5', 'M7 5.2v3.6M5.2 7h3.6']),
      el('span', { textContent: '放大检视' }),
    );
    const fullZoomTitle = `No. ${pad3(row.n)} · ${labelText} — ${key === 't' ? row.transfer : row.title}`;
    zoomBtn.addEventListener('click', () => openZoom(asset, fullZoomTitle, zoomBtn));

    const header = el(
      'figcaption',
      {},
      el(
        'span',
        { className: 'panel-label' },
        el('span', { textContent: labelText }),
        el('span', { className: 'panel-dims', textContent: `${asset.w} × ${asset.h} px` }),
      ),
      zoomBtn,
    );

    const imgBtn = el(
      'button',
      {
        type: 'button',
        className: 'panel-image-btn',
        'aria-label': `放大查看${labelText}`,
      },
      makeImg(asset, `${labelText}：${key === 't' ? row.transfer : row.title}`, 'eager'),
    );
    imgBtn.addEventListener('click', () => openZoom(asset, fullZoomTitle, imgBtn));

    const fig = el('figure', { className: `detail-panel panel-${key}` }, header);
    if (key === 'c') {
      fig.append(
        el(
          'div',
          { className: 'split-header', 'aria-hidden': 'true' },
          el('span', { textContent: '左 · 复刻图' }),
          el('span', { textContent: '右 · 原刊图' }),
        ),
      );
    }
    fig.append(imgBtn);

    if (key === 'c') {
      fig.append(
        el('p', {
          className: 'panel-footnote',
          textContent: `参考原刊：${row.venue} · ${figureLabel(row)} · ${row.title}`,
        }),
      );
    }
    return fig;
  }

  function makeCurtainComparator(row) {
    let pos = 50;
    const stage = el('div', { className: 'curtain-stage' });
    stage.style.setProperty('--pos', '50%');

    const base = el('img', {
      src: row.media.o.src,
      alt: `原刊图：${row.title}`,
      className: 'curtain-base',
      loading: 'eager',
      decoding: 'async',
      width: row.media.o.w,
      height: row.media.o.h,
      draggable: false,
    });
    const over = el('img', {
      src: row.media.r.src,
      alt: `复刻图：${row.title}`,
      className: 'curtain-overlay',
      loading: 'eager',
      decoding: 'async',
      width: row.media.r.w,
      height: row.media.r.h,
      draggable: false,
    });
    const divider = el(
      'div',
      { className: 'curtain-divider', 'aria-hidden': 'true' },
      el('span', { className: 'curtain-handle' }, icon(['M6 5L3 8l3 3M10 5l3 3-3 3'])),
    );
    stage.append(base, over, divider);

    const slider = el('input', {
      type: 'range',
      min: '0',
      max: '100',
      value: '50',
      'aria-label': '拖动调整复刻图与原刊图分割比例',
    });

    const update = next => {
      pos = Math.max(0, Math.min(100, next));
      stage.style.setProperty('--pos', pos.toFixed(1) + '%');
      slider.value = String(Math.round(pos));
    };

    slider.addEventListener('input', () => update(Number(slider.value)));

    let dragging = false;
    const setFromPointer = e => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width) return;
      update(((e.clientX - rect.left) / rect.width) * 100);
    };
    stage.addEventListener('pointerdown', e => {
      dragging = true;
      stage.setPointerCapture(e.pointerId);
      setFromPointer(e);
    });
    stage.addEventListener('pointermove', e => {
      if (dragging) setFromPointer(e);
    });
    stage.addEventListener('pointerup', () => { dragging = false; });
    stage.addEventListener('pointercancel', () => { dragging = false; });

    return el(
      'div',
      { className: 'curtain-box' },
      el(
        'div',
        { className: 'curtain-head' },
        el('span', { textContent: '拖动中线对照复刻图（左）与原刊图（右）' }),
        el('span', { className: 'panel-dims', textContent: `${row.media.r.w} × ${row.media.r.h} px` }),
      ),
      el('div', { className: 'curtain-canvas-wrap' }, stage),
      el(
        'div',
        { className: 'curtain-range-bar' },
        el('span', { textContent: '复刻图' }),
        slider,
        el('span', { textContent: '原刊图' }),
      ),
    );
  }

  function renderExhibitStage(row, host) {
    const kids = [];
    const hasCompare = !row.withheld && (row.media.c || (row.media.r && row.media.o));

    if (detailTab === 'curtain' && canCurtainCompare(row)) {
      kids.push(makeCurtainComparator(row));
    } else if (detailTab === 'transfer') {
      kids.push(makeDetailPanel('t', row));
    } else if (detailTab === 'compare' && hasCompare) {
      if (row.media.c) {
        kids.push(makeDetailPanel('c', row));
      } else {
        kids.push(el('div', { className: 'pair-side-by-side' }, makeDetailPanel('r', row), makeDetailPanel('o', row)));
      }
    } else {
      // 'both': full-width vertical reading stack preserves readability of wide comparison pairs
      kids.push(makeDetailPanel('t', row));
      if (row.media.c) {
        kids.push(makeDetailPanel('c', row));
      } else if (row.media.r && row.media.o) {
        kids.push(el('div', { className: 'pair-side-by-side' }, makeDetailPanel('r', row), makeDetailPanel('o', row)));
      } else if (row.withheld) {
        kids.push(
          el(
            'div',
            { className: 'withheld-notice' },
            el('p', {
              textContent: '本展品原刊图包含第三方独立授权插画，故公开画廊不直接转载原刊与复刻画面，仅提供正式出版页面链接以供对照查阅。',
            }),
            externalLink(row.links.original, '前往原刊查阅原图'),
          ),
        );
      }
    }
    host.replaceChildren(...kids);
  }

  function openCase(row, source = null, writeHash = true) {
    if (source) triggerEl = source;
    current = row;
    if (writeHash) {
      history.replaceState(null, '', '#case-' + pad3(row.n));
    }

    const sequence = found.some(z => z.n === row.n) ? found : [...data].sort(sortRows);
    const idx = sequence.indexOf(row);
    byId('detail-pos').textContent = `No. ${pad3(row.n)} · ${idx + 1} / ${sequence.length}`;

    const prevBtn = byId('prev');
    const nextBtn = byId('next');
    const prevRow = sequence[idx - 1];
    const nextRow = sequence[idx + 1];
    prevBtn.disabled = !prevRow;
    nextBtn.disabled = !nextRow;
    prevBtn.onclick = () => prevRow && openCase(prevRow);
    nextBtn.onclick = () => nextRow && openCase(nextRow);

    byId('copy-label').textContent = '复制链接';

    const byline = el(
      'div',
      { className: 'exhibit-byline' },
      el('span', {
        className: 'byline-venue' + (isJournal(row) ? ' is-journal' : ''),
        textContent: row.venue,
      }),
      el('span', { className: 'byline-sep', textContent: '·', 'aria-hidden': 'true' }),
      el('span', { textContent: figureLabel(row) }),
      el('span', { className: 'byline-sep', textContent: '·', 'aria-hidden': 'true' }),
      el('span', { textContent: `参考论文：${row.title}` }),
      el('span', { className: 'byline-sep', textContent: '·', 'aria-hidden': 'true' }),
      el('a', {
        href: row.links.original,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'byline-doi',
        textContent: formatPaperId(row.paper),
      }),
    );

    const head = el(
      'header',
      { className: 'exhibit-head' },
      el('h2', { id: 'detail-heading', textContent: row.transfer }),
      byline,
    );

    const hasCompare = !row.withheld && (row.media.c || (row.media.r && row.media.o));
    const hasCurtain = canCurtainCompare(row);
    detailTab = 'both';

    const stageHost = el('div', { className: 'exhibit-stage' });
    let tabsBar = null;

    if (hasCompare) {
      const tabs = [
        ['both', '完整展陈'],
        ['transfer', '仅看迁移'],
        ['compare', '复刻对照'],
        ...(hasCurtain ? [['curtain', '卷帘对比']] : []),
      ];
      const group = el('div', { className: 'exhibit-tab-group', role: 'tablist', 'aria-label': '展品视图' });
      const syncTabs = () => {
        for (const b of group.children) {
          b.setAttribute('aria-selected', String(b.dataset.tab === detailTab));
        }
        renderExhibitStage(row, stageHost);
      };
      group.append(
        ...tabs.map(([key, label]) => {
          const b = el('button', {
            type: 'button',
            role: 'tab',
            textContent: label,
            dataset: { tab: key },
            'aria-selected': String(key === detailTab),
          });
          b.addEventListener('click', () => {
            detailTab = key;
            syncTabs();
          });
          return b;
        }),
      );
      tabsBar = el('div', { className: 'exhibit-tabs' }, group);
    }

    renderExhibitStage(row, stageHost);

    // Provenance ledger
    const transferLinks = [...new Set((row.links.transfer || []).filter(u => u && u !== row.links.original))];
    const prov = el('dl', { className: 'provenance' });

    prov.append(
      el(
        'div',
        { className: 'prov-group' },
        el('dt', { textContent: '原刊出处' }),
        el('dd', {}, externalLink(row.links.original, formatPaperId(row.paper), 'is-mono')),
      ),
    );

    if (transferLinks.length) {
      prov.append(
        el(
          'div',
          { className: 'prov-group' },
          el('dt', { textContent: '迁移数据来源' }),
          el('dd', {}, ...transferLinks.map(u => externalLink(u, formatSourceUrl(u)))),
        ),
      );
    }

    const licenseKids = [];
    if (!row.withheld) {
      licenseKids.push(externalLink('https://creativecommons.org/licenses/by/4.0/', '原刊许可 · CC BY 4.0'));
    }
    if (row.rights && row.rights.includes('CC BY-SA')) {
      licenseKids.push(externalLink('https://creativecommons.org/licenses/by-sa/4.0/', '相关素材许可 · CC BY-SA 4.0'));
    }
    if (licenseKids.length) {
      prov.append(
        el(
          'div',
          { className: 'prov-group' },
          el('dt', { textContent: '开放许可' }),
          el('dd', {}, ...licenseKids),
        ),
      );
    }

    const noteKids = [];
    if (row.rights) noteKids.push(el('span', { textContent: row.rights }));
    noteKids.push(
      el('span', {
        className: 'prov-note',
        textContent: '页面展示为等比缩放预览图；独立数据迁移图版采用公开实测数据绘制，不代表或延伸原刊实验结论。',
      }),
    );
    prov.append(
      el(
        'div',
        { className: 'prov-group prov-wide' },
        el('dt', { textContent: '署名与说明' }),
        el('dd', {}, ...noteKids),
      ),
    );

    byId('exhibit').replaceChildren(head, ...(tabsBar ? [tabsBar] : []), stageHost, prov);

    if (!detailDialog.open) {
      detailDialog.showModal();
      byId('close').focus();
    }
    detailDialog.scrollTop = 0;
  }

  // --- High-Resolution Zoom & Pan Lightbox ---
  let zoomAsset = null;
  let zoomScale = 0; // 0 = fit viewport, > 0 = percentage multiplier (1.0, 1.8, 2.6, etc.)
  let zoomImg = null;
  const zoomFrame = byId('zoomframe');

  function applyZoom(scale) {
    if (!zoomAsset || !zoomImg) return;
    zoomScale = scale === 0 ? 0 : Math.max(0.5, Math.min(3.5, scale));

    if (zoomScale === 0) {
      zoomFrame.classList.remove('is-zoomed');
      zoomImg.style.width = '';
      zoomImg.style.height = '';
      byId('zoom-readout').textContent = '适合';
    } else {
      const prevCX = (zoomFrame.scrollLeft + zoomFrame.clientWidth / 2) / Math.max(1, zoomFrame.scrollWidth);
      const prevCY = (zoomFrame.scrollTop + zoomFrame.clientHeight / 2) / Math.max(1, zoomFrame.scrollHeight);

      zoomFrame.classList.add('is-zoomed');
      const targetW = Math.round(zoomAsset.w * zoomScale);
      zoomImg.style.width = targetW + 'px';
      zoomImg.style.height = 'auto';
      byId('zoom-readout').textContent = Math.round(zoomScale * 100) + '%';

      requestAnimationFrame(() => {
        zoomFrame.scrollLeft = Math.max(0, prevCX * zoomFrame.scrollWidth - zoomFrame.clientWidth / 2);
        zoomFrame.scrollTop = Math.max(0, prevCY * zoomFrame.scrollHeight - zoomFrame.clientHeight / 2);
      });
    }

    const presets = [
      ['zoom-fit', zoomScale === 0],
      ['zoom-100', Math.abs(zoomScale - 1) < 0.02],
      ['zoom-180', Math.abs(zoomScale - 1.8) < 0.02],
      ['zoom-260', Math.abs(zoomScale - 2.6) < 0.02],
    ];
    for (const [id, active] of presets) {
      byId(id).setAttribute('aria-pressed', String(active));
    }
  }

  function stepZoom(delta) {
    if (!zoomAsset) return;
    if (zoomScale === 0) {
      const fitScale = zoomImg ? zoomImg.getBoundingClientRect().width / zoomAsset.w : 0.7;
      applyZoom(delta > 0 ? Math.max(1, fitScale + 0.4) : Math.max(0.5, fitScale - 0.2));
    } else {
      const next = zoomScale + delta;
      if (next <= 0.55 && delta < 0) applyZoom(0);
      else applyZoom(next);
    }
  }

  function openZoom(asset, title, sourceBtn) {
    zoomTriggerEl = sourceBtn;
    zoomAsset = asset;
    byId('zoomtitle').textContent = title;
    byId('zoomdims').textContent = `${asset.w} × ${asset.h} px`;

    zoomImg = makeImg(asset, title, 'eager');
    const stage = el('div', { className: 'zoom-stage' }, zoomImg);
    zoomFrame.replaceChildren(stage);
    zoomFrame.scrollTop = 0;
    zoomFrame.scrollLeft = 0;

    let dragActive = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let startSL = 0;
    let startST = 0;

    zoomFrame.onpointerdown = e => {
      if (zoomScale === 0) return;
      dragActive = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      startSL = zoomFrame.scrollLeft;
      startST = zoomFrame.scrollTop;
      zoomFrame.classList.add('is-dragging');
      zoomFrame.setPointerCapture(e.pointerId);
    };
    zoomFrame.onpointermove = e => {
      if (!dragActive) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      zoomFrame.scrollLeft = startSL - dx;
      zoomFrame.scrollTop = startST - dy;
    };
    const endDrag = () => {
      dragActive = false;
      zoomFrame.classList.remove('is-dragging');
    };
    zoomFrame.onpointerup = endDrag;
    zoomFrame.onpointercancel = endDrag;

    zoomImg.addEventListener('click', () => {
      if (moved) {
        moved = false;
        return;
      }
      applyZoom(zoomScale === 0 ? 1.8 : 0);
    });

    zoomDialog.showModal();
    applyZoom(0);
    byId('zoomclose').focus();
  }

  byId('zoom-fit').addEventListener('click', () => applyZoom(0));
  byId('zoom-100').addEventListener('click', () => applyZoom(1));
  byId('zoom-180').addEventListener('click', () => applyZoom(1.8));
  byId('zoom-260').addEventListener('click', () => applyZoom(2.6));
  byId('zoom-in').addEventListener('click', () => stepZoom(0.35));
  byId('zoom-out').addEventListener('click', () => stepZoom(-0.35));

  zoomFrame.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    stepZoom(e.deltaY < 0 ? 0.25 : -0.25);
  }, { passive: false });

  // --- Controls & Events ---
  byId('mode-transfer').addEventListener('click', () => {
    if (viewMode === 'transfer') return;
    viewMode = 'transfer';
    byId('mode-transfer').setAttribute('aria-pressed', 'true');
    byId('mode-compare').setAttribute('aria-pressed', 'false');
    renderGallery();
  });

  byId('mode-compare').addEventListener('click', () => {
    if (viewMode === 'compare') return;
    viewMode = 'compare';
    byId('mode-transfer').setAttribute('aria-pressed', 'false');
    byId('mode-compare').setAttribute('aria-pressed', 'true');
    renderGallery();
  });

  byId('layout-masonry').addEventListener('click', () => {
    if (layoutMode === 'masonry') return;
    layoutMode = 'masonry';
    byId('layout-masonry').setAttribute('aria-pressed', 'true');
    byId('layout-grid').setAttribute('aria-pressed', 'false');
    renderGallery();
  });

  byId('layout-grid').addEventListener('click', () => {
    if (layoutMode === 'grid') return;
    layoutMode = 'grid';
    byId('layout-masonry').setAttribute('aria-pressed', 'false');
    byId('layout-grid').setAttribute('aria-pressed', 'true');
    renderGallery();
  });

  sortSelect.addEventListener('change', () => {
    sortMode = sortSelect.value;
    limit = PAGE_SIZE;
    renderGallery();
  });

  searchInput.addEventListener('input', () => {
    limit = PAGE_SIZE;
    renderGallery();
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    limit = PAGE_SIZE;
    renderGallery();
    searchInput.focus();
  });

  byId('more').addEventListener('click', () => {
    limit += PAGE_SIZE;
    renderGallery();
  });

  byId('show-all').addEventListener('click', () => {
    limit = found.length;
    renderGallery();
  });

  byId('random-plate').addEventListener('click', e => {
    if (!data.length) return;
    const pool = current ? data.filter(r => r.n !== current.n) : data;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    openCase(pick, e.currentTarget);
  });

  byId('copy-link').addEventListener('click', async () => {
    if (!current) return;
    const url = new URL('#case-' + pad3(current.n), location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      byId('copy-label').textContent = '已复制';
      window.setTimeout(() => {
        byId('copy-label').textContent = '复制链接';
      }, 1800);
    } catch {
      location.hash = '#case-' + pad3(current.n);
      byId('copy-label').textContent = '已更新地址';
    }
  });

  // Backdrop click to close dialogs
  detailDialog.addEventListener('click', e => {
    if (e.target === detailDialog) detailDialog.close();
  });
  zoomDialog.addEventListener('click', e => {
    if (e.target === zoomDialog) zoomDialog.close();
  });

  byId('close').addEventListener('click', () => detailDialog.close());
  byId('zoomclose').addEventListener('click', () => zoomDialog.close());

  zoomDialog.addEventListener('close', () => {
    zoomAsset = null;
    zoomImg = null;
    zoomTriggerEl?.focus();
  });

  detailDialog.addEventListener('close', () => {
    if (location.hash.startsWith('#case-')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    triggerEl?.focus({ preventScroll: true });
  });

  // Global keyboard shortcuts
  window.addEventListener('keydown', e => {
    if (zoomDialog.open) {
      if (e.key === '+' || e.key === '=') { e.preventDefault(); stepZoom(0.35); }
      else if (e.key === '-') { e.preventDefault(); stepZoom(-0.35); }
      else if (e.key === '0') { e.preventDefault(); applyZoom(0); }
      return;
    }
    if (detailDialog.open) {
      if (e.key === 'ArrowLeft' && !byId('prev').disabled) {
        e.preventDefault();
        byId('prev').click();
      } else if (e.key === 'ArrowRight' && !byId('next').disabled) {
        e.preventDefault();
        byId('next').click();
      }
      return;
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = document.activeElement?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        searchInput.focus();
        searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  });

  // Reflow masonry only when column breakpoint crosses
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      if (layoutMode === 'masonry' || window.innerWidth <= 600) {
        const nextCols = getMasonryColumnCount();
        if (nextCols !== lastColCount) renderGallery();
      }
    });
  });

  function openFromHash() {
    const m = location.hash.match(/^#case-(\d{1,3})$/);
    if (!m) return;
    const row = data.find(x => x.n === Number(m[1]));
    if (row) openCase(row, null, false);
  }
  window.addEventListener('hashchange', openFromHash);

  // Cursor-tracked optical glint on Starfinder entry controls
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const node of document.querySelectorAll('[data-spotlight]')) {
      node.addEventListener('pointermove', e => {
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        node.style.setProperty('--mx', `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
        node.style.setProperty('--my', `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
      });
      node.addEventListener('pointerleave', () => {
        node.style.setProperty('--mx', '50%');
        node.style.setProperty('--my', '50%');
      });
    }
  }

  // Boot
  renderSeriesIndex();
  initShowcase();
  renderCuratedWall();
  renderFilters();
  renderGallery();
  openFromHash();
})();
