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

  function buildOverview() {
    if (!overviewGrid) return;
    overviewGrid.innerHTML = slides.map((el, idx) => {
      const meta = deckMeta[idx] || {};
      const num = String(idx + 1).padStart(2, '0');
      const sec = meta.section || el.dataset.section || '教學成果簡報';
      const title = meta.title || el.dataset.title || `第 ${idx + 1} 頁`;
      const excerpt = meta.summary || meta.notes || '';
      return `
        <button type="button" class="overview-card" data-jump="${idx}">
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
      return `
        <article class="reading-slide-card" data-reading-idx="${idx}">
          <div class="reading-meta">
            <span>SLIDE ${num} / ${String(total).padStart(2, '0')} · ${escapeHtml(sec)}</span>
            <button type="button" class="tool-btn" style="min-height: 38px; padding: 0.32rem 0.78rem; font-size: 0.78rem;" data-reading-jump="${idx}">切至此頁投影片 ↗</button>
          </div>
          <h2 class="reading-h2">${escapeHtml(title)}</h2>
          <div class="reading-text">${escapeHtml(text)}</div>
          ${notes ? `<div class="reading-note-box"><strong>🎤 講者備註：</strong>${escapeHtml(notes)}</div>` : ''}
          ${links.length ? `
            <div style="display: flex; flex-wrap: wrap; gap: 0.45rem; padding-top: 0.25rem;">
              ${links.map(l => `<a href="${l.url}" ${/^https?:/i.test(l.url) ? 'target="_blank" rel="noopener noreferrer"' : ''} class="link-pill">${escapeHtml(l.label)}</a>`).join('')}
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
    if (slideBadge) slideBadge.textContent = numStr;
    if (prevBtn) prevBtn.disabled = clamped === 0;
    if (nextBtn) nextBtn.disabled = clamped === total - 1;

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
  buildOverview();
  buildReadingMode();
  goTo(parseHashIndex(), { instant: true });
  requestAnimationFrame(updateScale);
})();
