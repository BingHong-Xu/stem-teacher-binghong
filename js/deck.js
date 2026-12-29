/* ==========================================================================
   徐秉鴻老師 互動式 HTML 簡報引擎核心腳本 (js/deck.js)
   Features:
   - ResizeObserver 1280x720 16:9 precision scaling (zero blur, zero overflow)
   - Hash deep-linking (#slide-1 .. #slide-N)
   - Keyboard shortcuts (ArrowLeft/Right, Space, PageUp/Down, Home/End, O, N, T, D, F, Esc)
   - Touch horizontal swipe + stage edge-tap navigation
   - Slide Overview Grid (O), Floating Speaker Notes (N), Reflowed Reading Mode (T)
   - Warm Editorial / Dark Theater Theme Switcher (D), Fullscreen / Immersive (F)
   ========================================================================== */
(function () {
  'use strict';

  const stageWrap = document.getElementById('deckStageWrap');
  const stageScaler = document.getElementById('deckStageScaler');
  const slides = Array.from(document.querySelectorAll('.deck-slide'));
  const total = slides.length;
  if (!stageWrap || !stageScaler || total === 0) return;

  const prevBtn = document.getElementById('deckPrevBtn');
  const nextBtn = document.getElementById('deckNextBtn');
  const tapPrev = document.getElementById('stageTapPrev');
  const tapNext = document.getElementById('stageTapNext');
  const progressSection = document.getElementById('progressSection');
  const progressCount = document.getElementById('progressCount');
  const progressTrack = document.getElementById('progressTrack');
  const progressFill = document.getElementById('progressFill');
  const slideBadge = document.getElementById('slideIndexBadge');
  const linkStrip = document.getElementById('deckLinkStrip');
  const chapterBar = document.getElementById('deckChapterBar');

  const btnOverview = document.getElementById('btnOverview');
  const btnNotes = document.getElementById('btnNotes');
  const btnReading = document.getElementById('btnReading');
  const btnTheme = document.getElementById('btnDeckTheme');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const btnExitImmersive = document.getElementById('btnExitImmersive');

  const overviewOverlay = document.getElementById('overviewOverlay');
  const overviewGrid = document.getElementById('overviewGrid');
  const overviewClose = document.getElementById('overviewCloseBtn');

  const notesPanel = document.getElementById('notesPanel');
  const notesClose = document.getElementById('notesCloseBtn');
  const notesSlideNum = document.getElementById('notesSlideNum');
  const notesTitle = document.getElementById('notesTitle');
  const notesBody = document.getElementById('notesBody');

  const readingOverlay = document.getElementById('readingOverlay');
  const readingContainer = document.getElementById('readingContainer');
  const readingClose = document.getElementById('readingCloseBtn');

  // Parse structured metadata JSON
  let deckMeta = [];
  const metaScript = document.getElementById('deck-data');
  if (metaScript) {
    try {
      deckMeta = JSON.parse(metaScript.textContent || '[]');
    } catch (e) {
      deckMeta = [];
    }
  }

  let currentIndex = 0;
  let notesOpen = false;
  let overviewOpen = false;
  let readingOpen = false;
  let lightboxOpen = false;
  let lightboxItems = [];
  let lightboxIndex = 0;
  let lightboxZoomed = false;
  let overviewSectionFilter = 'ALL';
  let overviewSearchQuery = '';
  let chapters = [];
  const preloadedSrcs = new Set();

  // Dynamic Lightbox + Progress Tooltip Creation (works on all decks automatically!)
  let progressTooltip = null;
  if (progressTrack) {
    progressTooltip = document.createElement('div');
    progressTooltip.className = 'progress-tooltip';
    progressTooltip.setAttribute('aria-hidden', 'true');
    progressTrack.appendChild(progressTooltip);
  }

  const lightboxEl = document.createElement('div');
  lightboxEl.id = 'deckLightbox';
  lightboxEl.className = 'deck-lightbox';
  lightboxEl.setAttribute('role', 'dialog');
  lightboxEl.setAttribute('aria-modal', 'true');
  lightboxEl.setAttribute('aria-label', '高畫質影像放大檢視');
  lightboxEl.innerHTML = `
    <div class="lightbox-topbar">
      <span class="lightbox-counter" id="lbCounter">1 / 1</span>
      <div class="lightbox-actions">
        <button type="button" class="lightbox-btn" id="lbZoomBtn" title="切換 1:1 放大檢視（適合閱讀新聞與獎狀細節）">🔍 放大</button>
        <a class="lightbox-btn" id="lbOpenBtn" href="#" target="_blank" rel="noopener noreferrer" title="在新分頁開啟原始高畫質圖片">↗ 原圖</a>
        <button type="button" class="lightbox-btn" id="lbCloseBtn" aria-label="關閉放大檢視">✕ 關閉</button>
      </div>
    </div>
    <div class="lightbox-stage" id="lbStage">
      <img class="lightbox-img" id="lbImg" src="" alt="">
    </div>
    <div class="lightbox-bottombar">
      <button type="button" class="lightbox-nav-btn lightbox-nav-prev" id="lbPrevBtn" aria-label="上一張影像">‹</button>
      <div class="lightbox-caption" id="lbCaption"></div>
      <button type="button" class="lightbox-nav-btn lightbox-nav-next" id="lbNextBtn" aria-label="下一張影像">›</button>
    </div>
  `;
  document.body.appendChild(lightboxEl);

  const lbCounter = lightboxEl.querySelector('#lbCounter');
  const lbZoomBtn = lightboxEl.querySelector('#lbZoomBtn');
  const lbOpenBtn = lightboxEl.querySelector('#lbOpenBtn');
  const lbCloseBtn = lightboxEl.querySelector('#lbCloseBtn');
  const lbPrevBtn = lightboxEl.querySelector('#lbPrevBtn');
  const lbNextBtn = lightboxEl.querySelector('#lbNextBtn');
  const lbStage = lightboxEl.querySelector('#lbStage');
  const lbImg = lightboxEl.querySelector('#lbImg');
  const lbCaption = lightboxEl.querySelector('#lbCaption');

  function getSlideGallery(slideEl) {
    if (!slideEl) return [];
    const imgs = Array.from(slideEl.querySelectorAll('.sl-photo-frame img, .sl-inline-cert img'));
    return imgs.map((img) => {
      const fig = img.closest('figure');
      const capEl = fig ? fig.querySelector('figcaption') : null;
      return {
        src: img.getAttribute('src') || '',
        alt: img.getAttribute('alt') || '',
        caption: (capEl ? capEl.textContent : img.getAttribute('alt')) || '',
        contain: img.classList.contains('contain') || img.classList.contains('contain-dark')
      };
    }).filter((item) => item.src);
  }

  function renderLightboxItem() {
    if (!lightboxItems.length) return;
    const item = lightboxItems[lightboxIndex];
    lbImg.src = item.src;
    lbImg.alt = item.alt || item.caption;
    lbCaption.textContent = item.caption || item.alt || '';
    lbOpenBtn.href = item.src;
    lbCounter.textContent = `${lightboxIndex + 1} / ${lightboxItems.length}`;
    const multi = lightboxItems.length > 1;
    lbPrevBtn.style.display = multi ? 'inline-flex' : 'none';
    lbNextBtn.style.display = multi ? 'inline-flex' : 'none';
    lbPrevBtn.disabled = lightboxIndex === 0;
    lbNextBtn.disabled = lightboxIndex === lightboxItems.length - 1;
    lightboxZoomed = false;
    lbStage.classList.remove('is-zoomed');
    lbZoomBtn.textContent = '🔍 放大';
    lbStage.scrollTop = 0;
    lbStage.scrollLeft = 0;
  }

  function openLightbox(items, startIdx) {
    if (!items || !items.length) return;
    lightboxItems = items;
    lightboxIndex = Math.max(0, Math.min(items.length - 1, startIdx || 0));
    lightboxOpen = true;
    lightboxEl.classList.add('is-open');
    renderLightboxItem();
    lbCloseBtn.focus();
  }

  function closeLightbox() {
    lightboxOpen = false;
    lightboxEl.classList.remove('is-open');
    lightboxZoomed = false;
    lbStage.classList.remove('is-zoomed');
  }

  function toggleLightboxZoom() {
    lightboxZoomed = !lightboxZoomed;
    lbStage.classList.toggle('is-zoomed', lightboxZoomed);
    lbZoomBtn.textContent = lightboxZoomed ? '🗗 還原' : '🔍 放大';
  }

  lbCloseBtn.addEventListener('click', closeLightbox);
  lbZoomBtn.addEventListener('click', toggleLightboxZoom);
  lbImg.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleLightboxZoom();
  });
  lbStage.addEventListener('click', (e) => {
    if (e.target === lbStage) closeLightbox();
  });
  lightboxEl.addEventListener('click', (e) => {
    if (e.target === lightboxEl) closeLightbox();
  });
  lbPrevBtn.addEventListener('click', () => {
    if (lightboxIndex > 0) { lightboxIndex -= 1; renderLightboxItem(); }
  });
  lbNextBtn.addEventListener('click', () => {
    if (lightboxIndex < lightboxItems.length - 1) { lightboxIndex += 1; renderLightboxItem(); }
  });

  // Mobile horizontal swipe inside Lightbox when not zoomed
  let lbTouchX = 0;
  let lbTouchY = 0;
  lbStage.addEventListener('touchstart', (e) => {
    if (!lightboxOpen || lightboxZoomed || !e.touches || !e.touches[0]) return;
    lbTouchX = e.touches[0].clientX;
    lbTouchY = e.touches[0].clientY;
  }, { passive: true });
  lbStage.addEventListener('touchend', (e) => {
    if (!lightboxOpen || lightboxZoomed || !e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - lbTouchX;
    const dy = e.changedTouches[0].clientY - lbTouchY;
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0 && lightboxIndex < lightboxItems.length - 1) {
        lightboxIndex += 1;
        renderLightboxItem();
      } else if (dx > 0 && lightboxIndex > 0) {
        lightboxIndex -= 1;
        renderLightboxItem();
      }
    }
  }, { passive: true });

  // Inject compact Presentation Stopwatch inside Speaker Notes Panel
  if (notesPanel && !notesPanel.querySelector('.notes-timer-bar')) {
    const timerBar = document.createElement('div');
    timerBar.className = 'notes-timer-bar';
    timerBar.innerHTML = `
      <span class="notes-timer-display" id="notesTimerDisplay" title="簡報計時器">⏱️ 00:00</span>
      <div class="notes-timer-actions">
        <button type="button" class="notes-timer-btn" id="notesTimerToggle">開始計時</button>
        <button type="button" class="notes-timer-btn" id="notesTimerReset">歸零</button>
      </div>
    `;
    const head = notesPanel.querySelector('.notes-head');
    if (head && head.nextSibling) notesPanel.insertBefore(timerBar, head.nextSibling);
    else notesPanel.appendChild(timerBar);

    let elapsedSec = 0;
    let timerId = null;
    const displayEl = timerBar.querySelector('#notesTimerDisplay');
    const toggleBtn = timerBar.querySelector('#notesTimerToggle');
    const resetBtn = timerBar.querySelector('#notesTimerReset');

    const renderTimer = () => {
      const m = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const s = String(elapsedSec % 60).padStart(2, '0');
      displayEl.textContent = `⏱️ ${m}:${s}`;
    };

    toggleBtn.addEventListener('click', () => {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
        toggleBtn.textContent = '繼續';
        toggleBtn.classList.remove('is-running');
      } else {
        timerId = setInterval(() => {
          elapsedSec += 1;
          renderTimer();
        }, 1000);
        toggleBtn.textContent = '暫停';
        toggleBtn.classList.add('is-running');
      }
    });

    resetBtn.addEventListener('click', () => {
      if (timerId) { clearInterval(timerId); timerId = null; }
      elapsedSec = 0;
      toggleBtn.textContent = '開始計時';
      toggleBtn.classList.remove('is-running');
      renderTimer();
    });
  }

  // Wire click-to-zoom affordance on all slide photos
  slides.forEach((sl) => {
    const imgs = Array.from(sl.querySelectorAll('.sl-photo-frame img, .sl-inline-cert img'));
    imgs.forEach((img, imgIdx) => {
      const frame = img.closest('.sl-photo-frame, .sl-inline-cert');
      if (frame && frame.classList.contains('sl-photo-frame') && !frame.querySelector('.sl-zoom-hint')) {
        const hint = document.createElement('span');
        hint.className = 'sl-zoom-hint';
        hint.textContent = '🔍 點擊放大';
        hint.setAttribute('aria-hidden', 'true');
        frame.appendChild(hint);
      }
      img.setAttribute('role', 'button');
      img.setAttribute('tabindex', '0');
      if (!img.getAttribute('title')) {
        img.setAttribute('title', '點擊放大檢視高畫質影像');
      }
      const triggerOpen = (e) => {
        e.preventDefault();
        e.stopPropagation();
        openLightbox(getSlideGallery(sl), imgIdx);
      };
      img.addEventListener('click', triggerOpen);
      img.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') triggerOpen(e);
      });
    });
  });

  // Preload adjacent slide images for snappy transitions
  function preloadSlide(idx) {
    if (idx < 0 || idx >= total) return;
    const imgs = slides[idx].querySelectorAll('img[src]');
    imgs.forEach((img) => {
      const src = img.getAttribute('src');
      if (src && !preloadedSrcs.has(src)) {
        preloadedSrcs.add(src);
        const pre = new Image();
        pre.src = src;
      }
    });
  }

  // Build Chapter Quick-Jump Bar if container exists
  function buildChapters() {
    chapters = [];
    const seen = new Map();
    slides.forEach((sl, idx) => {
      const meta = deckMeta[idx] || {};
      const sec = meta.section || sl.dataset.section || '教學成果簡報';
      if (!seen.has(sec)) {
        seen.set(sec, chapters.length);
        chapters.push({ section: sec, startIdx: idx });
      }
    });
    if (!chapterBar || chapters.length <= 1) return;
    const shortChapterLabel = (sec) => sec
      .replace(/^2026 台灣傑出永續教育人物獎$/, '永續人物獎')
      .replace(/^開場與核心信念$/, '開場信念')
      .replace(/^四大核心教學專區$/, '四大專區')
      .replace(/^現場課程與跨域實踐$/, '跨域實踐')
      .replace(/^閱讀推動與教育平權$/, '閱讀平權')
      .replace(/^全國競賽與教案殊榮$/, '競賽教案')
      .replace(/^TSSCI 期刊與學術發表$/, 'TSSCI 發表')
      .replace(/^研究計畫與制度推手$/, '研究計畫')
      .replace(/^社會影響力與跨域擴散$/, '社會影響')
      .replace(/^典藏入口與結語$/, '典藏入口');
    chapterBar.innerHTML = chapters.map((ch, cIdx) => {
      const num = String(ch.startIdx + 1).padStart(2, '0');
      const label = shortChapterLabel(ch.section);
      return `<button type="button" class="chapter-pill" data-ch-idx="${ch.startIdx}" data-ch-pos="${cIdx}" data-ch-sec="${escapeHtml(ch.section)}" title="跳至第 ${num} 頁：${escapeHtml(ch.section)}">${num} ${escapeHtml(label)}</button>`;
    }).join('');
    chapterBar.querySelectorAll('.chapter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        goTo(parseInt(btn.dataset.chIdx, 10));
      });
    });
  }

  // 1. Precision 16:9 Vector Scaling
  function updateScale() {
    const w = Math.floor(stageWrap.clientWidth || stageWrap.getBoundingClientRect().width);
    if (w > 0) {
      const scale = w / 1280;
      document.documentElement.style.setProperty('--stage-scale', String(scale));
    }
  }

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(updateScale);
    ro.observe(stageWrap);
  }
  window.addEventListener('resize', updateScale, { passive: true });
  updateScale();

  // 2. Theme Toggle (Warm Editorial Light vs Dark Theater)
  function applyDeckTheme(theme) {
    document.documentElement.setAttribute('data-deck-theme', theme);
    try {
      window.localStorage.setItem('deck-theme', theme);
    } catch (_) {}
    if (btnTheme) {
      btnTheme.innerHTML = theme === 'dark' ? '☀️ 暖白' : '🌙 深色';
      btnTheme.title = theme === 'dark' ? '切換暖白編輯風格 (D)' : '切換深色劇院風格 (D)';
    }
  }

  const savedTheme = (function () {
    try {
      return window.localStorage.getItem('deck-theme') || 'light';
    } catch (_) {
      return 'light';
    }
  })();
  applyDeckTheme(savedTheme);

  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-deck-theme') || 'light';
    applyDeckTheme(cur === 'dark' ? 'light' : 'dark');
  }

  // 3. Render Overview Grid & Reading Mode Once
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyOverviewFilter() {
    if (!overviewGrid) return;
    const q = overviewSearchQuery.trim().toLowerCase();
    let visibleCount = 0;
    overviewGrid.querySelectorAll('.overview-card').forEach((card) => {
      const sec = card.dataset.sec || '';
      const haystack = (card.dataset.haystack || '').toLowerCase();
      const matchSec = overviewSectionFilter === 'ALL' || sec === overviewSectionFilter;
      const matchQ = !q || haystack.includes(q);
      const show = matchSec && matchQ;
      card.style.display = show ? 'flex' : 'none';
      if (show) visibleCount += 1;
    });
    let emptyEl = overviewGrid.querySelector('.overview-empty');
    if (visibleCount === 0) {
      if (!emptyEl) {
        emptyEl = document.createElement('div');
        emptyEl.className = 'overview-empty';
        emptyEl.textContent = '找不到符合篩選條件的投影片，請試試其他關鍵字。';
        overviewGrid.appendChild(emptyEl);
      }
    } else if (emptyEl) {
      emptyEl.remove();
    }
  }

  function buildOverview() {
    if (!overviewGrid) return;
    if (total >= 10 && overviewOverlay && !overviewOverlay.querySelector('.overview-controls')) {
      const controls = document.createElement('div');
      controls.className = 'overview-controls';
      const search = document.createElement('input');
      search.type = 'search';
      search.className = 'overview-search';
      search.placeholder = '搜尋頁碼、關鍵字、獎項或計畫…';
      search.setAttribute('aria-label', '搜尋投影片總覽');
      search.addEventListener('input', () => {
        overviewSearchQuery = search.value || '';
        applyOverviewFilter();
      });
      const filterRow = document.createElement('div');
      filterRow.className = 'overview-filter-row';
      const allBtn = document.createElement('button');
      allBtn.type = 'button';
      allBtn.className = 'overview-filter-pill is-active';
      allBtn.textContent = `全部 (${total})`;
      allBtn.dataset.filterSec = 'ALL';
      filterRow.appendChild(allBtn);
      chapters.forEach((ch) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'overview-filter-pill';
        pill.textContent = ch.section;
        pill.dataset.filterSec = ch.section;
        filterRow.appendChild(pill);
      });
      filterRow.querySelectorAll('.overview-filter-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          overviewSectionFilter = btn.dataset.filterSec || 'ALL';
          filterRow.querySelectorAll('.overview-filter-pill').forEach((b) => {
            b.classList.toggle('is-active', b === btn);
          });
          applyOverviewFilter();
        });
      });
      controls.appendChild(search);
      controls.appendChild(filterRow);
      overviewOverlay.insertBefore(controls, overviewGrid);
    }

    overviewGrid.innerHTML = slides.map((el, idx) => {
      const meta = deckMeta[idx] || {};
      const num = String(idx + 1).padStart(2, '0');
      const sec = meta.section || el.dataset.section || '教學成果簡報';
      const title = meta.title || el.dataset.title || `第 ${idx + 1} 頁`;
      const excerpt = meta.summary || meta.notes || '';
      const haystack = `${num} ${sec} ${title} ${excerpt} ${meta.readingText || ''}`;
      return `
        <button type="button" class="overview-card" data-jump="${idx}" data-sec="${escapeHtml(sec)}" data-haystack="${escapeHtml(haystack)}">
          <div class="ov-top">
            <span class="ov-num">${num}</span>
            <span class="ov-sec">${escapeHtml(sec)}</span>
          </div>
          <div class="ov-title">${escapeHtml(title)}</div>
          ${excerpt ? `<div class="ov-excerpt">${escapeHtml(excerpt)}</div>` : ''}
        </button>
      `;
    }).join('');

    overviewGrid.querySelectorAll('.overview-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = parseInt(btn.dataset.jump, 10);
        setOverview(false);
        goTo(target);
      });
    });
  }

  function buildReadingMode() {
    if (!readingContainer) return;
    readingContainer.innerHTML = slides.map((el, idx) => {
      const meta = deckMeta[idx] || {};
      const num = String(idx + 1).padStart(2, '0');
      const sec = meta.section || el.dataset.section || '';
      const title = meta.title || el.dataset.title || `第 ${idx + 1} 頁`;
      const text = meta.readingText || meta.summary || '';
      const notes = meta.notes || '';
      const links = Array.isArray(meta.links) ? meta.links : [];
      const gallery = getSlideGallery(el);
      return `
        <article class="reading-slide-card" data-reading-idx="${idx}">
          <div class="reading-meta">
            <span>SLIDE ${num} / ${String(total).padStart(2, '0')} · ${escapeHtml(sec)}</span>
            <button type="button" class="tool-btn" style="min-height: 38px; padding: 0.32rem 0.78rem; font-size: 0.78rem;" data-reading-jump="${idx}">切至此頁投影片 ↗</button>
          </div>
          <h2 class="reading-h2">${escapeHtml(title)}</h2>
          <div class="reading-text">${escapeHtml(text)}</div>
          ${gallery.length ? `
            <div class="reading-thumbs">
              ${gallery.map((g, gIdx) => `
                <button type="button" class="reading-thumb-btn" data-reading-slide="${idx}" data-reading-img="${gIdx}">
                  <img src="${g.src}" alt="${escapeHtml(g.alt)}" loading="lazy" class="${g.contain ? 'contain-thumb' : ''}">
                  <span>${escapeHtml(g.caption || g.alt)}</span>
                </button>
              `).join('')}
            </div>
          ` : ''}
          ${notes ? `<div class="reading-note-box"><strong>🎤 講者備註：</strong>${escapeHtml(notes)}</div>` : ''}
          ${links.length ? `
            <div style="display: flex; flex-wrap: wrap; gap: 0.45rem; padding-top: 0.25rem;">
              ${links.map(l => `<a href="${l.url}" ${/^https?:/i.test(l.url) || l.url.endsWith('.pdf') ? 'target="_blank" rel="noopener noreferrer"' : ''} class="link-pill">${escapeHtml(l.label)}</a>`).join('')}
            </div>
          ` : ''}
        </article>
      `;
    }).join('');

    readingContainer.querySelectorAll('[data-reading-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = parseInt(btn.dataset.readingJump, 10);
        setReading(false);
        goTo(target);
      });
    });

    readingContainer.querySelectorAll('[data-reading-img]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sIdx = parseInt(btn.dataset.readingSlide, 10);
        const iIdx = parseInt(btn.dataset.readingImg, 10);
        openLightbox(getSlideGallery(slides[sIdx]), iIdx);
      });
    });
  }

  // 4. Slide Navigation Engine
  function goTo(newIndex, options = {}) {
    const clamped = Math.max(0, Math.min(total - 1, newIndex));
    const prevIndex = currentIndex;
    const direction = clamped >= prevIndex ? 1 : -1;
    currentIndex = clamped;

    slides.forEach((sl, idx) => {
      sl.classList.remove('is-active', 'is-previous', 'enter-from-right', 'enter-from-left');
      if (idx === prevIndex && prevIndex !== clamped) {
        sl.classList.add('is-previous');
      }
      if (idx === clamped) {
        if (!options.instant && prevIndex !== clamped) {
          sl.classList.add(direction > 0 ? 'enter-from-right' : 'enter-from-left');
          void sl.offsetWidth; // trigger reflow for crisp slide-in
          sl.classList.remove('enter-from-right', 'enter-from-left');
        }
        sl.classList.add('is-active');
      }
    });

    const meta = deckMeta[clamped] || {};
    const numStr = String(clamped + 1).padStart(2, '0');
    const secName = meta.section || slides[clamped].dataset.section || '教學成果簡報';
    const slideTitle = meta.title || slides[clamped].dataset.title || `第 ${clamped + 1} 頁`;

    if (progressSection) progressSection.textContent = secName;
    if (progressCount) progressCount.textContent = `${clamped + 1} / ${total}`;
    if (progressFill) progressFill.style.width = `${((clamped + 1) / total) * 100}%`;
    if (progressTrack) {
      progressTrack.setAttribute('aria-valuemax', String(total));
      progressTrack.setAttribute('aria-valuenow', String(clamped + 1));
    }
    if (slideBadge) slideBadge.textContent = numStr;
    if (prevBtn) prevBtn.disabled = clamped === 0;
    if (nextBtn) nextBtn.disabled = clamped === total - 1;

    // Highlight active chapter pill by exact section match (handles non-contiguous sections like Slide 13!)
    if (chapterBar) {
      chapterBar.querySelectorAll('.chapter-pill').forEach((pill) => {
        const active = pill.dataset.chSec === secName;
        pill.classList.toggle('is-active', active);
        if (active) {
          pill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
      });
    }

    // Preload neighbors for instant switching
    preloadSlide(clamped + 1);
    preloadSlide(clamped - 1);

    // Contextual Resource Link Strip
    if (linkStrip) {
      const links = Array.isArray(meta.links) ? meta.links : [];
      if (links.length > 0) {
        linkStrip.innerHTML = links.map(l => `
          <a href="${l.url}" ${/^https?:/i.test(l.url) || l.url.endsWith('.pdf') ? 'target="_blank" rel="noopener noreferrer"' : ''} class="link-pill">
            ${escapeHtml(l.label)}
          </a>
        `).join('');
        linkStrip.style.display = 'flex';
      } else {
        linkStrip.innerHTML = '';
        linkStrip.style.display = 'none';
      }
    }

    // Speaker Notes sync
    if (notesSlideNum) notesSlideNum.textContent = `SLIDE ${numStr} / ${String(total).padStart(2, '0')} · ${secName}`;
    if (notesTitle) notesTitle.textContent = slideTitle;
    if (notesBody) notesBody.textContent = meta.notes || meta.summary || '此頁為重點視覺呈現，可搭配上方連結開啟完整典藏原件。';

    // Overview & Reading active state
    if (overviewGrid) {
      overviewGrid.querySelectorAll('.overview-card').forEach((card, i) => {
        card.classList.toggle('is-current', i === clamped);
      });
    }
    if (readingContainer) {
      readingContainer.querySelectorAll('.reading-slide-card').forEach((card, i) => {
        card.classList.toggle('is-current', i === clamped);
      });
    }

    // URL hash update
    if (!options.skipHash) {
      const nextHash = `#slide-${clamped + 1}`;
      if (window.location.hash !== nextHash) {
        try {
          window.history.replaceState(null, '', nextHash);
        } catch (_) {
          window.location.hash = nextHash;
        }
      }
    }
  }

  function next() { if (currentIndex < total - 1) goTo(currentIndex + 1); }
  function prev() { if (currentIndex > 0) goTo(currentIndex - 1); }

  // 5. Overlays & Immersive / Fullscreen
  function setOverview(open) {
    overviewOpen = open;
    if (open) setReading(false);
    overviewOverlay?.classList.toggle('is-open', open);
    btnOverview?.classList.toggle('is-active', open);
    if (open && overviewOverlay) {
      if (currentIndex === 0) {
        overviewOverlay.scrollTop = 0;
      } else {
        const activeCard = overviewGrid?.querySelector('.overview-card.is-current');
        activeCard?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }
  }

  function setNotes(open) {
    notesOpen = open;
    notesPanel?.classList.toggle('is-open', open);
    btnNotes?.classList.toggle('is-active', open);
  }

  function setReading(open) {
    readingOpen = open;
    if (open) setOverview(false);
    readingOverlay?.classList.toggle('is-open', open);
    btnReading?.classList.toggle('is-active', open);
    if (open && readingOverlay) {
      if (currentIndex === 0) {
        readingOverlay.scrollTop = 0;
      } else {
        const curCard = readingContainer?.querySelector('.reading-slide-card.is-current');
        curCard?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    }
  }

  function toggleFullscreen() {
    const isFs = !!document.fullscreenElement || document.body.classList.contains('is-immersive');
    if (isFs) {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      document.body.classList.remove('is-immersive');
      btnFullscreen?.classList.remove('is-active');
      setTimeout(updateScale, 60);
      return;
    }
    document.body.classList.add('is-immersive');
    btnFullscreen?.classList.add('is-active');
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {
        // CSS immersive fallback already active
      });
    }
    setTimeout(updateScale, 60);
  }

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('is-immersive')) {
      document.body.classList.remove('is-immersive');
      btnFullscreen?.classList.remove('is-active');
    }
    setTimeout(updateScale, 60);
  });

  // 6. Wire Events (Buttons, Progress Scrub, Keyboard, Touch Swipe)
  prevBtn?.addEventListener('click', prev);
  nextBtn?.addEventListener('click', next);
  tapPrev?.addEventListener('click', prev);
  tapNext?.addEventListener('click', next);

  progressTrack?.addEventListener('click', (e) => {
    const rect = progressTrack.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.min(total - 1, Math.floor(ratio * total));
    goTo(idx);
  });

  if (progressTrack && progressTooltip) {
    progressTrack.addEventListener('mousemove', (e) => {
      const rect = progressTrack.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const idx = Math.min(total - 1, Math.floor(ratio * total));
      const meta = deckMeta[idx] || {};
      const t = meta.title || slides[idx]?.dataset.title || `第 ${idx + 1} 頁`;
      const shortT = t.length > 20 ? `${t.slice(0, 20)}…` : t;
      progressTooltip.textContent = `${String(idx + 1).padStart(2, '0')} / ${total} · ${shortT}`;
      const clampedPx = Math.max(92, Math.min(rect.width - 92, e.clientX - rect.left));
      progressTooltip.style.left = `${clampedPx}px`;
      progressTooltip.classList.add('is-visible');
    });
    progressTrack.addEventListener('mouseleave', () => {
      progressTooltip.classList.remove('is-visible');
    });
  }

  btnOverview?.addEventListener('click', () => setOverview(!overviewOpen));
  overviewClose?.addEventListener('click', () => setOverview(false));

  btnNotes?.addEventListener('click', () => setNotes(!notesOpen));
  notesClose?.addEventListener('click', () => setNotes(false));

  btnReading?.addEventListener('click', () => setReading(!readingOpen));
  document.getElementById('btnMobileReadingTip')?.addEventListener('click', () => setReading(true));
  readingClose?.addEventListener('click', () => setReading(false));

  btnTheme?.addEventListener('click', toggleTheme);
  btnFullscreen?.addEventListener('click', toggleFullscreen);
  btnExitImmersive?.addEventListener('click', toggleFullscreen);

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/i.test(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const key = e.key;
    if (lightboxOpen) {
      if (key === 'Escape') { e.preventDefault(); closeLightbox(); return; }
      if (key === 'ArrowLeft') { e.preventDefault(); if (lightboxIndex > 0) { lightboxIndex -= 1; renderLightboxItem(); } return; }
      if (key === 'ArrowRight') { e.preventDefault(); if (lightboxIndex < lightboxItems.length - 1) { lightboxIndex += 1; renderLightboxItem(); } return; }
      if (key.toLowerCase() === 'z') { e.preventDefault(); toggleLightboxZoom(); return; }
      return;
    }
    if (key === 'Escape') {
      if (overviewOpen) { setOverview(false); return; }
      if (readingOpen) { setReading(false); return; }
      if (notesOpen) { setNotes(false); return; }
      if (document.body.classList.contains('is-immersive') || document.fullscreenElement) {
        toggleFullscreen();
      }
      return;
    }

    if (overviewOpen || readingOpen) {
      if (key.toLowerCase() === 'o') { e.preventDefault(); setOverview(!overviewOpen); }
      if (key.toLowerCase() === 't') { e.preventDefault(); setReading(!readingOpen); }
      return;
    }

    if (key === 'ArrowRight' || key === 'PageDown' || key === ' ') {
      e.preventDefault();
      next();
    } else if (key === 'ArrowLeft' || key === 'PageUp') {
      e.preventDefault();
      prev();
    } else if (key === 'Home') {
      e.preventDefault();
      goTo(0);
    } else if (key === 'End') {
      e.preventDefault();
      goTo(total - 1);
    } else if (key.toLowerCase() === 'o') {
      e.preventDefault();
      setOverview(!overviewOpen);
    } else if (key.toLowerCase() === 'n') {
      e.preventDefault();
      setNotes(!notesOpen);
    } else if (key.toLowerCase() === 't') {
      e.preventDefault();
      setReading(!readingOpen);
    } else if (key.toLowerCase() === 'd') {
      e.preventDefault();
      toggleTheme();
    } else if (key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFullscreen();
    }
  });

  // Touch horizontal swipe on stage
  let touchStartX = 0;
  let touchStartY = 0;
  stageWrap.addEventListener('touchstart', (e) => {
    if (!e.touches || !e.touches[0]) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  stageWrap.addEventListener('touchend', (e) => {
    if (!e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next();
      else prev();
    }
  }, { passive: true });

  // Hash deep-link listener
  function parseHashIndex() {
    const m = (window.location.hash || '').match(/slide-(\d+)/i);
    if (m) {
      const n = parseInt(m[1], 10) - 1;
      if (!isNaN(n) && n >= 0 && n < total) return n;
    }
    return 0;
  }

  window.addEventListener('hashchange', () => {
    goTo(parseHashIndex(), { skipHash: true });
  });

  // Initialize
  buildChapters();
  buildOverview();
  buildReadingMode();
  goTo(parseHashIndex(), { instant: true });
  requestAnimationFrame(updateScale);
})();
