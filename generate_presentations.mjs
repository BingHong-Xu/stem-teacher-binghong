import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const pillars = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/three_teaching_pillars.json'), 'utf8'));
const features = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/special_features.json'), 'utf8'));
const sustainability = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sustainability_award.json'), 'utf8'));

const DECK_VERSION = '20261219';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanLabel(str) {
  return String(str || '')
    .replace(/【NoBGM成果】\s*/g, '')
    .replace(/（從讀到寫完整簡報）/g, '')
    .trim();
}

function truncateText(str, maxLen = 88) {
  const s = cleanLabel(str).replace(/\s+/g, ' ');
  return s.length > maxLen ? s.slice(0, maxLen - 1) + '…' : s;
}

function fileExists(relPath) {
  if (!relPath || /^(https?:|#|mailto:)/.test(relPath)) return true;
  const clean = relPath.split('#')[0].split('?')[0];
  return fs.existsSync(path.join(ROOT, clean));
}

// Pure Node.js JPEG / PNG image dimension reader (zero dependencies)
function getImageDimensions(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return { width: 1200, height: 800, ratio: 1.5 };
  const buf = fs.readFileSync(full);
  // PNG signature
  if (buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { width, height, ratio: width / Math.max(1, height) };
  }
  // JPEG markers
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const len = buf.readUInt16BE(i + 2);
      if (
        marker === 0xc0 || marker === 0xc1 || marker === 0xc2 ||
        marker === 0xc3 || marker === 0xc5 || marker === 0xc6 || marker === 0xc7 ||
        marker === 0xc9 || marker === 0xca || marker === 0xcb || marker === 0xcd || marker === 0xce || marker === 0xcf
      ) {
        const height = buf.readUInt16BE(i + 5);
        const width = buf.readUInt16BE(i + 7);
        return { width, height, ratio: width / Math.max(1, height) };
      }
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return { width: 1200, height: 800, ratio: 1.5 };
}

function shouldContainImage(relPath, dims) {
  if (!relPath) return false;
  if (dims.ratio < 0.96) return true;
  return /獎狀|海報|證明|學習單|_cover|Brief|sdgs_learning_map|image65|證書|英雄榜|聘任|公函|方案/i.test(relPath);
}

function renderPhotoCard(photo, opts = {}) {
  const url = photo.url;
  const dims = getImageDimensions(url);
  const useContain = opts.forceContain || shouldContainImage(url, dims);
  const cap = truncateText(photo.caption || '教學成果現場紀實', opts.capLen || 42);
  const objPos = !useContain && opts.objectPosition ? ` style="object-position: ${opts.objectPosition};"` : (!useContain ? ' style="object-position: center 35%;"' : '');
  return `
    <figure class="sl-photo-frame">
      <img${useContain ? ' class="contain"' : ''} src="${url}" alt="${escapeHtml(cap)}"${objPos}>
      <figcaption class="sl-photo-cap">${escapeHtml(cap)}</figcaption>
    </figure>
  `;
}

function normalizeDoc(d) {
  const url = d.path || d.localFile || d.url || '';
  const title = cleanLabel(d.shortLabel || d.title || '相關原件文件');
  const fullTitle = cleanLabel(d.title || title);
  return { title, fullTitle, url, badge: d.badge || (url.toLowerCase().endsWith('.pdf') ? 'PDF 原件' : '典藏檔案') };
}

function renderDeckShell({
  filename,
  pageTitle,
  description,
  backHref,
  backLabel,
  toolbarKicker,
  toolbarTitle,
  slidesHtml,
  deckMeta
}) {
  const total = deckMeta.length;
  const safeJson = JSON.stringify(deckMeta, null, 2).replace(/<\//g, '<\\/');
  return `<!DOCTYPE html>
<html lang="zh-TW" data-deck-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="referrer" content="no-referrer">
  <link rel="icon" href="downloads/site_assets/avatar.jpg" type="image/jpeg">
  <script>
    (function () {
      try {
        var saved = window.localStorage ? window.localStorage.getItem('deck-theme') : null;
        if (saved === 'dark' || saved === 'light') {
          document.documentElement.setAttribute('data-deck-theme', saved);
        }
      } catch (_) {}
    })();
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&family=Noto+Sans+TC:wght@400;500;700;900&family=Noto+Serif+TC:wght@700;900&family=JetBrains+Mono:wght@600;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/deck.css?v=${DECK_VERSION}">
</head>
<body>
  <header class="deck-toolbar">
    <div class="toolbar-left">
      <a href="${backHref}" class="toolbar-back" title="${escapeHtml(backLabel)}">
        <span>←</span>
        <span class="back-label">${escapeHtml(backLabel)}</span>
      </a>
      <span class="toolbar-divider" aria-hidden="true"></span>
      <span class="toolbar-kicker">${escapeHtml(toolbarKicker)}</span>
      <span class="toolbar-title">${escapeHtml(toolbarTitle)}</span>
    </div>

    <div class="toolbar-actions" role="toolbar" aria-label="簡報控制列">
      <button type="button" id="btnOverview" class="tool-btn" title="投影片總覽網格 (O)">🗂️ 總覽</button>
      <button type="button" id="btnNotes" class="tool-btn" title="展開講者備註 (N)">🎤 備註</button>
      <button type="button" id="btnReading" class="tool-btn" title="流式閱讀模式，適合手機長文細讀 (T)">📖 閱讀</button>
      <button type="button" id="btnDeckTheme" class="tool-btn" title="切換暖白／深色劇院主題 (D)">🌙 深色</button>
      <button type="button" id="btnFullscreen" class="tool-btn" title="全螢幕簡報模式 (F)">⛶ 全螢幕</button>
    </div>
  </header>

  <button type="button" id="btnExitImmersive" class="exit-immersive-btn" title="離開全螢幕 (Esc)">✕ 離開全螢幕</button>

  <main class="deck-main">
    <div class="deck-stage-shell">
      <div id="deckStageWrap" class="deck-stage-wrap" tabindex="0" aria-label="16:9 互動投影片舞台">
        <button type="button" id="stageTapPrev" class="stage-tap-zone stage-tap-prev" aria-label="上一頁投影片"></button>
        <button type="button" id="stageTapNext" class="stage-tap-zone stage-tap-next" aria-label="下一頁投影片"></button>
        <div id="slideIndexBadge" class="slide-index-badge" aria-hidden="true">01</div>

        <div id="deckStageScaler" class="deck-stage-scaler">
${slidesHtml}
        </div>
      </div>
    </div>

    <div class="deck-controls" aria-label="頁碼與進度導覽">
      <button type="button" id="deckPrevBtn" class="nav-circle-btn" title="上一頁 (← / PageUp)" aria-label="上一頁">←</button>
      <div class="progress-wrap">
        <div class="progress-label">
          <span id="progressSection" class="progress-section">${escapeHtml(deckMeta[0]?.section || '專題簡報')}</span>
          <span id="progressCount" class="progress-count">1 / ${total}</span>
        </div>
        <div id="progressTrack" class="progress-track" title="點擊進度條快速跳頁" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="1">
          <div id="progressFill" class="progress-fill"></div>
        </div>
      </div>
      <button type="button" id="deckNextBtn" class="nav-circle-btn" title="下一頁 (→ / Space)" aria-label="下一頁">→</button>
    </div>

    <div id="deckLinkStrip" class="link-strip" aria-label="本頁相關典藏原件連結"></div>

    <div class="deck-hint">
      <span><kbd>←</kbd><kbd>→</kbd> 換頁</span>
      <span><kbd>O</kbd> 總覽</span>
      <span><kbd>N</kbd> 講者備註</span>
      <span><kbd>T</kbd> 閱讀模式</span>
      <span><kbd>D</kbd> 深／淺主題</span>
      <span><kbd>F</kbd> 全螢幕</span>
      <span><kbd>Ctrl+P</kbd> 匯出 PDF</span>
    </div>
    <button type="button" id="btnMobileReadingTip" class="mobile-deck-tip-btn">📖 開啟大字閱讀模式（推薦手機・全 ${total} 頁）</button>
    <p class="mobile-deck-tip">👆 亦可於上方舞台左右滑動換頁</p>
  </main>

  <div class="site-credit">
    <a href="slides.html">🎬 21 頁全站總簡報</a> · <a href="index.html">徐秉鴻老師 數位典藏網</a>
  </div>

  <div id="overviewOverlay" class="deck-overlay" role="dialog" aria-modal="true" aria-label="全部 ${total} 頁投影片總覽">
    <div class="overlay-head">
      <div>
        <div style="font-size: 0.78rem; font-weight: 800; color: var(--emerald); letter-spacing: 0.08em;">SLIDE OVERVIEW · ${total} SLIDES</div>
        <h2 style="font-size: 1.3rem; font-weight: 900; color: var(--ink); margin-top: 0.15rem;">🗂️ 投影片總覽（點擊任一頁快速跳轉）</h2>
      </div>
      <button type="button" id="overviewCloseBtn" class="overlay-close-btn" aria-label="關閉總覽">&times;</button>
    </div>
    <div id="overviewGrid" class="overview-grid"></div>
  </div>

  <aside id="notesPanel" class="notes-panel" aria-label="講者備註">
    <div class="notes-head">
      <span id="notesSlideNum" class="notes-badge">SLIDE 01 / ${String(total).padStart(2, '0')}</span>
      <button type="button" id="notesCloseBtn" class="overlay-close-btn notes-close-btn" aria-label="關閉備註">&times;</button>
    </div>
    <div id="notesTitle" class="notes-title">${escapeHtml(deckMeta[0]?.title || pageTitle)}</div>
    <div id="notesBody" class="notes-body"></div>
  </aside>

  <div id="readingOverlay" class="deck-overlay" role="dialog" aria-modal="true" aria-label="流式閱讀模式">
    <div class="overlay-head">
      <div>
        <div style="font-size: 0.78rem; font-weight: 800; color: var(--accent); letter-spacing: 0.08em;">REFLOWED READING MODE · 手機與長文細讀模式</div>
        <h2 style="font-size: 1.3rem; font-weight: 900; color: var(--ink); margin-top: 0.15rem;">📖 ${escapeHtml(toolbarTitle)}｜全 ${total} 頁逐頁導讀</h2>
      </div>
      <button type="button" id="readingCloseBtn" class="overlay-close-btn" aria-label="關閉閱讀模式">&times;</button>
    </div>
    <div id="readingContainer" class="reading-container"></div>
  </div>

  <script id="deck-data" type="application/json">
${safeJson}
  </script>

  <script src="js/deck.js?v=${DECK_VERSION}"></script>
</body>
</html>
`;
}

// ============================================================================
// PART A: 4 CORE TEACHING PILLARS PRESENTATIONS (slides-pillar-*.html)
// ============================================================================
function buildPillarDeck(p) {
  const filename = `slides-pillar-${p.id}.html`;
  const icons = { sustainability: '🌍', practicum: '🎓', aesthetic: '🎨', reading: '📖' };
  const icon = icons[p.id] || '🏆';
  const slides = [];
  const meta = [];

  const validDocs = [...(p.officialDocs || []), ...(p.documents || [])]
    .map(normalizeDoc)
    .filter(d => d.url && fileExists(d.url));

  const addSlide = (html, m) => {
    slides.push(html);
    meta.push(m);
  };

  // --- SLIDE 1: Landscape-Safe Cover ---
  const heroDims = getImageDimensions(p.heroImage);
  const heroContain = shouldContainImage(p.heroImage, heroDims);
  const stats4 = (p.stats || []).slice(0, 4);
  addSlide(`
          <section class="deck-slide is-active" data-section="核心專區總覽" data-title="${escapeHtml(p.fullTitle)}">
            <div class="sl-cover-wide">
              <div class="sl-cover-wide-left">
                <div>
                  <div class="sl-cover-kicker">${icon} 四大核心成果專區 · ${escapeHtml(p.title)}</div>
                  <div class="sl-cover-meta-badge">${escapeHtml(truncateText(p.badge, 36))}</div>
                  <h1 class="sl-cover-h1">${escapeHtml(p.fullTitle)}</h1>
                  <div class="sl-cover-bar"></div>
                  <p class="sl-cover-sub">${escapeHtml(p.subtitle)}</p>
                </div>
                <div class="sl-cover-author">
                  <strong>${escapeHtml(p.school)}</strong><br>
                  ${escapeHtml(p.period)} ｜ ${escapeHtml(truncateText(p.role, 54))}
                </div>
              </div>
              <div class="sl-cover-wide-right">
                <div class="sl-cover-wide-photo">
                  <img${heroContain ? ' class="contain"' : ''} src="${p.heroImage}" alt="${escapeHtml(p.fullTitle)}">
                </div>
                <div class="sl-cover-stats-strip">
                  ${stats4.map(s => `
                    <div class="sl-cover-stat-box">
                      <strong>${escapeHtml(s.value)}</strong>
                      <span>${escapeHtml(s.label)}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </section>`, {
    section: '核心專區總覽',
    title: p.fullTitle,
    summary: `${p.title}核心專區總覽：${p.subtitle}`,
    readingText: `${p.fullTitle}\n\n服務與實施單位：${p.school}\n實施期程：${p.period}\n角色職責：${p.role}\n指導與合作陣容：${p.mentors}\n\n核心指標：${stats4.map(s => `${s.label} ${s.value}`).join('｜')}`,
    notes: `本份簡報聚焦徐秉鴻老師「四大核心專區」中的【${p.title}】完整實踐脈絡，從核心定位、六大亮點、現場實景影像到原件檔案一次呈現。`,
    links: [
      { label: '🏠 返回四大核心專區', url: 'index.html#teaching-three-pillars' },
      { label: '🎬 21 頁全站總簡報 ↗', url: 'slides.html' },
      ...(validDocs[0] ? [{ label: `📄 ${truncateText(validDocs[0].title, 26)}`, url: validDocs[0].url }] : [])
    ]
  });

  // --- SLIDE 2: Highlights 1–3 ---
  const hlTop = (p.highlights || []).slice(0, 3);
  addSlide(`
          <section class="deck-slide" data-section="核心實踐亮點（上）" data-title="${escapeHtml(p.title)}｜三大核心實踐亮點（一）">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">CORE HIGHLIGHTS · PART 1</div>
                  <h2 class="sl-title">${icon} ${escapeHtml(p.title)}：三大核心實踐亮點（上）</h2>
                  <p class="sl-sub">${escapeHtml(truncateText(p.mentors, 68))}</p>
                </div>
                <span class="sl-tag-pill">${escapeHtml(p.period)}</span>
              </div>
              <div class="sl-grid-3">
                ${hlTop.map((h, i) => `
                  <div class="sl-num-card">
                    <span class="sl-num-badge c${i + 1}">0${i + 1}</span>
                    <h3>${h.icon} ${escapeHtml(h.title)}</h3>
                    <p>${escapeHtml(truncateText(h.desc, 130))}</p>
                  </div>
                `).join('')}
              </div>
              <div class="sl-footer">
                <span>徐秉鴻老師｜四大核心專區專屬簡報 · ${escapeHtml(p.title)}</span>
                <span>${escapeHtml(p.school)}</span>
              </div>
            </div>
          </section>`, {
    section: '核心實踐亮點（上）',
    title: `${p.title}：三大核心實踐亮點（上）`,
    summary: hlTop.map(h => h.title).join('、'),
    readingText: hlTop.map((h, i) => `0${i + 1} ${h.title}\n${h.desc}`).join('\n\n'),
    notes: `此頁整理【${p.title}】專區前三項最關鍵的現場實踐亮點，清楚對應徐老師在班級經營、課程教學與專業推動上的核心角色。`,
    links: [
      { label: '🏠 返回四大核心專區', url: 'index.html#teaching-three-pillars' }
    ]
  });

  // --- SLIDE 3: Highlights 4–6 ---
  const hlBot = (p.highlights || []).slice(3, 6);
  addSlide(`
          <section class="deck-slide" data-section="核心實踐亮點（下）" data-title="${escapeHtml(p.title)}｜三大核心實踐亮點（二）">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow purple">CORE HIGHLIGHTS · PART 2</div>
                  <h2 class="sl-title">${icon} ${escapeHtml(p.title)}：深化創新與擴散影響（下）</h2>
                  <p class="sl-sub">從課堂扎根邁向校本共創、學術研究發表與跨縣市社群影響力</p>
                </div>
                <span class="sl-tag-pill">知行合一 · 系統化典藏</span>
              </div>
              <div class="sl-grid-3">
                ${hlBot.map((h, i) => `
                  <div class="sl-num-card">
                    <span class="sl-num-badge c${((i + 3) % 5) + 1}">0${i + 4}</span>
                    <h3>${h.icon} ${escapeHtml(h.title)}</h3>
                    <p>${escapeHtml(truncateText(h.desc, 130))}</p>
                  </div>
                `).join('')}
              </div>
              <div class="sl-footer">
                <span>徐秉鴻老師｜四大核心專區專屬簡報 · ${escapeHtml(p.title)}</span>
                <span>完整佐證與教案皆收錄於數位典藏庫</span>
              </div>
            </div>
          </section>`, {
    section: '核心實踐亮點（下）',
    title: `${p.title}：深化創新與擴散影響（下）`,
    summary: hlBot.map(h => h.title).join('、'),
    readingText: hlBot.map((h, i) => `0${i + 4} ${h.title}\n${h.desc}`).join('\n\n'),
    notes: `此頁接續展現【${p.title}】專區在跨界整合、公眾倡議、獲獎肯定與學術研究層面的延伸影響力。`,
    links: [
      { label: '🗂️ 檢索 1,249 筆成果典藏庫', url: 'index.html#portfolio-catalog' }
    ]
  });

  // --- SLIDE 4: Pillar-Specific Structured Deep-Dive ---
  if (p.id === 'sustainability') {
    const dims = [
      { n: 1, c: 'var(--coral)', t: '永續教育理念與班級經營', d: '環境部認證環教人員、雙合格教師證、高師大博士班，營造 SDGs 情境教室與多肉心靈支持系統。', cnt: '佐證 1-01 ~ 1-19 (19項)' },
      { n: 2, c: 'var(--accent)', t: '課程教學與生活實踐', d: 'STREAM × SEL × SDGs 五軸跨域課程，串聯濕地風電、阿朗壹、四草牽罟、剩食與蘆竹湳走讀。', cnt: '佐證 2-01 ~ 2-27 (27項)' },
      { n: 3, c: 'var(--emerald)', t: '學生學習成果', d: '全國科探雙料金獎、國小組竹節蟲入選、30 人次登識字英雄榜、國語日報與六甲學習地圖大展。', cnt: '佐證 3-01 ~ 3-16 (16項)' },
      { n: 4, c: 'var(--purple)', t: '親師合作及社區參與', d: '校慶多肉愛心義賣、2026 明日閱讀典範、科普環島列車、臺灣閱讀節與兩度教育廣播電臺專訪。', cnt: '佐證 4-01 ~ 4-12 (12項)' },
      { n: 5, c: 'var(--gold)', t: '教育創新', d: '115 跨領域美感標竿學校、親子天下創新 100、TSSCI 雙篇核心期刊論文與夢 N 實踐家擴散。', cnt: '佐證 5-01 ~ 5-25 (25項)' }
    ];
    addSlide(`
          <section class="deck-slide" data-section="五大評選構面" data-title="2026 台灣傑出永續教育人物獎：五大評選構面 99 項佐證">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">FIVE EVALUATION DIMENSIONS · 99 EVIDENCES</div>
                  <h2 class="sl-title">五大評選構面 × 99 項官方佐證完整架構</h2>
                  <p class="sl-sub">對應 2026 台灣傑出永續教育人物獎（國民小學組）五大評選指標與 96 場 SDGs 活動相簿</p>
                </div>
                <span class="sl-tag-pill">99 項佐證 · 866 檔紀實</span>
              </div>
              <div class="sl-steps-5">
                ${dims.map(dm => `
                  <div class="sl-step-col">
                    <div class="sl-step-bar" style="background: ${dm.c};"></div>
                    <div class="sl-step-dot" style="background: ${dm.c};">${dm.n}</div>
                    <h3>${dm.t}</h3>
                    <p>${dm.d}</p>
                    <div class="sl-step-count">${dm.cnt}</div>
                  </div>
                `).join('')}
              </div>
              <div class="sl-summary-pill">
                🌱 「永續教育成於生命覺察，優質教育始於不落一人」— 五大構面 × 99 項官方佐證全數離線典藏
              </div>
              <div class="sl-footer">
                <span>對應專頁：special-sustainability.html</span>
                <span>台灣永續能源研究基金會 (TAISE) × 緯創資通</span>
              </div>
            </div>
          </section>`, {
      section: '五大評選構面',
      title: '五大評選構面 × 99 項官方佐證完整架構',
      summary: '五大評選構面（19 / 27 / 16 / 12 / 25，共 99 項官方佐證）與 96 場活動相簿架構。',
      readingText: (p.sustainabilityDimensions || []).join('\n\n'),
      notes: '本頁完整呈現 2026 台灣傑出永續教育人物獎五大評選構面的官方分類與佐證數量分布。',
      links: [
        { label: '🏅 開啟永續人物獨立專刊 ↗', url: 'special-sustainability.html' },
        { label: '📗 附件四：99 項佐證專冊 PDF', url: 'downloads/sustainability_award/04_推薦報名_佐證資料_徐秉鴻_百項佐證專冊.pdf' }
      ]
    });
  } else if (p.id === 'practicum') {
    const mathList = (p.trials && p.trials.math) || [];
    const manList = (p.trials && p.trials.mandarin) || [];
    addSlide(`
          <section class="deck-slide" data-section="公開課與教學演示" data-title="數學與國語文領域 12 場公開教學演示與觀摩實錄">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow">TEACHING PRACTICUM TRIALS · 12 SESSIONS</div>
                  <h2 class="sl-title">數學 ＆ 國語文領域公開觀課與教學演示實錄</h2>
                  <p class="sl-sub">於高雄市四維國小跨低、中、高年級進行公開教學演示與實習團隊同儕觀議課</p>
                </div>
                <span class="sl-tag-pill">12 班集中實習 · 24 位師資生</span>
              </div>
              <div class="sl-grid-2">
                <div class="sl-compare-card featured">
                  <h3>📐 國小數學領域公開觀課與協同</h3>
                  <ul class="sl-list">
                    ${mathList.map(m => `<li><strong>${escapeHtml(m.split('：')[0])}：</strong>${escapeHtml(m.split('：').slice(1).join('：'))}</li>`).join('')}
                  </ul>
                </div>
                <div class="sl-compare-card featured" style="border-color: var(--accent); background: linear-gradient(155deg, var(--accent-soft) 0%, var(--slide-card) 58%);">
                  <h3>📚 國小國語文領域獨立演示與觀摩</h3>
                  <ul class="sl-list">
                    ${manList.map(m => `<li><strong>${escapeHtml(m.split('：')[0])}：</strong>${escapeHtml(m.split('：').slice(1).join('：'))}</li>`).join('')}
                  </ul>
                </div>
              </div>
              <div class="sl-footer">
                <span>指導教授：呂瑞芬 校長、方金雅 教授｜四維國小：王淵智 校長、孔秀麗 老師</span>
                <span>1,249 件實習週誌、教案與試教簡報完整典藏</span>
              </div>
            </div>
          </section>`, {
      section: '公開課與教學演示',
      title: '數學與國語文領域公開觀課與教學演示實錄',
      summary: '完整記錄二年十班國語《去農場玩》獨立教學演示與數學《幾時幾分》等跨年段公開觀摩。',
      readingText: `【國小數學領域】\n${mathList.join('\n')}\n\n【國小國語文領域】\n${manList.join('\n')}`,
      notes: '除了於二年十班獨立演示南一版國語《去農場玩》識字與詞彙教學外，身為實習總召亦全程跨年段觀議課，建立扎實的國小教學素養。',
      links: [
        { label: '🏠 返回四大核心專區', url: 'index.html#teaching-three-pillars' }
      ]
    });
  } else if (p.id === 'aesthetic') {
    addSlide(`
          <section class="deck-slide" data-section="課程模組與海報發表" data-title="114–115 跨領域美感標竿：自主學習節海報 ＆ 織竹嘗樂">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow purple">BENCHMARK SCHOOL · POSTER EXHIBITION</div>
                  <h2 class="sl-title">從 114《美數．數美》邁向 115《織竹嘗樂》標竿學校</h2>
                  <p class="sl-sub">結合數位學習歷程檔案、幾何對稱與在地竹編工藝，獲教育部核定 115 學年度標竿學校</p>
                </div>
                <span class="sl-tag-pill">🎨 327 件學生作品 · 全縣教案首獎</span>
              </div>
              <div class="sl-grid-3">
                ${renderPhotoCard({ url: 'downloads/attachments/4100000013_2026自主學習節研討會_海報C_數位學習歷程與跨域美感.jpg', caption: '📊 2026 自主學習節研討會：數位學習歷程與跨域美感海報' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/4100000024_115跨領域美感_織竹嘗樂跨域實踐海報.jpg', caption: '📜 115 跨領域美感標竿《織竹嘗樂》跨域實踐主視覺海報' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/114-2 「美數‧數美」跨領域美感學習_cover.jpg', caption: '📐 114-2《美數．數美》立體光影幾何美感學習成果海報' }, { forceContain: true })}
              </div>
              <div class="sl-footer">
                <span>教育部跨領域美感教育卓越領航計畫 · 國立臺灣師範大學計畫團隊指導</span>
                <span>對應專頁：special-aesthetic.html</span>
              </div>
            </div>
          </section>`, {
      section: '課程模組與海報發表',
      title: '從 114《美數．數美》邁向 115《織竹嘗樂》標竿學校',
      summary: '展示 2026 自主學習節海報、115 織竹嘗樂標竿海報與 114-2 美數數美成果海報。',
      readingText: '本頁並列呈現三幅核心發表海報：2026 自主學習節研討會《數位學習歷程與跨域美感》、115 跨領域美感標竿學校《織竹嘗樂》、以及 114-2《美數．數美》立體光影實作海報。',
      notes: '透過完整海報脈絡可見永貞國小從 114 學年度種子學校穩健躍升至 115 學年度全國標竿學校的深化軌跡。',
      links: [
        { label: '📄2026畢業成果展.pdf', url: 'downloads/attachments/【NoBGM成果】2026畢業成果展.pdf' },
        { label: '📜 2026 自主學習節發表證明 PDF', url: 'downloads/attachments/4100000056_2026自主學習節研討會_論文發表證明書_P24_徐秉鴻蔡執仲.pdf' },
      { label: '📄 2026 自主學習節摘要 PDF', url: 'downloads/attachments/4100000014_2026自主學習節研討會_論文摘要_徐秉鴻蔡執仲.pdf' },
        { label: '🎨 開啟跨域美感獨立專頁 ↗', url: 'special-aesthetic.html' }
      ]
    });
  } else if (p.id === 'reading') {
    const papers = p.papers || [];
    addSlide(`
          <section class="deck-slide" data-section="學術發表與讀寫實踐" data-title="夢 N 臺中場實踐家與 3 篇 PAIR／TALP 國際研討會論文">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow gold">CONFERENCES &amp; ADAPTIVE LITERACY RESEARCH</div>
                  <h2 class="sl-title">從讀到寫實踐家 ×「識字金銀島」國際研討會發表</h2>
                  <p class="sl-sub">以國教署第四～六期識字評估計畫為實證基礎，連結第一線晨讀聊書與學術實證發表</p>
                </div>
                <span class="sl-tag-pill">📖 2026 明日閱讀典範學校</span>
              </div>
              <div class="sl-dark-split">
                <div class="sl-dark-panel">
                  ${papers.slice(0, 4).map((pp, idx) => `
                    <div class="sl-paper-item${idx === 1 ? ' blue' : idx === 2 ? ' purple' : ''}" style="padding: 11px 16px;">
                      <span class="tag">PUBLICATION 0${idx + 1}</span>
                      <h4 style="font-size: 15px; margin-bottom: 0;">${escapeHtml(pp)}</h4>
                    </div>
                  `).join('')}
                </div>
                <div class="sl-takeaways-stack">
                  <div class="sl-takeaway-card">
                    <h4>🌅 MSSR 身教式持續安靜閱讀</h4>
                    <p>由校長、主任至導師全員以身作則共同晨讀，結合班級聊書迴圈培養終身閱讀習慣。</p>
                  </div>
                  <div class="sl-takeaway-card teal">
                    <h4>🏝️ 識字金銀島十二色點適性診斷</h4>
                    <p>精準找出每位學童識字起點並建立個別化檔案，累計 30 人次登上全國識字英雄榜前 20 名。</p>
                  </div>
                  <div class="sl-takeaway-card coral">
                    <h4>🎯 夢 N 臺中場「從讀到寫」實戰分享</h4>
                    <p>將課文結構拆解與閱讀理解策略化為 35 頁實務簡報，協助全國現場教師串聯讀與寫。</p>
                  </div>
                </div>
              </div>
              <div class="sl-footer">
                <span>學術指導：國立高雄師範大學 方金雅 教授｜對應專頁：special-reading.html</span>
                <span>2026 明日閱讀典範學校 · 聊書典範教師認證</span>
              </div>
            </div>
          </section>`, {
      section: '學術發表與讀寫實踐',
      title: '從讀到寫實踐家 ×「識字金銀島」國際研討會發表',
      summary: '整理 2026 夢 N 臺中場從讀到寫發表，以及 2025/2026 PAIR 與 TALP 三篇識字金銀島國際研討論文。',
      readingText: papers.map((pp, i) => `${i + 1}. ${pp}`).join('\n\n'),
      notes: '閱讀推動不只靠熱情，更透過高師大方金雅教授團隊「識字金銀島」適性診斷數據，連續於 PAIR 與 TALP 國際研討會發表實證成果。',
      links: [
        { label: '📄 2026臺中場-徐秉鴻-定稿.pdf', url: 'downloads/attachments/2026臺中場-徐秉鴻-定稿.pdf' },
        { label: '📖 開啟閱讀推動獨立專頁 ↗', url: 'special-reading.html' }
      ]
    });
  }

  // --- SLIDES 5 & 6: Aspect-Ratio-Aware Curated Visual Showcases ---
  if (p.id === 'sustainability') {
    addSlide(`
          <section class="deck-slide" data-section="永續行動現場紀實" data-title="SDGs 班服、多肉溫室與搶救剩食實景紀實">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">FIELD GALLERY 01 · CAMPUS SUSTAINABILITY</div>
                  <h2 class="sl-title">永續日常現場：SDGs 班服、多肉溫室與搶救剩食</h2>
                  <p class="sl-sub">讓永續指標走出課本，落實在班級向心力、生命覺察溫室與惜食共創行動</p>
                </div>
                <span class="sl-tag-pill">📸 96 場活動相簿精選</span>
              </div>
              <div class="sl-gallery-3">
                ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image27.jpeg', caption: '👕 【佐證 1-17】全班身穿 UN SDGs 彩色輪環專屬班服勇奪拔河冠軍' })}
                ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image28.jpeg', caption: '🌵 【佐證 1-18】客家電視台專訪「子竹嚐肉」多肉溫室與公益義賣' })}
                ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image30.jpeg', caption: '🍱 【佐證 2-01】攜手統一超商好鄰居基金會推動「搶救剩食大作戰」' })}
              </div>
              <div class="sl-footer">
                <span>所有照片均依原圖橫幅比例完整呈現，零人物裁切</span>
                <span>對應 UN SDGs：SDG 2 · SDG 3 · SDG 4 · SDG 12</span>
              </div>
            </div>
          </section>`, {
      section: '永續行動現場紀實',
      title: '永續日常現場：SDGs 班服、多肉溫室與搶救剩食',
      summary: '展示 SDGs 輪環班服拔河奪冠、客家電視台採訪多肉溫室與搶救剩食共創行動。',
      readingText: '精選三場校園永續行動實景：全班 17 人身穿 UN SDGs 班服團結拼戰、細心照護多肉溫室並發起愛心義賣（獲客家電視台報導）、以及攜手基金會推動「搶救剩食大作戰」。',
      notes: '三張橫幅實景照完整呈現班級如何把永續概念化為看得見、摸得到、全班一起投入的日常生活。',
      links: [{ label: '🌍 前往永續互動策展區', url: 'index.html#sustainability-showcase' }]
    });

    addSlide(`
          <section class="deck-slide" data-section="永續行動現場紀實" data-title="走出校園與班級共好：高美濕地、溫馨共學與科普列車">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">FIELD GALLERY 02 · BEYOND THE CLASSROOM</div>
                  <h2 class="sl-title">走出校園與班級共好：高美濕地、溫馨共學與科普列車</h2>
                  <p class="sl-sub">將濕地生態踏查、不落一人的溫暖班級經營與跨縣市科普體驗串聯為立體的永續學習網</p>
                </div>
                <span class="sl-tag-pill">🌊 濕地 × 班級共好 × 科普列車</span>
              </div>
              <div class="sl-story-gallery">
                <div class="sl-story-row cols-3">
                  <div class="sl-story-card">
                    <h4>🌊 高美濕地生態踏查</h4>
                    <p>走上臺中高美濕地木棧道近距離觀察潮間帶底棲生物，讓孩子從親身體驗建立海洋與氣候保護意識。</p>
                  </div>
                  <div class="sl-story-card c2">
                    <h4>🧡 溫馨共好的班級共同體</h4>
                    <p>重視師生情感連結與同儕歸屬感，營造溫暖互助的教室日常，落實「不落一人」的優質教育信念。</p>
                  </div>
                  <div class="sl-story-card c3">
                    <h4>🚂 2025 臺灣科普環島列車</h4>
                    <p>由教學組長駱儀芳老師統籌規劃並獲行政同仁協助，徐秉鴻老師以班導師身分帶班參與國科會 2025 科普環島列車（大甲站），在動手實作中將科學玩進生活。</p>
                  </div>
                </div>
                <div class="sl-gallery-3">
                  ${renderPhotoCard({ url: 'downloads/feature_photos/20250225_132246.jpg', caption: '🌊 高美濕地木棧道踏查：近距離觀察潮間帶生態' }, { objectPosition: 'center 35%' })}
                  ${renderPhotoCard({ url: 'downloads/feature_photos/20240927_151113.jpg', caption: '🧡 班級教師節溫馨合影：不落一人的正向共學氛圍' }, { objectPosition: 'center 30%' })}
                  ${renderPhotoCard({ url: 'downloads/feature_photos/IMG_3306_Original.jpg', caption: '🚂 2025 臺灣科普環島列車（大甲站）全班合影（帶班導師：徐秉鴻｜統籌規劃：教學組長 駱儀芳老師與行政同仁協助）' }, { objectPosition: 'center 30%' })}
                </div>
              </div>
              <div class="sl-footer">
                <span>對應專頁：special-learning_map.html &amp; special-sustainability.html</span>
                <span>對應 UN SDGs：SDG 4 · SDG 13 · SDG 14 · SDG 15 · SDG 17</span>
              </div>
            </div>
          </section>`, {
      section: '永續行動現場紀實',
      title: '走出校園與班級共好：高美濕地、溫馨共學與科普列車',
      summary: '呈現高美濕地木棧道生態踏查、班級溫馨教師節共學合影與國科會 2025 臺灣科普環島列車（大甲站）。',
      readingText: '從臺中高美濕地木棧道潮間帶生態考察、凝聚班級歸屬感與不落一人信念的溫馨師生共學，到由教學組長駱儀芳老師統籌規劃並獲行政同仁協助、徐秉鴻老師以班導師身分帶班參與國科會 2025 臺灣科普環島列車（大甲站），讓永續行動深植生活並走出教室。',
      notes: '此頁三幅橫幅實景完整呈現永續教育「走進自然場域、厚植班級凝聚力、連結國家級科普盛會」的三維度實踐。',
      links: [{ label: '🗺️ 開啟永續學習地圖簡報 ↗', url: 'slides-special-learning_map.html' }]
    });
  } else if (p.id === 'practicum') {
    addSlide(`
          <section class="deck-slide" data-section="實習結訓實景" data-title="高師大師培 × 四維國小結訓致詞與團隊大合照">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">PRACTICUM GALLERY · NKNU × SIHWEI ELEMENTARY</div>
                  <h2 class="sl-title">夢想共聲 52 赫茲：實習總召致詞與結訓大合照</h2>
                  <p class="sl-sub">凝聚 24 位師資生與四維國小師長深厚情誼，為教育初衷奠定堅實底蘊</p>
                </div>
                <span class="sl-tag-pill">🎓 實習總召 · 實習校長</span>
              </div>
              <div class="sl-gallery-2">
                ${renderPhotoCard({ url: 'downloads/feature_photos/practicum_leader_speech.jpg', caption: '🎤 實習總召徐秉鴻登台代表 24 位實習生致感謝詞並向師長致敬' })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/practicum_group_photo.jpg', caption: '📸 結訓大合照：高師大師培中心教授、四維國小校長與全體實習團隊' })}
              </div>
              <div class="sl-footer">
                <span>高雄市苓雅區四維國民小學 × 國立高雄師範大學師資培育中心</span>
                <span>承續 110 年度教育部實習績優獎卓越精神</span>
              </div>
            </div>
          </section>`, {
      section: '實習結訓實景',
      title: '夢想共聲 52 赫茲：實習總召致詞與結訓大合照',
      summary: '雙寬幅完整呈現實習總召登台致詞與高師大、四維國小全體師生結訓合影。',
      readingText: '於 112 學年度小教集中實習結訓典禮中，擔任實習總召代表 24 位師資生致謝詞，並與高師大指導教授、四維國小王淵智校長及各班輔導老師留下珍貴合影。',
      notes: '兩張橫幅照片以雙欄寬幅完整展示，保留完整的舞台與師生團隊笑顏。',
      links: [{ label: '🏠 返回四大核心專區', url: 'index.html#teaching-three-pillars' }]
    });

    addSlide(`
          <section class="deck-slide" data-section="行政輪習與成長收穫" data-title="四處室行政輪習與 1,249 件高標準實習數位典藏">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow">ADMINISTRATION &amp; CLASSROOM PRACTICE</div>
                  <h2 class="sl-title">四處室行政輪習 × 班級經營 × 數位典藏傳承</h2>
                  <p class="sl-sub">從二年十班晨光繪本導讀到校園防震演練與四處室實務，全面鍛鍊教師專業力</p>
                </div>
                <span class="sl-tag-pill">📁 1,249 件完整檔案</span>
              </div>
              <div class="sl-grid-2x2">
                <div class="sl-rich-card">
                  <span class="kicker">🏛️ 教務與圖書實務</span>
                  <h3>課程排課、公開課籌備與閱讀推廣</h3>
                  <p>參與教務處教學視導、圖書館藏管理與 12 場跨年段公開課協調，建立今日擔任圖書教師與文書組長的行政底蘊。</p>
                </div>
                <div class="sl-rich-card c2">
                  <span class="kicker">🏃 學務與總務實務</span>
                  <h3>校園防震演練與運動會大型活動籌備</h3>
                  <p>實地協助全校防震防災演練動線規劃、運動會競賽籌備與校園安全巡檢，體會學校行政團隊協作的細緻與溫度。</p>
                </div>
                <div class="sl-rich-card c3">
                  <span class="kicker">💚 輔導與班級經營</span>
                  <h3>晨光生命繪本導讀與「我們的約定」</h3>
                  <p>於二年十班主持《我和我家附近的野狗們》生命教育導讀，落實正向班級常規與特教學生個別化關懷。</p>
                </div>
                <div class="sl-rich-card c4">
                  <span class="kicker">💾 高標準數位典藏</span>
                  <h3>1,249 件週誌、教案與簡報系統化留存</h3>
                  <p>以 1.61 GB 完整保存全期實習計畫、觀課紀錄、試教簡報與學習單，成為後續師培學弟妹共學參照典範。</p>
                </div>
              </div>
              <div class="sl-footer">
                <span>112學年度小教集中實習（112.11.20 ～ 112.12.08）</span>
                <span>從師資生總召到現任永貞國小教師兼文書組長的專業延續</span>
              </div>
            </div>
          </section>`, {
      section: '行政輪習與成長收穫',
      title: '四處室行政輪習 × 班級經營 × 數位典藏傳承',
      summary: '統整教務、學務、總務、輔導四處室輪習收穫與 1,249 件數位成果典藏。',
      readingText: '四維國小集中實習涵蓋四大處室行政輪習、二年十班晨光繪本生命教育導讀、正向班級常規建立，以及 1,249 件完整實習檔案數位典藏。',
      notes: '這段高強度的實習總召與四處室歷練，直接奠定了後來在永貞國小身兼導師、閱讀推動教師與文書組長的多元執行力。',
      links: [{ label: '🗂️ 定位實習佐證檔案庫', url: 'index.html#portfolio-catalog' }]
    });
  } else if (p.id === 'aesthetic') {
    addSlide(`
          <section class="deck-slide" data-section="教學現場與跨域分享" data-title="跨域成果分享、課堂幾何實作與校園草地作品發表">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow purple">CLASSROOM &amp; EXHIBITION GALLERY</div>
                  <h2 class="sl-title">跨域成果分享、課堂幾何實作與校園草地作品發表</h2>
                  <p class="sl-sub">從桃竹苗跨區成果分享會專業交流、教室分組拼接透光四面體，到校園草地完整展現《美數・數美》學習成果</p>
                </div>
                <span class="sl-tag-pill">📸 分享 × 實作 × 發表</span>
              </div>
              <div class="sl-story-gallery">
                <div class="sl-story-row cols-3">
                  <div class="sl-story-card c2">
                    <h4>🎤 桃竹苗跨區成果分享</h4>
                    <p>於桃竹苗成果分享會公開發表「從抽象到具體・三階段美感歷程」，與現場教師交流色彩、幾何與光影課程設計。</p>
                  </div>
                  <div class="sl-story-card c3">
                    <h4>🛠️ 課堂幾何立體實作</h4>
                    <p>學生分組剪裁與組裝透光幾何片，在動手探究與同儕協作中具象化理解對稱、比例與碎形空間結構。</p>
                  </div>
                  <div class="sl-story-card">
                    <h4>🔺 校園草地作品發表</h4>
                    <p>全班身穿 SDGs 班服於校園草地展示謝爾賓斯基四面體碎形幾何夜燈與卷軸，自信發表跨域共創成果。</p>
                  </div>
                </div>
                <div class="sl-gallery-3">
                  ${renderPhotoCard({ url: 'downloads/feature_photos/tzm_aesthetic_sharing_0627_23.jpg', caption: '🎤 0627 桃竹苗成果分享會：三階段美感歷程發表' }, { objectPosition: 'center 25%' })}
                  ${renderPhotoCard({ url: 'downloads/feature_photos/aesthetic_tetrahedron_making_02.jpg', caption: '🛠️ 課堂幾何實作：分組協作組裝謝爾賓斯基四面體' }, { objectPosition: 'center 35%' })}
                  ${renderPhotoCard({ url: 'downloads/feature_photos/aesthetic_lawn_tetrahedron.jpg', caption: '🔺 校園草地發表：謝爾賓斯基四面體幾何夜燈合影' }, { objectPosition: 'center 30%' })}
                </div>
              </div>
              <div class="sl-footer">
                <span>對應專題：special-aesthetic.html &amp; slides-special-aesthetic.html</span>
                <span>三幅橫幅實景依 4:3 黃金比例呈現，完整保留課堂與分享現場細節</span>
              </div>
            </div>
          </section>`, {
      section: '教學現場與跨域分享',
      title: '跨域成果分享、課堂幾何實作與校園草地作品發表',
      summary: '呈現 0627 桃竹苗成果分享會公開發表、課堂幾何四面體實作協作與校園草地作品發表合影。',
      readingText: '精選三張跨領域美感核心實景：於 0627 桃竹苗成果分享會公開分享「從抽象到具體：三階段美感歷程」、課堂中學生分組動手拼接透光四面體結構，以及全班於校園草地發表謝爾賓斯基四面體作品合影。',
      notes: '從教師跨區專業分享、教室小組動手探究到校園戶外發表，完整展現跨領域美感由內而外的實踐脈絡。',
      links: [
        { label: '📐 開啟跨域美感專題簡報 ↗', url: 'slides-special-aesthetic.html' },
        { label: '📄2026畢業成果展.pdf', url: 'downloads/attachments/【NoBGM成果】2026畢業成果展.pdf' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="教學現場與大師共學" data-title="114-1 與 114-2 創課方案教案與學生探究互動實景">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow">CURRICULUM PLANS &amp; STUDENT INQUIRY</div>
                  <h2 class="sl-title">小組合作探究 × 課堂口語發表 × 完整創課方案典藏</h2>
                  <p class="sl-sub">完整上架 114-1 與 114-2 教育部核定創課方案 4.2 版及《幾何對稱與形變》專題簡報</p>
                </div>
                <span class="sl-tag-pill">📑 10 份核心 PDF 原件</span>
              </div>
              <div class="sl-gallery-3">
                ${renderPhotoCard({ url: 'downloads/feature_photos/classroom_inquiry_01.jpg', caption: '🤝 課堂小組合作學習與跨領域幾何探究實作討論' })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/classroom_inquiry_02.jpg', caption: '🎤 學生上台口語發表設計理念與全班提問互動回饋' })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/aesthetic_learn_114_2_11_class_group_completion.jpg', caption: '🌟 成果展圓滿成功：永貞六甲全體師生探究總結大合影' })}
              </div>
              <div class="sl-footer">
                <span>完整教案與電子報專文 PDF 可於下一頁書籤直接點擊開啟</span>
                <span>看得見的數學，感受得到的美</span>
              </div>
            </div>
          </section>`, {
      section: '教學現場與大師共學',
      title: '小組合作探究 × 課堂口語發表 × 完整創課方案典藏',
      summary: '展示小組合作實作、上台口語發表與成果展圓滿落幕合影。',
      readingText: '透過小組合作討論、上台口語發表與全班互評回饋，學生從動手建構幾何形體中內化數理概念與美感素養。',
      notes: '本頁強調跨領域美感課堂中「小組合作」與「學生口語表達」並重的歷程導向評量。',
      links: [
        { label: '📄 114-1 創課方案 4.2 PDF', url: 'downloads/attachments/上傳114-1學年度-期末成果資料01─創課方案.pdf' },
        { label: '📄 114-2 創課方案 4.2 PDF', url: 'downloads/attachments/上傳114-2學年度-期末成果資料01─創課方案.pdf' }
      ]
    });
  } else if (p.id === 'reading') {
    addSlide(`
          <section class="deck-slide" data-section="115-1 圖書館主題策展" data-title="「書中自有祕密基地」主題書展、命名挑戰賽與三關卡學習單">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">115-1 LIBRARY CURATION TRIO</div>
                  <h2 class="sl-title">「書中自有祕密基地」書展海報 × 命名挑戰賽 × 學習單</h2>
                  <p class="sl-sub">配合永貞 40 周年校慶與新圖書館啟用，打造全校師生共創的閱讀祕密基地</p>
                </div>
                <span class="sl-tag-pill">🏛️ 115 增置閱推教師策展</span>
              </div>
              <div class="sl-grid-3">
                ${renderPhotoCard({ url: 'downloads/attachments/4100000020_115_1_書中自有祕密基地_主題書展海報.jpg', caption: '📚 115-1「書中自有祕密基地」分齡主題書展海報' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/4100000021_115_1_書中自有祕密基地_圖書館命名挑戰賽海報.jpg', caption: '✨ 新圖書館命名挑戰賽全校參與企劃海報' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/4100000025_115_1_書中自有祕密基地_命名挑戰賽學習單.jpg', caption: '📝「永貞新空間・命名挑戰賽」三關卡學習單' }, { forceContain: true })}
              </div>
              <div class="sl-footer">
                <span>同步開放下載：40 周年策展指南、五年級《紅火蟻》與六年級《野火》閱讀學習單</span>
                <span>讓每個孩子都能為自己的圖書館發聲命名</span>
              </div>
            </div>
          </section>`, {
      section: '115-1 圖書館主題策展',
      title: '「書中自有祕密基地」書展海報 × 命名挑戰賽 × 學習單',
      summary: '成套展示 115-1 主題書展海報、新圖書館命名挑戰賽海報與三關卡學生學習單。',
      readingText: '完整呈現 115-1 圖書館閱讀策展三件套：分齡書展海報、命名挑戰賽企劃海報，以及引導孩子探索空間彩蛋與書寫 30–50 字命名理念的三關卡學習單。',
      notes: '這三張成套視覺串起了「閱讀書展激發靈感 → 空間探索學習單 → 全校票選命名」的完整參與式策展流程。',
      links: [
        { label: '📘 40 周年書展策展指南 PDF', url: 'downloads/attachments/4100000023_115_1_永貞40周年校慶閱讀書展策展指南.pdf' },
        { label: '📄 五年級《紅火蟻》學習單', url: 'downloads/attachments/4100000018_115閱讀推動學習單_五年級_入侵的紅火蟻.pdf' },
        { label: '📄 六年級《野火》學習單', url: 'downloads/attachments/4100000019_115閱讀推動學習單_六年級_失控的野火.pdf' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="晨讀現場與專業認證" data-title="「閱讀習慣運動」交流、MSSR 晨讀現場與聊書典範認證">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow">MSSR FIELD &amp; CERTIFICATION</div>
                  <h2 class="sl-title">「閱讀習慣運動」× MSSR 晨讀 × 聊書典範認證</h2>
                  <p class="sl-sub">以身教晨讀營造校園書香文化，獲中華明日閱讀協會認證並於 PAIR 第 16 屆正式發表</p>
                </div>
                <span class="sl-tag-pill">🏆 聊書典範 · PAIR 發表</span>
              </div>
              <div class="sl-gallery-3">
                ${renderPhotoCard({ url: 'downloads/feature_photos/reading_habit_movement_group.jpg', caption: '🎓「閱讀習慣運動」：方金雅教授、陳德懷教授與夥伴合影' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/reading_classroom_01.jpg', caption: '🌅 永貞國小全校身教式持續安靜晨讀 (MSSR) 專注現場' })}
                ${renderPhotoCard({ url: 'downloads/attachments/3994245610_明日閱讀認證-聊書典範教師.png', caption: '🏅 中華明日閱讀協會頒發「聊書典範教師」認證證書' }, { forceContain: true })}
              </div>
              <div class="sl-footer">
                <span>同步典藏：2026 PAIR 發表證書與 114-1 全國識字英雄榜前 20 名紀錄</span>
                <span>對應專題簡報：slides-special-reading.html</span>
              </div>
            </div>
          </section>`, {
      section: '晨讀現場與專業認證',
      title: '「閱讀習慣運動」交流、MSSR 晨讀現場與聊書典範認證',
      summary: '呈現「閱讀習慣運動」方金雅教授與陳德懷教授合影、MSSR 全班沉浸閱讀現場與聊書典範教師認證。',
      readingText: '響應「閱讀習慣運動 — 以閱讀習慣取代手機育兒」，透過高師大方金雅教授與陳德懷教授等學者交流指引、班級常態化 MSSR 身教式安靜閱讀，獲得「聊書典範教師」與「2026 明日閱讀典範學校」雙重肯定。',
      notes: '結合大學學術輔導、班級晨讀日常與全國認證三大環節，展現閱讀推動的扎實深度。',
      links: [
        { label: '📖 開啟閱讀深耕專題簡報 ↗', url: 'slides-special-reading.html' },
        { label: '🏝️ 識字金銀島官方平台 ↗', url: 'https://pair-nknu.k12ea.gov.tw/' }
      ]
    });
  }

  // --- CLOSING SLIDE: Original Documents & Direct Links ---
  const closingCards = [];
  validDocs.slice(0, 6).forEach((d, idx) => {
    closingCards.push({
      title: `📄 ${idx + 1}. ${truncateText(d.title, 34)}`,
      desc: truncateText(d.fullTitle, 44),
      url: d.url,
      go: d.url.toLowerCase().endsWith('.pdf') ? '開啟 PDF ↗' : '檢視原件 ↗',
      external: true
    });
  });
  closingCards.push({
    title: `🏠 返回「四大核心專區」主站區塊`,
    desc: '回到首頁瀏覽四大核心專區完整燈箱、佐證原件與 1,249 筆成果檢索庫',
    url: 'index.html#teaching-three-pillars',
    go: '返回專區 ↗',
    external: false
  });
  closingCards.push({
    title: '🎬 切換至 21 頁全站總覽 HTML 簡報',
    desc: '一次飽覽 2026 傑出永續人物專輯、科探雙冠、TSSCI 期刊與 9 大計畫',
    url: 'slides.html',
    go: '全站簡報 ↗',
    external: false
  });

  addSlide(`
          <section class="deck-slide" data-section="原件檔案與延伸探索" data-title="${escapeHtml(p.title)}｜原件 PDF 下載與典藏直達入口">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">ARCHIVE RESOURCES &amp; DIRECT LINKS</div>
                  <h2 class="sl-title">${icon} ${escapeHtml(p.title)}專區｜原件檔案與延伸入口</h2>
                  <p class="sl-sub">點擊任一卡片即可線上預覽原始 PDF 簡報、教案報告，或返回主站深入檢索</p>
                </div>
                <span class="sl-tag-pill">🌱 感謝聆聽與指教</span>
              </div>
              <div class="sl-bookmarks-grid">
                ${closingCards.slice(0, 8).map(c => `
                  <a href="${c.url}" ${c.external ? 'target="_blank" rel="noopener noreferrer"' : ''} class="sl-bookmark-card">
                    <div>
                      <h4>${escapeHtml(c.title)}</h4>
                      <p>${escapeHtml(c.desc)}</p>
                    </div>
                    <span class="sl-bookmark-go">${escapeHtml(c.go)}</span>
                  </a>
                `).join('')}
              </div>
              <div class="sl-footer">
                <span>徐秉鴻老師｜四大核心專區專屬簡報 · ${escapeHtml(p.title)}</span>
                <span>按 O 總覽全簡報 · 按 T 手機閱讀模式 · Ctrl+P 輸出 16:9 PDF</span>
              </div>
            </div>
          </section>`, {
    section: '原件檔案與延伸探索',
    title: `${p.title}專區｜原件檔案與延伸入口`,
    summary: `彙整【${p.title}】專區核心 PDF 原件與全站互動簡報直達書籤。`,
    readingText: closingCards.slice(0, 8).map(c => `${c.title}：${c.desc}`).join('\n'),
    notes: `簡報尾聲可直接點選卡片開啟任一份原始 PDF 審查報告或教案簡報，亦可一鍵返回主站四大核心專區或 21 頁全站總簡報。`,
    links: [
      { label: '🏠 返回四大核心專區', url: 'index.html#teaching-three-pillars' },
      { label: '🎬 21 頁全站總簡報 ↗', url: 'slides.html' },
      { label: '🗂️ 檢索 1,249 筆成果庫', url: 'index.html#portfolio-catalog' }
    ]
  });

  const html = renderDeckShell({
    filename,
    pageTitle: `徐秉鴻老師｜四大核心專區「${p.title}」HTML 互動簡報`,
    description: `${p.fullTitle} — ${p.subtitle}。16:9 向量自適應 HTML 互動簡報，支援總覽、講者備註、閱讀模式、深淺主題與 PDF 列印。`,
    backHref: 'index.html#teaching-three-pillars',
    backLabel: '返回四大核心專區',
    toolbarKicker: `${icon} 四大核心專區`,
    toolbarTitle: `${p.title}｜${p.fullTitle}`,
    slidesHtml: slides.join('\n'),
    deckMeta: meta
  });

  return { filename, html, slideCount: slides.length };
}

// ============================================================================
// PART B: 7 FLAGSHIP SPOTLIGHT PRESENTATIONS (slides-special-*.html)
// ============================================================================
function buildSpotlightDeck(feat) {
  const filename = `slides-special-${feat.id}.html`;
  const icons = {
    sustainability: '🌍',
    science: '🔬',
    learning_map: '🗺️',
    succulent: '🌵',
    aesthetic: '📐',
    reading: '📖',
    international: '🏮'
  };
  const icon = icons[feat.id] || '🌟';
  const slides = [];
  const meta = [];

  const validDocs = (feat.documents || [])
    .map(normalizeDoc)
    .filter(d => d.url && fileExists(d.url));

  const validPhotos = (feat.photos || []).filter(ph => ph.url && fileExists(ph.url));
  const addSlide = (html, m) => {
    slides.push(html);
    meta.push(m);
  };

  // --- SLIDE 1: Landscape-Safe Spotlight Cover ---
  const coverImg = feat.id === 'learning_map'
    ? 'downloads/feature_photos/sdgs_learning_map_outer.jpg'
    : feat.heroImage;
  const heroDims = getImageDimensions(coverImg);
  const heroContain = shouldContainImage(coverImg, heroDims);
  const coverStats = [
    { value: `${(feat.modules || []).length} 大模組`, label: '課程實踐架構' },
    { value: `${(feat.sdgs || []).length} 項 SDGs`, label: '永續指標對應' },
    { value: `${validPhotos.length} 張實景`, label: '現場影像紀錄' },
    { value: `${validDocs.length} 份原件`, label: '教案獎狀佐證' }
  ];

  addSlide(`
          <section class="deck-slide is-active" data-section="旗艦專題總覽" data-title="${escapeHtml(feat.title)}">
            <div class="sl-cover-wide">
              <div class="sl-cover-wide-left">
                <div>
                  <div class="sl-cover-kicker">${icon} 7 大旗艦教學專題 · ${escapeHtml(feat.category)}</div>
                  <div class="sl-cover-meta-badge">${escapeHtml(truncateText(feat.award, 38))}</div>
                  <h1 class="sl-cover-h1">${escapeHtml(feat.title)}</h1>
                  <div class="sl-cover-bar"></div>
                  <p class="sl-cover-sub">${escapeHtml(feat.subtitle)}</p>
                </div>
                <div class="sl-cover-author">
                  <strong>實施對象：</strong>${escapeHtml(truncateText(feat.target, 42))}<br>
                  <strong>實施期程：</strong>${escapeHtml(truncateText(feat.duration, 46))}
                </div>
              </div>
              <div class="sl-cover-wide-right">
                <div class="sl-cover-wide-photo">
                  <img${heroContain ? ' class="contain"' : ''} src="${coverImg}" alt="${escapeHtml(feat.title)}">
                </div>
                <div class="sl-cover-stats-strip">
                  ${coverStats.map(s => `
                    <div class="sl-cover-stat-box">
                      <strong>${escapeHtml(s.value)}</strong>
                      <span>${escapeHtml(s.label)}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </section>`, {
    section: '旗艦專題總覽',
    title: feat.title,
    summary: `${feat.category}｜${feat.subtitle}`,
    readingText: `${feat.title}\n${feat.subtitle}\n\n殊榮肯定：${feat.award}\n實施對象：${feat.target}\n實施期程：${feat.duration}\n\n核心理念：${feat.overview}`,
    notes: `本份專屬簡報深入呈現 7 大旗艦教學專題之一【${feat.title}】，完整收納設計緣起、SDGs 對應、核心教學模組、實景畫廊與佐證原件。`,
    links: [
      { label: `📄 返回本專題獨立專頁`, url: `special-${feat.id}.html` },
      { label: '🌟 返回 7 大旗艦專題總覽', url: 'index.html#teaching-spotlights' },
      { label: '🎬 21 頁全站總簡報 ↗', url: 'slides.html' }
    ]
  });

  // --- SLIDE 2: Design Origin, Overview & Metadata ---
  addSlide(`
          <section class="deck-slide" data-section="設計緣起與核心精神" data-title="${escapeHtml(feat.title)}｜課程設計緣起與核心精神">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">DESIGN ORIGIN &amp; PEDAGOGY</div>
                  <h2 class="sl-title">📖 專題設計緣起與核心教育精神</h2>
                  <p class="sl-sub">${escapeHtml(feat.subtitle)}</p>
                </div>
                <span class="sl-tag-pill">${escapeHtml(feat.category)}</span>
              </div>

              <div class="sl-meta-strip-3">
                <div class="sl-meta-box">
                  <small>🏆 殊榮競賽與認證</small>
                  <strong>${escapeHtml(truncateText(feat.award, 50))}</strong>
                </div>
                <div class="sl-meta-box">
                  <small>👥 課程實施對象</small>
                  <strong>${escapeHtml(truncateText(feat.target, 46))}</strong>
                </div>
                <div class="sl-meta-box">
                  <small>⏱️ 實施節數與期程</small>
                  <strong>${escapeHtml(truncateText(feat.duration, 46))}</strong>
                </div>
              </div>

              <div class="sl-bullet-panel" style="flex: 1; justify-content: space-between;">
                <div class="sl-quote-callout" style="font-size: 18px; line-height: 1.72;">
                  ${escapeHtml(feat.overview)}
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 10px;">
                  ${(feat.tags || []).slice(0, 6).map(t => `<span class="sl-tag-pill" style="font-size: 13px; padding: 6px 14px;"># ${escapeHtml(t)}</span>`).join('')}
                </div>
              </div>

              <div class="sl-footer">
                <span>對應專頁：special-${feat.id}.html</span>
                <span>苗栗縣永貞國小校本實踐 · 高師大科環所博士班研究</span>
              </div>
            </div>
          </section>`, {
    section: '設計緣起與核心精神',
    title: '專題設計緣起與核心教育精神',
    summary: truncateText(feat.overview, 85),
    readingText: `【設計緣起與理念】\n${feat.overview}\n\n關鍵標籤：${(feat.tags || []).map(t => `#${t}`).join(' ')}`,
    notes: '此頁交代本專題的獲獎背景、實施對象與期程，並點出最核心的課程設計問題意識與理念。',
    links: [{ label: `📄 開啟本專題完整全頁 ↗`, url: `special-${feat.id}.html` }]
  });

  // --- SLIDE 3: UN SDGs Alignment (3 Cards) ---
  const sdgs = (feat.sdgs || []).slice(0, 3);
  addSlide(`
          <section class="deck-slide" data-section="核心素養與 SDGs 對應" data-title="${escapeHtml(feat.title)}｜聯合國永續發展目標 (UN SDGs) 對應">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">UN SDGs ALIGNMENT · 永續指標對應</div>
                  <h2 class="sl-title">🌍 核心素養與聯合國永續發展目標 (SDGs) 對應</h2>
                  <p class="sl-sub">將 108 課綱核心素養與全球永續議題緊密扣合，培育具備行動力的世界公民</p>
                </div>
                <span class="sl-tag-pill">🎯 ${sdgs.map(s => s.code).join(' · ')}</span>
              </div>

              <div class="sl-grid-3">
                ${sdgs.map((s, idx) => `
                  <div class="sl-num-card">
                    <span class="sl-num-badge c${idx + 1}" style="width: auto; padding: 0 14px;">${escapeHtml(s.code)}</span>
                    <h3>${escapeHtml(s.title)}</h3>
                    <p>${escapeHtml(s.desc)}</p>
                    <div class="sl-card-metric">🌱 對應實踐：${escapeHtml(feat.category)}</div>
                  </div>
                `).join('')}
              </div>

              <div class="sl-footer">
                <span>徐秉鴻老師｜7 大旗艦教學專題專屬簡報</span>
                <span>實踐 UN SDGs 聯合國永續發展目標</span>
              </div>
            </div>
          </section>`, {
    section: '核心素養與 SDGs 對應',
    title: '核心素養與聯合國永續發展目標 (SDGs) 對應',
    summary: sdgs.map(s => `${s.code} ${s.title}`).join('、'),
    readingText: sdgs.map(s => `${s.code}｜${s.title}\n${s.desc}`).join('\n\n'),
    notes: '本專題聚焦這三項 UN SDGs 核心指標，讓學童從身邊真實情境出發，回應全球永續挑戰。',
    links: [{ label: '🎯 主站 SDGs 17 指標篩選矩陣', url: 'index.html#sustainability-showcase' }]
  });

  // --- SLIDE 4: Core Curriculum Modules (3, 4, or 5 modules cleanly balanced!) ---
  const mods = feat.modules || [];
  const modGridClass = mods.length === 5 ? 'sl-steps-5' : (mods.length === 3 ? 'sl-grid-3' : 'sl-grid-2x2');
  const modColors = ['var(--coral)', 'var(--accent)', 'var(--emerald)', 'var(--purple)', 'var(--gold)'];
  addSlide(`
          <section class="deck-slide" data-section="核心模組與教學架構" data-title="${escapeHtml(feat.title)}｜${mods.length} 大核心模組與教學實踐架構">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow purple">CURRICULUM MODULES · 教學實踐架構</div>
                  <h2 class="sl-title">🧩 核心模組與系統化教學活動規劃（共 ${mods.length} 模組）</h2>
                  <p class="sl-sub">循序漸進搭建學習鷹架，串聯探索觀察、探究實作、美感轉譯與成果發表</p>
                </div>
                <span class="sl-tag-pill">${mods.length} 階段完整架構</span>
              </div>

              ${mods.length === 5 ? `
                <div class="sl-steps-5">
                  ${mods.map((m, i) => `
                    <div class="sl-step-col">
                      <div class="sl-step-bar" style="background: ${modColors[i % 5]};"></div>
                      <div class="sl-step-dot" style="background: ${modColors[i % 5]};">${i + 1}</div>
                      <h3 style="font-size: 16.5px;">${escapeHtml(truncateText(m.name, 26))}</h3>
                      <p style="font-size: 13.5px;">${escapeHtml(truncateText(m.content, 105))}</p>
                      <div class="sl-step-count">${escapeHtml(truncateText(m.focus, 20))}</div>
                    </div>
                  `).join('')}
                </div>
              ` : (mods.length === 3 ? `
                <div class="sl-grid-3">
                  ${mods.map((m, i) => `
                    <div class="sl-num-card">
                      <span class="sl-num-badge c${i + 1}">0${i + 1}</span>
                      <h3>${escapeHtml(m.name)}</h3>
                      <p>${escapeHtml(truncateText(m.content, 145))}</p>
                      <div class="sl-card-metric">✨ ${escapeHtml(truncateText(m.focus, 28))}</div>
                    </div>
                  `).join('')}
                </div>
              ` : `
                <div class="sl-grid-2x2">
                  ${mods.slice(0, 4).map((m, i) => `
                    <div class="sl-rich-card${i > 0 ? ' c' + (i + 1) : ''}">
                      <span class="kicker">MODULE 0${i + 1} · ${escapeHtml(truncateText(m.focus, 36))}</span>
                      <h3>${escapeHtml(m.name)}</h3>
                      <p>${escapeHtml(truncateText(m.content, 128))}</p>
                    </div>
                  `).join('')}
                </div>
              `)}

              <div class="sl-footer">
                <span>對應專頁：special-${feat.id}.html</span>
                <span>每項模組皆有實景照片與教案原件佐證</span>
              </div>
            </div>
          </section>`, {
    section: '核心模組與教學架構',
    title: `核心模組與系統化教學活動規劃（共 ${mods.length} 模組）`,
    summary: mods.map(m => m.name).join(' → '),
    readingText: mods.map((m, i) => `${i + 1}. ${m.name}（${m.focus}）\n${m.content}`).join('\n\n'),
    notes: `此頁完整勾勒本專題的 ${mods.length} 大核心教學模組，清楚呈現從理念導入到實作發表的課程節奏。`,
    links: [{ label: `📄 檢視完整專頁說明`, url: `special-${feat.id}.html` }]
  });

  // --- SLIDES 5–7: Bespoke Visual & Evidence Showcases per Spotlight ---
  if (feat.id === 'sustainability') {
    const pf = sustainability.awardInfo?.profileFeature || {};
    addSlide(`
          <section class="deck-slide" data-section="2026 官方人物專輯" data-title="榮獲 2026 台灣傑出永續教育人物獎｜官方人物專輯">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">OFFICIAL AWARDEE PROFILE · 2026</div>
                  <h2 class="sl-title">🏆 2026 台灣傑出永續教育人物獎｜人物專輯精要</h2>
                </div>
                <span class="sl-tag-pill">🌱 國民小學組獲獎人物</span>
              </div>
              <div class="sl-split">
                <div class="sl-bullet-panel">
                  <div class="sl-quote-callout">${escapeHtml(pf.lead || '一盆多肉植物教孩子認識生命的韌性；閱讀程度不一的孩子，在適性教學與永續行動裡各有能做的事。')}</div>
                  <ul class="sl-list">
                    <li><strong>多肉生命覺察與公益義賣：</strong>在教室布置多肉植物角引導挫折調適，學生彩繪盆器於校慶義賣捐助受飢兒童與弱勢長者。</li>
                    <li><strong>全班 17 人共踐 UN SDGs：</strong>將永續標誌印製班服、日常分工節能減碳，沒有任何孩子置身事外。</li>
                    <li><strong>適性閱讀與科探雙冠：</strong>識字金銀島累計 30 人次登全國英雄榜前 20 名；論文雙度獲刊《科學教育學刊》；科探兩度指導奪冠並獲 2026 教師組銅獎。</li>
                    <li><strong>走讀在地與學習地圖：</strong>踏查頭份蘆竹湳古厝、色紙版畫創作、考察高美濕地，展出「多元智能與 SDGs 永續學習地圖」。</li>
                  </ul>
                </div>
                <div class="sl-split-media stacked">
                  ${renderPhotoCard({ url: 'downloads/sustainability_award/cover_sustainability.jpg', caption: '🌱 全班 17 位孩子身穿 UN SDGs 班服共同投入永續實踐' })}
                  ${renderPhotoCard({ url: 'downloads/sustainability_award/portrait_teaching.jpg', caption: '🏅 永貞國小課堂現場：說書聊書與不落一人的適性陪伴' })}
                </div>
              </div>
              <div class="sl-footer">
                <span>台灣永續能源研究基金會 (TAISE)｜2026 台灣傑出永續教育人物獎</span>
                <span>推薦單位：苗栗縣頭份市永貞國民小學（鍾瑞蓉 校長推薦）</span>
              </div>
            </div>
          </section>`, {
      section: '2026 官方人物專輯',
      title: '2026 台灣傑出永續教育人物獎｜人物專輯精要',
      summary: pf.lead || '',
      readingText: `${pf.awardTitle || '2026 台灣傑出永續教育人物獎'}\n${pf.name || '徐秉鴻'}（${pf.affiliation || ''}）\n\n${pf.lead || ''}\n\n${(pf.paragraphs || []).join('\n\n')}`,
      notes: '本頁濃縮 2026 台灣傑出永續教育人物獎官方人物專輯全文，完整呈現從教室多肉角、識字適性、學術發表到走讀學習地圖的動人歷程。',
      links: [
        { label: '📕 5,000 字永續成果報告 PDF', url: 'downloads/sustainability_award/03_附件三_永續教育成果報告_徐秉鴻_微調契合版.pdf' },
        { label: '📗 99 項佐證資料專冊 PDF', url: 'downloads/sustainability_award/04_推薦報名_佐證資料_徐秉鴻_百項佐證專冊.pdf' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="教學現場紀實" data-title="SDGs 校園實踐：班服、多肉溫室、剩食與高美濕地">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">FIELD EVIDENCE GALLERY</div>
                  <h2 class="sl-title">📸 永續行動實景畫廊：校園日常 × 戶外走讀 × 科普擴散</h2>
                  <p class="sl-sub">從 96 場雲端「永續 SDGs」活動相簿（866 檔）精選具代表性之教學現場影像</p>
                </div>
                <span class="sl-tag-pill">96 場相簿 · 866 檔紀實</span>
              </div>
              <div class="sl-gallery-3">
                ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image28.jpeg', caption: '🌵 多肉溫室照護、愛心市集義賣與客家電視台專題採訪' })}
                ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image31.jpeg', caption: '🌊 全班穿 SDGs 班服實地考察高美濕地與離岸風電' })}
                ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image78.jpeg', caption: '🚂 2025 臺灣科普環島列車（帶班導師：徐秉鴻｜統籌規劃：教學組長 駱儀芳老師與行政同仁協助）' })}
              </div>
              <div class="sl-footer">
                <span>對應專頁：special-sustainability.html（可點選 99 項編號佐證原圖）</span>
                <span>所有照片依原圖橫幅比例呈現，零裁切</span>
              </div>
            </div>
          </section>`, {
      section: '教學現場紀實',
      title: '永續行動實景畫廊：校園日常 × 戶外走讀 × 科普擴散',
      summary: '精選多肉溫室與客家電視台採訪、高美濕地考察與國科會科普環島列車實景。',
      readingText: '三張代表性現場紀實照片展現多肉生命教育、高美濕地生態綠能走讀與科普環島列車公眾推廣。',
      notes: '在獨立專頁 special-sustainability.html 中可進一步依 UN SDGs 17 項指標篩選全部 93 本相簿。',
      links: [{ label: '📸 瀏覽全部 96 場 SDGs 相簿', url: 'index.html#sustainability-showcase' }]
    });

    addSlide(`
          <section class="deck-slide" data-section="高雄社區共學服務" data-title="高雄大樹 × 旗山：農村再生、社區共學與文化共融">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">KAOHSIUNG COMMUNITY SERVICE · DASHU &amp; QISHAN</div>
                  <h2 class="sl-title">🌾 高雄大樹 × 旗山：農村再生、社區共學與文化共融</h2>
                  <p class="sl-sub">攜手高師大科環所、大樹三和瓦窯與旗山糖廠社區協會，推動農業循環創生、低碳食農與新原共融</p>
                </div>
                <span class="sl-tag-pill">🤝 佐證 2-06 · 2-07 · 2-08 · 2-11</span>
              </div>
              <div class="sl-story-gallery">
                <div class="sl-story-row cols-3">
                  <div class="sl-story-card">
                    <h4>🍃 大樹九曲堂・桑葉奇蹟創生</h4>
                    <p>與高師大團隊及三和瓦窯合作（110.08），推動「桑樹一身都是寶」全株利用，轉化修剪桑葉為桑葉茶、純露與植物染（SDG 9・12）。</p>
                  </div>
                  <div class="sl-story-card c2">
                    <h4>🍚 旗山糖廠・低碳食農共學</h4>
                    <p>走入旗山糖廠社區與思原生態農場（106–110年），結合香蕉與桑樹全株利用、友善農作與蚯蚓堆肥，帶領民眾從產地餐桌減碳（SDG 2・12）。</p>
                  </div>
                  <div class="sl-story-card c3">
                    <h4>🌿 旗山長照站・新原環境共融</h4>
                    <p>於旗山糖廠社區發展協會 C 級巷弄長照站辦理新住民環境教育（110.05），以民族植物與飲食文化融合「新」「原」視野（SDG 10・11）。</p>
                  </div>
                </div>
                <div class="sl-gallery-3">
                  ${renderPhotoCard({ url: 'downloads/sdgs_gallery/01_環境生態與永續校園/2021年8月27日-桑葉奇蹟再現風華活動/2021年8月27日-4-桑葉奇蹟再現風華活動.jpg', caption: '🍃 高雄大樹三和瓦窯：桑葉奇蹟社區共學合影' }, { objectPosition: 'center 30%' })}
                  ${renderPhotoCard({ url: 'downloads/sdgs_gallery/01_環境生態與永續校園/2021年10月4日-在地農食ㄟ滋味-旗山糖廠社區共學/2021年10月4日-1-在地農食ㄟ滋味-旗山糖廠社區共學.jpg', caption: '🤝 旗山糖廠社區共學：現場服務報到與食農導覽' }, { objectPosition: 'center 25%' })}
                  ${renderPhotoCard({ url: 'downloads/sdgs_gallery/01_環境生態與永續校園/2021年5月2日-新住民環境教育課程-新原視野融合/2021年5月2日-1-新住民環境教育課程-新原視野融合.jpg', caption: '🌿 旗山長照站新住民環教：陪伴體驗民族植物' }, { objectPosition: 'center 25%' })}
                </div>
              </div>
              <div class="sl-footer">
                <span>合作單位：國立高雄師範大學科環所 × 大樹三和瓦窯 × 旗山糖廠社區發展協會</span>
                <span>對應 UN SDGs：SDG 2 · SDG 4 · SDG 9 · SDG 10 · SDG 11 · SDG 12</span>
              </div>
            </div>
          </section>`, {
      section: '高雄社區共學服務',
      title: '高雄大樹 × 旗山：農村再生、社區共學與文化共融',
      summary: '深入高雄大樹九曲堂三和瓦窯與旗山糖廠社區、長照站及思原生態農場，推動桑葉高值循環、低碳食農與新原共融環境教育。',
      readingText: '於高師大科環所深造期間，長期投入高雄在地社區共學與農村再生服務：\n\n1. 高雄大樹區九曲堂（110年8月・佐證 2-06）：攜手三和瓦窯與高師大團隊推動「桑葉奇蹟再現風華」，以「桑樹一身都是寶」全株利用概念，將傳統蠶桑修剪廢棄桑葉轉化為桑葉茶烘焙、純露萃取與天然植物染，帶動親子與社區認識循環經濟與在地風土。\n\n2. 高雄旗山區糖廠社區與思原農場（106–110年・佐證 2-07、2-08）：與旗山糖廠社區發展協會及蔡執仲老師團隊合辦「在地農食ㄟ滋味」共學遊程，推動香蕉與桑樹全株利用、低碳節氣料理與食材碳足跡覺察；並走入旗山思原友善生態農場考察魚菜共生、自然農法與蚯蚓生物堆肥。\n\n3. 旗山長照站新原多元共融（110年5月・佐證 2-11）：深入旗山糖廠社區發展協會 C 級巷弄長照站辦理「新住民環境教育課程—新原視野融合」，透過民族植物採集、香草研磨與餐桌文化對話，促進文化平權與世代共好。',
      notes: '這段深耕高雄大樹與旗山社區的共學服務經驗，讓我真正理解永續教育不只存在於校園教室，更能走入農村、瓦窯與社區長照站，與在地居民共同創造土地價值。',
      links: [
        { label: '🌍 專頁檢視【佐證 2-06～2-11】', url: 'special-sustainability.html#ev-card-2-06' },
        { label: '📸 瀏覽 96 場 SDGs 活動相簿', url: 'special-sustainability.html#sdgs-93-albums' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="高雄茄萣濕地環教" data-title="高雄茄萣濕地踏查：里山與里海的生態對話與推廣">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">KAOHSIUNG WETLAND EDUCATION · QIEDING SATOYAMA &amp; SATOUMI</div>
                  <h2 class="sl-title">🦅 高雄茄萣濕地踏查：里山與里海的生態對話與推廣</h2>
                  <p class="sl-sub">攜手高師大科環所與高雄市茄萣觀光發展協會（濕地鳥會），融合 STSE 跨領域導覽、望遠鏡賞鳥與濕地保育推廣</p>
                </div>
                <span class="sl-tag-pill">🌊 佐證 2-04 · 110.05 茄萣濕地</span>
              </div>
              <div class="sl-story-gallery">
                <div class="sl-story-row cols-3">
                  <div class="sl-story-card">
                    <h4>🔭 候鳥棲地踏查與流域共學</h4>
                    <p>帶領學童實地走入高雄茄萣濕地堤岸，以望遠鏡觀察成群候鳥與水陸生態，體認「從山林到海洋」的流域生命共同體（SDG 14・15）。</p>
                  </div>
                  <div class="sl-story-card c3">
                    <h4>🔬 STSE 跨域濕地環教課程</h4>
                    <p>於濕地展示區融合社會、科學、科技與環境（STSE）四領域，透過濕地淨水圖解、導覽解說與環境資源創作，深化保育素養（SDG 4）。</p>
                  </div>
                  <div class="sl-story-card c2">
                    <h4>🌱 守護濕地與人境共生行動</h4>
                    <p>結合在地濕地鳥會與觀光發展協會推動公眾環教，讓學童看見濕地涵養水源、防洪減碳的實質成果，理解人與自然息息相關（SDG 13・17）。</p>
                  </div>
                </div>
                <div class="sl-gallery-3">
                  ${renderPhotoCard({ url: 'downloads/sdgs_gallery/01_環境生態與永續校園/2021年5月7日-里山與里海的生態對話/2021年5月7日-2-里山與里海的生態對話.jpg', caption: '📚 茄萣濕地環教課堂：解析濕地生態與淨水功能' }, { objectPosition: 'center 35%' })}
                  ${renderPhotoCard({ url: 'downloads/sdgs_gallery/01_環境生態與永續校園/2021年5月7日-里山與里海的生態對話/2021年5月7日-3-里山與里海的生態對話.jpg', caption: '🔭 濕地堤岸實地踏查：舉起望遠鏡觀察候鳥棲地' }, { objectPosition: 'center 42%' })}
                  ${renderPhotoCard({ url: 'downloads/sdgs_gallery/01_環境生態與永續校園/2021年5月7日-里山與里海的生態對話/2021年5月7日-5-里山與里海的生態對話.jpg', caption: '🌊 茄萣濕地展示區合影：高師大 × 在地鳥會共推環教' }, { objectPosition: 'center 45%' })}
                </div>
              </div>
              <div class="sl-footer">
                <span>辦理單位：國立高雄師範大學科環所 × 高雄市茄萣觀光發展協會／濕地鳥會（110年5月）</span>
                <span>對應 UN SDGs：SDG 4 · SDG 13 · SDG 14 · SDG 15 · SDG 17</span>
              </div>
            </div>
          </section>`, {
      section: '高雄茄萣濕地環教',
      title: '高雄茄萣濕地踏查：里山與里海的生態對話與推廣',
      summary: '以聯合國里山倡議為核心，攜手高師大科環所與茄萣濕地鳥會帶領學童進行濕地踏查、望遠鏡賞鳥、水質與 STSE 環境教育推廣。',
      readingText: '以聯合國「里山倡議（Satoyama Initiative）」與「里海共生」為核心理念，於 110 年 5 月攜手國立高雄師範大學科學教育暨環境教育研究所與高雄市茄萣觀光發展協會（茄萣濕地鳥會），帶領學童實地踏查高雄茄萣濕地：\n\n• 室內濕地環教推廣：透過濕地生態結構圖解與互動講解，認識濕地如何涵養水源、過濾淨水、減緩氣候變遷並孕育豐富魚類與底棲生物。\n• 戶外堤岸候鳥踏查：協助學童分組報到與安全引導，實際拿起望遠鏡觀察飛越千山萬水前來度冬與棲息的候鳥群，開拓孩子的自然視野。\n• STSE 跨域素養落地：融合社會（Society）、科學（Science）、科技（Technology）與環境（Environment）四大領域，結合導覽與環境資源創作，讓孩子深刻體認「從山林到海洋」的流域生命共同體，進而化為日後在苗栗高美濕地走讀與校園永續教育的深厚養分。',
      notes: '茄萣濕地「里山與里海的生態對話」是我取得環境教育人員認證前後極具代表性的公眾環教實踐，也將這份流域生態關懷延續至今日的國小永續課程中。',
      links: [
        { label: '🌍 專頁檢視【佐證 2-04】', url: 'special-sustainability.html#ev-card-2-04' },
        { label: '📗 99 項官方佐證專冊 PDF', url: 'downloads/sustainability_award/04_推薦報名_佐證資料_徐秉鴻_百項佐證專冊.pdf' }
      ]
    });
  } else if (feat.id === 'science') {
    addSlide(`
          <section class="deck-slide" data-section="全國科學探究獲獎實證" data-title="全國科學探究競賽雙料金獎（2022／2025）＆ 2026 教師組銅獎">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow gold">NATIONAL SCIENCE INQUIRY AWARDS</div>
                  <h2 class="sl-title">🏆 全國科學探究競賽：雙料全國冠軍 ＆ 2026 教師組銅獎</h2>
                  <p class="sl-sub">橫跨國中指導、大專社會組指導與教師組親身參賽，三度站上全國前三名頒獎舞台</p>
                </div>
                <span class="sl-tag-pill">🥇 雙金 ＋ 🥉 教師組銅獎</span>
              </div>
              <div class="sl-grid-3">
                ${renderPhotoCard({ url: 'downloads/attachments/3675136571_國教署－【2022全國科學探究競賽】－指導普門中學團隊全國第一.jpg', caption: '🥇 2022 全國第一名｜香蕉假莖探究（指導普門中學奪金獎）' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/3675132377_國教署－【2025全國科學探究競賽】－指導大專社會組全國第一.png', caption: '🥇 2025 全國第一名｜火鍋防溢熱對流探究（大專社會組金獎）' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/3954197891_國教署－【2026全國科學探究競賽】－教師組全國第三.png', caption: '🥉 2026 教師組全國第三（銅獎）｜多肉 STREAM 校本探究' }, { forceContain: true })}
              </div>
              <div class="sl-footer">
                <span>教育部國民及學前教育署指導 · 全國科學探究競賽－這樣教我就懂</span>
                <span>同步指導國小組《竹節蟲黃二的生命奇蹟》入選全國手繪探究</span>
              </div>
            </div>
          </section>`, {
      section: '全國科學探究獲獎實證',
      title: '全國科學探究競賽：雙料全國冠軍 ＆ 2026 教師組銅獎',
      summary: '並列展示 2022 國中組全國第一、2025 大專社會組全國第一與 2026 教師組全國第三官方獎狀。',
      readingText: '2022 年指導普門中學以香蕉假莖環保材料奪全國第一名；2025 年指導大專社會組探究火鍋防溢奪全國第一名；2026 年與團隊親身參賽榮獲教師組全國第三名（銅獎）。',
      notes: '三張官方國教署獎狀皆完整無裁切呈現，印證跨學段科學探究指導與自身實作力。',
      links: [
        { label: '📄 【手繪】科學探究競賽-國小組.pdf', url: 'downloads/attachments/【手繪】科學探究競賽-國小組.pdf' },
        { label: '📄 2026 教師組決賽簡報 PDF', url: 'downloads/attachments/【決賽】T0011_「嚐」試多「肉」的「常樂」之道—STREAM議題融入校本課程之探究.pdf' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="TSSCI 期刊學術高峰" data-title="論文雙篇獲刊 TSSCI 第一級《科學教育學刊》33(1)、34(3)">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow">TSSCI TIER-1 JOURNAL · DUAL PUBLICATIONS</div>
                  <h2 class="sl-title">📚 論文雙篇獲刊 TSSCI 第一級《科學教育學刊》</h2>
                  <p class="sl-sub">從 2024 碩士論文到 2025 第一作者 33(1)、2026 最新獲刊 34(3)，立下「教師即研究者」典範</p>
                </div>
                <span class="sl-tag-pill">CJSE 33(1) ＆ 34(3)</span>
              </div>
              <div class="sl-dark-split">
                <div class="sl-dark-panel">
                  <div class="sl-paper-item">
                    <span class="tag">TSSCI 第一級 · 2026 正式獲刊 · VOL. 34, NO. 3 (2026)</span>
                    <h4>〈STEM專題導向探究教學情境中教師專業成長轉化歷程之研究〉</h4>
                    <p><strong>蔡執仲*、徐秉鴻</strong>（2026）｜《科學教育學刊》（<em>CJSE</em>），34(3)｜同步刊出英文研究簡報 <em>CJSE Research Briefs</em></p>
                  </div>
                  <div class="sl-paper-item blue">
                    <span class="tag">TSSCI 第一級 · 第一作者 · VOL. 33, NO. 1 (2025.03)</span>
                    <h4>〈探討結合STEM議題的5E探究教學模式在設計國中探究與實作課程之研究〉</h4>
                    <p><strong>徐秉鴻、蔡執仲*</strong>（2025）（第一作者）｜《科學教育學刊》，33(1)，39–78｜DOI: 10.6173/CJSE.202503_33(1).0002</p>
                  </div>
                  <div class="sl-paper-item purple">
                    <span class="tag">碩士學位論文 · 2024.06 · 佐證 1-03</span>
                    <h4>〈發展STEM議題融入科學探究專題課程之教學實踐研究〉</h4>
                    <p><strong>徐秉鴻</strong>（指導教授：蔡執仲博士）｜國立高雄師範大學科學教育暨環境教育研究所</p>
                  </div>
                </div>
                <div class="sl-takeaways-stack">
                  <div class="sl-takeaway-card">
                    <h4>🔍 33(1) 5E × STEM 課程鷹架</h4>
                    <p>驗證結合真實生活議題與 5E 探究模式之國中探究與實作課程設計，完整發表 40 頁實證研究。</p>
                  </div>
                  <div class="sl-takeaway-card teal">
                    <h4>⚡ 34(3) 非線性專業成長轉化</h4>
                    <p>以 Clarke &amp; Hollingsworth (2002) 模式揭示學生抗拒如何成為反思契機，促成情境化教學轉化。</p>
                  </div>
                  <div class="sl-takeaway-card coral">
                    <h4>🌱 理論回饋教學現場</h4>
                    <p>讓第一線國小／國中探究課堂成為學術驗證場域，持續將實證模型轉化為可複製的教學策略。</p>
                  </div>
                </div>
              </div>
              <div class="sl-footer">
                <span>中華民國科學教育學會 (ASET) · ISSN 1027-507X / 2959-779X</span>
                <span>點擊下方按鈕可檢視 33(1) DOI 與 34(3) 英文簡報</span>
              </div>
            </div>
          </section>`, {
      section: 'TSSCI 期刊學術高峰',
      title: '論文雙篇獲刊 TSSCI 第一級《科學教育學刊》',
      summary: '完整列出《科學教育學刊》34(3)、33(1) 與高師大碩士學位論文三篇學術成果與核心發現。',
      readingText: '1. 蔡執仲*、徐秉鴻(2026)〈STEM專題導向探究教學情境中教師專業成長轉化歷程之研究〉，《科學教育學刊》，34(3)。\n2. 徐秉鴻、蔡執仲*(2025)〈探討結合STEM議題的5E探究教學模式在設計國中探究與實作課程之研究〉，《科學教育學刊》，33(1)，39-78。\n3. 徐秉鴻(2024)《發展STEM議題融入科學探究專題課程之教學實踐研究》碩士論文。',
      notes: '本頁呈現從碩論到兩篇 TSSCI 第一級核心期刊的完整研究脈絡。',
      links: [
        { label: '🔗 查看 33(1) DOI 論文 ↗', url: 'https://doi.org/10.6173/CJSE.202503_33(1).0002' },
        { label: '📕 34(3) 英文研究簡報 PDF', url: 'downloads/attachments/4100000012_CJSE_Research_Brief_34_3_2026.pdf' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="TSSCI 期刊學術高峰" data-title="《科學教育學刊》Vol. 34(3) 官方刊登證明與 3 頁英文簡報">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">CJSE VOL. 34 NO. 3 (2026) · OFFICIAL EXHIBITION</div>
                  <h2 class="sl-title">📜 34(3) 官方中英文刊登證明 ＆ CJSE Research Briefs</h2>
                  <p class="sl-sub">完整展示總編輯楊芳瑩簽發之正式刊登證明書與官方英文研究簡報全三頁</p>
                </div>
                <span class="sl-tag-pill">2026.10.06 官方認證</span>
              </div>
              <div class="sl-grid-4">
                ${renderPhotoCard({ url: 'downloads/attachments/3980000001_科學教育學刊_刊登證明_蔡執仲_徐秉鴻_STEM專題導向探究教學情境中教師專業成長轉化歷程之研究.jpg', caption: '📜 中英文官方刊登證明（2026.10.06）' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/4100000012_CJSE_Research_Brief_34_3_p1.jpg', caption: '📄 Briefs P.1｜Overview & Key Points' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/4100000012_CJSE_Research_Brief_34_3_p2.jpg', caption: '📄 Briefs P.2｜Findings & 互動模型圖' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/4100000012_CJSE_Research_Brief_34_3_p3.jpg', caption: '📄 Briefs P.3｜Takeaways & 師培啟示' }, { forceContain: true })}
              </div>
              <div class="sl-footer">
                <span>Chih-Chung Tsai* &amp; Bing-Hong Xu (2026), Contemporary Journal of Science Education</span>
                <span>下方資源列可直接開啟高解析 3 頁 PDF 原件</span>
              </div>
            </div>
          </section>`, {
      section: 'TSSCI 期刊學術高峰',
      title: '34(3) 官方中英文刊登證明 ＆ CJSE Research Briefs',
      summary: '四欄並列呈現官方刊登證明與 CJSE Research Briefs 第 1–3 頁完整圖檔。',
      readingText: '本頁展出 2026.10.06 ASET 核發之中英文官方刊登證明書與 CJSE Research Briefs Vol. 34, No. 3 全三頁英文摘要與互動成長模型圖。',
      notes: '簡報時可直接請評審或觀眾點擊下方連結開啟 3 頁英文簡報 PDF 原件細讀模型圖。',
      links: [
        { label: '📕 3 頁英文研究簡報 PDF', url: 'downloads/attachments/4100000012_CJSE_Research_Brief_34_3_2026.pdf' },
        { label: '📜 官方刊登證明 PDF', url: 'downloads/attachments/3980000001_科學教育學刊_刊登證明_蔡執仲_徐秉鴻_STEM專題導向探究教學情境中教師專業成長轉化歷程之研究.pdf' }
      ]
    });
  } else if (feat.id === 'learning_map') {
    addSlide(`
          <section class="deck-slide" data-section="永續學習地圖全景" data-title="永貞六甲多元智能 × SDGs 永續學習地圖（內頁全景）">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">PANORAMIC LEARNING MAP · INNER SPREAD</div>
                  <h2 class="sl-title">🗺️ 永貞六甲多元智能 × SDGs 永續學習地圖（內頁全景）</h2>
                  <p class="sl-sub">完整統整 17 位孩子的語文、數理、視覺、動覺、人際、音樂、內省與自然八大智能綻放成果</p>
                </div>
                <span class="sl-tag-pill">1 位導師 × 17 位孩子共創</span>
              </div>
              <div class="sl-feature-single-photo">
                ${renderPhotoCard({ url: 'downloads/feature_photos/sdgs_learning_map_inner.jpg', caption: '🗺️ 三大軸線全景：創新思維與智慧領航 ｜ 熱血競技與團隊協行 ｜ 內在涵養與永續共榮' }, { forceContain: true, capLen: 64 })}
              </div>
              <div class="sl-footer">
                <span>對應 PDF：YES601-永貞六甲多元智能×SDGs永續學習地圖.pdf</span>
                <span>滿版高解析呈現，不裁切任何一位孩子的姓名與榮譽紀錄</span>
              </div>
            </div>
          </section>`, {
      section: '永續學習地圖全景',
      title: '永貞六甲多元智能 × SDGs 永續學習地圖（內頁全景）',
      summary: '滿版展示永貞六甲八大智能 × UN SDGs 學習地圖折頁內頁全貌。',
      readingText: '本頁以滿版呈現永貞國小六年甲班全班 17 位孩子兩年累積的八大多元智能與 UN SDGs 實踐總覽，涵蓋語文、數理、視覺、動覺、人際、音樂、內省與自然八大面向。',
      notes: '這張全景學習地圖確保班上每一位孩子的名字與閃光點都被溫柔記錄下來，實踐「不落一人」的教育信念。',
      links: [
        { label: '📕 開啟學習地圖定稿 PDF', url: 'downloads/attachments/YES601-永貞六甲多元智能×SDGs永續學習地圖.pdf' },
        { label: '🗺️ 開啟獨立專頁 ↗', url: 'special-learning_map.html' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="永續學習地圖全景" data-title="學習地圖外頁封面與全班身穿 SDGs 戰袍草坪大合影">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow">OUTER SPREAD &amp; CLASS PORTRAIT</div>
                  <h2 class="sl-title">築夢踏實，夢想起飛｜地圖外頁 ＆ 運動會草坪大合影</h2>
                  <p class="sl-sub">右臂印有聯合國 SDGs 輪環的專屬戰袍，陪著六甲孩子奪下校慶拔河與趣味競賽雙冠軍</p>
                </div>
                <span class="sl-tag-pill">🏆 校慶拔河・趣味雙冠軍</span>
              </div>
              <div class="sl-gallery-2">
                ${renderPhotoCard({ url: 'downloads/feature_photos/sdgs_learning_map_outer.jpg', caption: '📘 學習地圖外頁全景：築夢踏實封面、班級亮點、導師簡歷與班級共榮' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/stream_sports_day_lawn_group.jpg', caption: '🌱 永貞六甲運動會草坪師生大合影：全班身穿專屬 SDGs 班服榮耀綻放' })}
              </div>
              <div class="sl-footer">
                <span>同步典藏雙頁印刷原檔：YES601三折頁-永貞六甲多元智能×SDGs永續學習地圖.pdf</span>
                <span>動靜皆宜、全人展能的永貞六甲</span>
              </div>
            </div>
          </section>`, {
      section: '永續學習地圖全景',
      title: '築夢踏實，夢想起飛｜地圖外頁 ＆ 運動會草坪大合影',
      summary: '並列呈現學習地圖折頁外頁全貌與永貞六甲運動會草坪 SDGs 戰袍大合影。',
      readingText: '外頁彙整班級五大亮點與班級共榮理念；右側為全班 17 位學童身穿專屬 SDGs 班服於運動會草坪留下的燦爛合影。',
      notes: '透過「學習地圖印刷折頁」讓家長與孩子能在畢業前夕珍藏兩年點滴。',
      links: [{ label: '📄 三折頁印刷原檔 PDF', url: 'downloads/attachments/YES601三折頁-永貞六甲多元智能×SDGs永續學習地圖.pdf' }]
    });

    addSlide(`
          <section class="deck-slide" data-section="六甲多元實景" data-title="拔河奪冠、課堂說書與國科會科普環島列車實景">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow gold">CLASSROOM &amp; FIELD MOMENTS</div>
                  <h2 class="sl-title">📸 六甲成長紀實：課堂說書 × 拔河奮戰 × 科普列車</h2>
                  <p class="sl-sub">從教室裡的深度討論、運動場上的齊心拔河，到走出校門參與全國科普盛會</p>
                </div>
                <span class="sl-tag-pill">🌟 全人綻放實況</span>
              </div>
              <div class="sl-gallery-3">
                ${renderPhotoCard({ url: 'downloads/sustainability_award/portrait_teaching.jpg', caption: '📖 永貞六甲教室實況：班級說書與自主閱讀交流' })}
                ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image27.jpeg', caption: '🏆 全班身著 SDGs 班服齊心拼戰勇奪校慶拔河冠軍' })}
                ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image78.jpeg', caption: '🚂 2025 臺灣科普環島列車（帶班導師：徐秉鴻｜統籌規劃：教學組長 駱儀芳老師與行政同仁協助）' })}
              </div>
              <div class="sl-footer">
                <span>對應專頁：special-learning_map.html</span>
                <span>讓每一位孩子在自己的舞台上綻放光芒</span>
              </div>
            </div>
          </section>`, {
      section: '六甲多元實景',
      title: '六甲成長紀實：課堂說書 × 拔河奮戰 × 科普列車',
      summary: '三張橫幅實景呈現教室說書、拔河奪冠與科普環島列車實況。',
      readingText: '三幅橫幅紀實完整記錄六甲孩子在語文說書、團隊體育與科學探究三大領域的真實投入。',
      notes: '每一張照片皆採橫幅完整比例，確保團隊凝聚力完整傳遞。',
      links: [{ label: '🗺️ 開啟獨立專頁 ↗', url: 'special-learning_map.html' }]
    });
  } else if (feat.id === 'succulent') {
    addSlide(`
          <section class="deck-slide" data-section="多肉課程現場實景" data-title="多肉溫室照護、教室探究與 115 生命教育教案優等獎狀">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow coral">SUCCULENT SEL · FIELD &amp; AWARD</div>
                  <h2 class="sl-title">🌵 以植為鏡：多肉溫室實景 × 生命教育教案優等</h2>
                </div>
                <span class="sl-tag-pill">🏆 115 生命教育優等 · 科探教師組銅獎</span>
              </div>
              <div class="sl-combo-poster">
                <div class="sl-combo-left">
                  <div class="sl-bullet-panel compact">
                    <div class="sl-quote-callout">
                      借鏡多肉植物在乾旱逆境中「儲水保命」的韌性，化為學童面對挫折的 SEL 情緒調節力。
                    </div>
                    <ul class="sl-list">
                      <li><strong>科學探究 × 情緒覺察：</strong>以《「嚐」試多「肉」的「常樂」之道》勇奪 2026 全國科學探究競賽教師組全國第三名（銅獎）。</li>
                      <li><strong>教案首獎 × 生命教育優等：</strong>榮獲苗栗縣跨領域教案首獎與 115 年度生命教育教案【優等】（《知足常樂畫室》）。</li>
                      <li><strong>公益義賣 × 客家電視台專訪：</strong>孩子彩繪包裝多肉盆栽於校慶義賣捐助弱勢，溫暖事蹟獲客家電視台報導。</li>
                    </ul>
                  </div>
                  <div class="sl-landscape-single">
                    ${renderPhotoCard({ url: 'downloads/sustainability_award/evidence_imgs/image28.jpeg', caption: '🌵 學童穿著 SDGs 班服細心照護多肉溫室並獲客家電視台專題採訪' })}
                  </div>
                </div>
                <div class="sl-combo-right">
                  ${renderPhotoCard({ url: 'downloads/attachments/4100000005_115生命教育融入課程教案_優等獎狀.jpg', caption: '🏅 115 苗栗縣生命教育教案【優等】獎狀' }, { forceContain: true })}
                </div>
              </div>
              <div class="sl-footer">
                <span>對應專頁：special-succulent.html</span>
                <span>實踐 UN SDGs：SDG 3 健康與福祉 · SDG 4 優質教育 · SDG 12 責任消費</span>
              </div>
            </div>
          </section>`, {
      section: '多肉課程現場實景',
      title: '以植為鏡：多肉溫室實景 × 生命教育教案優等',
      summary: '左方展現多肉溫室客家電視台採訪全貌，右方完整展示 115 生命教育教案優等獎狀。',
      readingText: '透過「以植為鏡、以智辨真、以藝養韌、以行傳愛」四階段 SEL 模組，榮獲 2026 全國科學探究競賽教師組銅獎、苗栗縣跨領域教案首獎與 115 生命教育教案優等。',
      notes: '此版面將橫幅溫室採訪照與直式官方獎狀分別安排於最佳比例框中，視覺清晰零裁切。',
      links: [
        { label: '📄 2026 教師組決賽簡報 PDF', url: 'downloads/attachments/【決賽】T0011_「嚐」試多「肉」的「常樂」之道—STREAM議題融入校本課程之探究.pdf' },
        { label: '📄 115 生命教育教案優等 PDF', url: 'downloads/attachments/4100000007_115生命教育教案優等_美感轉譯的知足常樂畫室.pdf' }
      ]
    });

    const sucGallery = validPhotos.filter(ph => /succulent_classroom|stem_activity|classroom_inquiry/.test(ph.url)).slice(0, 3);
    addSlide(`
          <section class="deck-slide" data-section="課堂實作與跨域尋儒" data-title="多肉植療課堂實作、STEM 探究與小組合作現場">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">CLASSROOM PRACTICE GALLERY</div>
                  <h2 class="sl-title">📸 多肉植療課堂實作 × STREAM 探究活動紀實</h2>
                  <p class="sl-sub">從觀察多肉葉片保水構造、動手組盆彩繪到小組分享情緒小卡，完整記錄課堂溫度</p>
                </div>
                <span class="sl-tag-pill">16 節校本特色課程</span>
              </div>
              <div class="sl-gallery-3">
                ${sucGallery.map(ph => renderPhotoCard(ph)).join('')}
              </div>
              <div class="sl-footer">
                <span>同步典藏：苗栗縣跨領域首獎教案與全國科探教師組決賽簡報</span>
                <span>對應專頁：special-succulent.html</span>
              </div>
            </div>
          </section>`, {
      section: '課堂實作與跨域尋儒',
      title: '多肉植療課堂實作 × STREAM 探究活動紀實',
      summary: '展示教室多肉實作、STEM 體驗與小組討論三張橫幅實景。',
      readingText: sucGallery.map(ph => ph.caption).join('\n'),
      notes: '課堂實作照呈現孩子專注動手與彼此合作的溫馨互動，體現「以藝養韌、以行傳愛」。',
      links: [{ label: '🌵 開啟多肉植療獨立專頁 ↗', url: 'special-succulent.html' }]
    });
  } else if (feat.id === 'aesthetic') {
    addSlide(`
          <section class="deck-slide" data-section="美感成果與海報特寫" data-title="幾何光影畢業展、草地謝爾賓斯基四面體與《織竹嘗樂》海報">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow purple">AESTHETIC BENCHMARK SHOWCASE</div>
                  <h2 class="sl-title">🎨 《美數．數美》成果展 ×《織竹嘗樂》標竿海報</h2>
                </div>
                <span class="sl-tag-pill">🏅 教育部 115 標竿學校</span>
              </div>
              <div class="sl-combo-poster">
                <div class="sl-combo-left">
                  <div class="sl-bullet-panel compact">
                    <ul class="sl-list">
                      <li><strong>幾何結構遇見光影藝術：</strong>從斐波那契黃金比例、蒙德里安構圖到謝爾賓斯基正四面體夜燈，讓抽象數學成為可觸摸的美感作品。</li>
                      <li><strong>數位學習歷程與專文發表：</strong>獲選 2026 自主學習節研討會海報發表，並錄取全國教師專業發展電子報專文。</li>
                      <li><strong>115 深化《織竹嘗樂》：</strong>串聯頭份在地竹藝與「子竹嚐肉」校本課程，引領永貞國小獲選 115 學年度標竿學校。</li>
                    </ul>
                  </div>
                  <div class="sl-landscape-pair">
                    ${renderPhotoCard({ url: 'downloads/feature_photos/aesthetic_exhibition_showcase_group.jpg', caption: '🖼️ 跨領域美感成果展：師生與多面體光影作品全景' })}
                    ${renderPhotoCard({ url: 'downloads/feature_photos/aesthetic_lawn_tetrahedron.jpg', caption: '🔺 校園草地謝爾賓斯基四面體幾何夜燈大合影' })}
                  </div>
                </div>
                <div class="sl-combo-right">
                  ${renderPhotoCard({ url: 'downloads/attachments/4100000024_115跨領域美感_織竹嘗樂跨域實踐海報.jpg', caption: '📜 115 跨領域美感《織竹嘗樂》海報' }, { forceContain: true })}
                </div>
              </div>
              <div class="sl-footer">
                <span>對應專頁：special-aesthetic.html｜附件：📄2026畢業成果展.pdf</span>
                <span>327 件原創作品 · 17 部紀實影音</span>
              </div>
            </div>
          </section>`, {
      section: '美感成果與海報特寫',
      title: '《美數．數美》成果展 ×《織竹嘗樂》標竿海報',
      summary: '左方展現畢業展全景與草地四面體合照，右方全高呈現 115 織竹嘗樂海報。',
      readingText: '本頁結合《美數．數美》畢業成果展全體師生光影作品合影、草地謝爾賓斯基四面體發表，以及 115 跨領域美感標竿學校《織竹嘗樂》海報。',
      notes: '採用左橫照＋右直海報黃金比例配置，師生臉孔與海報字樣皆清晰無裁切。',
      links: [
        { label: '📄2026畢業成果展.pdf', url: 'downloads/attachments/【NoBGM成果】2026畢業成果展.pdf' },
        { label: '📰 電子報錄取專文 PDF', url: 'downloads/attachments/4100000017_2026教師專業發展電子報錄取專文_美數數美跨領域美感.pdf' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="課堂實作與大師共學" data-title="草地成果布條發表、清大羅仕龍教授共學與學生自畫像互評">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow">INQUIRY &amp; MENTORSHIP GALLERY</div>
                  <h2 class="sl-title">📸 學生美感創作、口語說課與清華大學大師共學實況</h2>
                  <p class="sl-sub">真實捕捉學生色彩覺察、立體構築、向羅仕龍教授自信導覽與草地成果展開的動人時刻</p>
                </div>
                <span class="sl-tag-pill">🧑‍🏫 大師入班 × 學生策展</span>
              </div>
              <div class="sl-gallery-3">
                ${renderPhotoCard({ url: 'downloads/feature_photos/aesthetic_lawn_banner.jpg', caption: '🌿 永貞六甲於校園草地展開跨領域美感學習歷程布條大合影' })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/aesthetic_learn_114_2_10_expert_interaction_feedback.jpg', caption: '🧑‍🏫 清華大學羅仕龍教授聆聽學生美感導覽與專業回饋' })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/aesthetic_process_10.png', caption: '🎨 學生口語解說自畫像幾何創作理念與同儕互評對話' })}
              </div>
              <div class="sl-footer">
                <span>另有 114-1 與 114-2 創課方案 4.2 完整官方 PDF 教案可供下載</span>
                <span>對應專區簡報：slides-pillar-aesthetic.html</span>
              </div>
            </div>
          </section>`, {
      section: '課堂實作與大師共學',
      title: '學生美感創作、口語說課與清華大學大師共學實況',
      summary: '展示草地布條大合影、清大羅仕龍教授共學對話與學生口語自畫像解說。',
      readingText: '透過草地成果布條展開、清大羅仕龍教授入班交流與班級口語互評，讓美感教育成為孩子展現自信的舞台。',
      notes: '這三張橫幅照片展現了跨領域美感課程從教室內延伸到校園草地與專家對話的立體層次。',
      links: [{ label: '🎨 開啟獨立專頁 ↗', url: 'special-aesthetic.html' }]
    });
  } else if (feat.id === 'reading') {
    addSlide(`
          <section class="deck-slide" data-section="115-1 圖書館主題策展" data-title="「書中自有祕密基地」主題書展、命名挑戰賽與三關卡學習單">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">115-1 LIBRARY CURATION · THREE-PIECE SET</div>
                  <h2 class="sl-title">🏛️ 永貞 40 周年「書中自有祕密基地」書展與命名學習單</h2>
                  <p class="sl-sub">以分齡書單激發想像、透過三關卡空間彩蛋學習單，讓全校師生共創永貞新圖書館名字</p>
                </div>
                <span class="sl-tag-pill">📖 115 增置閱推策展</span>
              </div>
              <div class="sl-grid-3">
                ${renderPhotoCard({ url: 'downloads/attachments/4100000020_115_1_書中自有祕密基地_主題書展海報.jpg', caption: '📚 115-1「書中自有祕密基地」主題書展海報' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/4100000021_115_1_書中自有祕密基地_圖書館命名挑戰賽海報.jpg', caption: '✨ 新圖書館命名挑戰賽全校企劃海報' }, { forceContain: true })}
                ${renderPhotoCard({ url: 'downloads/attachments/4100000025_115_1_書中自有祕密基地_命名挑戰賽學習單.jpg', caption: '📝「永貞新空間・命名挑戰賽」三關卡學習單' }, { forceContain: true })}
              </div>
              <div class="sl-footer">
                <span>同步開放下載：五年級《入侵的紅火蟻》、六年級《失控的野火》與 40 周年策展指南 PDF</span>
                <span>對應專頁：special-reading.html</span>
              </div>
            </div>
          </section>`, {
      section: '115-1 圖書館主題策展',
      title: '永貞 40 周年「書中自有祕密基地」書展與命名學習單',
      summary: '展示 115-1 主題書展海報、命名挑戰賽企劃海報與三關卡學生學習單。',
      readingText: '本頁成套展示 115-1 新圖書館策展三幅視覺：分齡主題書展海報、全校命名挑戰賽企劃海報，以及包含空間彩蛋揭密與命名理念書寫的三關卡學習單。',
      notes: '透過「書展閱讀 → 學習單探索 → 全校投票命名」，把圖書館改建變成全校共同參與的閱讀慶典。',
      links: [
        { label: '📘 40 周年書展策展指南 PDF', url: 'downloads/attachments/4100000023_115_1_永貞40周年校慶閱讀書展策展指南.pdf' },
        { label: '📄 五年級《紅火蟻》學習單', url: 'downloads/attachments/4100000018_115閱讀推動學習單_五年級_入侵的紅火蟻.pdf' },
        { label: '📄 六年級《野火》學習單', url: 'downloads/attachments/4100000019_115閱讀推動學習單_六年級_失控的野火.pdf' }
      ]
    });

    addSlide(`
          <section class="deck-slide" data-section="MSSR 現場與學術認證" data-title="高師大 PAIR 指導、MSSR 晨讀聊書與 2026 PAIR 發表證書">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow gold">MSSR PRACTICE &amp; PAIR RESEARCH</div>
                  <h2 class="sl-title">🌅 MSSR 身教晨讀 × 明日說書人 × 2026 PAIR 發表證書</h2>
                </div>
                <span class="sl-tag-pill">🏆 2026 明日閱讀典範學校</span>
              </div>
              <div class="sl-combo-poster">
                <div class="sl-combo-left">
                  <div class="sl-bullet-panel compact">
                    <ul class="sl-list">
                      <li><strong>高師大 PAIR 團隊深度協作：</strong>導入方金雅教授團隊「識字金銀島」十二色點適性診斷，累計 <strong>30 人次</strong>登全國識字英雄榜前 20 名。</li>
                      <li><strong>全校 MSSR 身教晨讀與聊書：</strong>教師與孩子在晨光中共同沉浸書海，透過明日說書人互動對話把閱讀化為生活樂趣。</li>
                      <li><strong>2026 臺中場 × PAIR 第 16 屆發表：</strong>公開分享「從讀到寫」實戰簡報，並於 PAIR 第 16 屆研討會發表適性教學實證研究。</li>
                    </ul>
                  </div>
                  <div class="sl-landscape-pair">
                    ${renderPhotoCard({ url: 'downloads/feature_photos/reading_habit_movement_group.jpg', caption: '🎓「閱讀習慣運動」：方金雅教授、陳德懷教授與夥伴合影' }, { forceContain: true })}
                    ${renderPhotoCard({ url: 'downloads/feature_photos/reading_mssr_storyteller.jpg', caption: '💬 明日說書人互動引導：師生生生聊書現場' })}
                  </div>
                </div>
                <div class="sl-combo-right">
                  ${renderPhotoCard({ url: 'downloads/attachments/4100000015_2026_PAIR第十六屆閱讀評量與教學研討會_發表證明.jpg', caption: '🎓 2026 PAIR 第 16 屆研討會發表證明' }, { forceContain: true })}
                </div>
              </div>
              <div class="sl-footer">
                <span>簡報附件：📄 2026臺中場-徐秉鴻-定稿.pdf</span>
                <span>實踐 UN SDG 4 優質教育與不落一人</span>
              </div>
            </div>
          </section>`, {
      section: 'MSSR 現場與學術認證',
      title: 'MSSR 身教晨讀 × 明日說書人 × 2026 PAIR 發表證書',
      summary: '左方展現「閱讀習慣運動」方金雅教授與陳德懷教授合影及明日說書人聊書現場，右方呈現 2026 PAIR 發表證明。',
      readingText: '透過高師大方金雅教授團隊指導、全校 MSSR 晨讀聊書，累計 30 人次登全國識字英雄榜前 20 名，並於 2026 PAIR 第 16 屆研討會獲頒正式發表證書。',
      notes: '結合「現場實景照片＋官方發表證書」，有力佐證從班級閱讀日常到國際學術發表的完整閉環。',
      links: [
        { label: '📄 2026臺中場-徐秉鴻-定稿.pdf', url: 'downloads/attachments/2026臺中場-徐秉鴻-定稿.pdf' },
        { label: '📄 2026 PAIR 論文摘要 PDF', url: 'downloads/attachments/4100000016_2026_PAIR研討會_論文摘要_識字金銀島適性教學.pdf' }
      ]
    });
  } else if (feat.id === 'international') {
    addSlide(`
          <section class="deck-slide" data-section="蘆竹湳實地走讀" data-title="頭份蘆竹湳紅磚三合院踏查、風水古井與紅磚陶藝手作">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">LUZHUNAN HERITAGE WALK · FIELDWORK</div>
                  <h2 class="sl-title">🏮 走進頭份三百年紅磚聚落：建築工藝 × 水資源 × 手作</h2>
                  <p class="sl-sub">帶領孩子親身踏查蘆竹湳三合院冬暖夏涼的永續智慧，從家鄉土地長出文化自信</p>
                </div>
                <span class="sl-tag-pill">🧱 越在地，越國際</span>
              </div>
              <div class="sl-gallery-3">
                ${renderPhotoCard({ url: 'downloads/feature_photos/luzhunan_tour_01.jpg', caption: '🧱 蘆竹湳古厝實地走讀：紅磚三合院建築工藝踏查' })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/luzhunan_tour_03.jpg', caption: '💧 走讀聚落風水古井與常民永續水資源智慧' })}
                ${renderPhotoCard({ url: 'downloads/feature_photos/luzhunan_pottery_workshop.jpg', caption: '🏺 學生動手體驗傳統紅磚陶藝與剪黏工藝技法' }, { forceContain: true })}
              </div>
              <div class="sl-footer">
                <span>對應專頁：special-international.html &amp; literary.html</span>
                <span>實踐 UN SDG 11 永續城鄉與文化遺產保存</span>
              </div>
            </div>
          </section>`, {
      section: '蘆竹湳實地走讀',
      title: '走進頭份三百年紅磚聚落：建築工藝 × 水資源 × 手作',
      summary: '展示蘆竹湳紅磚建築踏查、風水古井水資源智慧與紅磚陶藝剪黏手作三幅橫幅實景。',
      readingText: '帶領學生實地走進頭份蘆竹湳古厝，認識紅磚三合院通風採光、古井常民水資源智慧，並親手體驗傳統陶藝與剪黏手作。',
      notes: '三張橫幅實景照完整呈現孩子專注聽導覽與動手實作的沉浸式在地學習。',
      links: [{ label: '🌿 切換自然走讀與書香人文版 ↗', url: 'literary.html' }]
    });

    addSlide(`
          <section class="deck-slide" data-section="雙語導覽與國際接軌" data-title="國際教育中心推廣實景 × 課堂跨國交流與優良方案">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow">GLOBAL EDUCATION &amp; INTERNATIONAL EXCHANGE</div>
                  <h2 class="sl-title">🌐 國際教育推廣 × 苗栗縣國際教育中心與跨國課堂交流</h2>
                </div>
                <span class="sl-tag-pill">🏅 114 國際教育優良方案佳作</span>
              </div>
              <div class="sl-story-gallery">
                <div class="sl-story-row cols-3">
                  <div class="sl-story-card">
                    <h4>🏅 紅磚窗外有世界</h4>
                    <p>研發《紅磚窗外有世界》在地文資雙語課程，榮獲苗栗縣 114 學年度國際教育優良課程方案佳作。</p>
                  </div>
                  <div class="sl-story-card c3">
                    <h4>🌐 苗栗縣國際教育中心專員</h4>
                    <p>2025 迄今兼任苗栗縣國際教育中心專業工作人員，攜手團隊投入縣級與全國國際教育交流推廣。</p>
                  </div>
                  <div class="sl-story-card c2">
                    <h4>👋 一聲你好・連結世界</h4>
                    <p>推動課堂跨國視訊互動與雙語問候交流，引導學生身穿 SDGs 班服自信開口，把家鄉故事帶向世界。</p>
                  </div>
                </div>
                <div class="sl-landscape-pair-wide">
                  ${renderPhotoCard({ url: 'downloads/feature_photos/IMG_5499.jpg', caption: '🌐 苗栗縣國際教育中心團隊交流實景（臺北 101 地標前合影）' }, { objectPosition: 'center 40%' })}
                  ${renderPhotoCard({ url: 'downloads/feature_photos/IMG_9133.jpg', caption: '👋 國際教育課堂交流實景：學生身穿 SDGs 班服熱情揮手向世界問候' }, { objectPosition: 'center 25%' })}
                </div>
              </div>
              <div class="sl-footer">
                <span>苗栗縣國際教育中心專業工作人員（2025 迄今）</span>
                <span>讓頭份三百年紅磚古厝的故事走向國際</span>
              </div>
            </div>
          </section>`, {
      section: '雙語導覽與國際接軌',
      title: '國際教育推廣 × 苗栗縣國際教育中心與跨國課堂交流',
      summary: '呈現苗栗縣國際教育中心團隊交流實景、課堂跨國互動問候與 114 國際教育優良方案佳作殊榮。',
      readingText: '本頁呈現徐老師兼任苗栗縣國際教育中心專業工作人員之團隊推廣交流實景，以及帶領永貞學童身穿 SDGs 班服參與國際教育課堂交流互動的熱情風采，呼應榮獲苗栗縣 114 學年度國際教育優良課程方案佳作之《紅磚窗外有世界》課程。',
      notes: '左側 4:3 呈現苗栗縣國際教育中心團隊於臺北 101 前的推廣合影，右側 16:9 完整呈現學生於教室面向國際夥伴揮手互動的生動畫面。',
      links: [
        { label: '🏅 114 國際教育方案佳作獎狀', url: 'downloads/attachments/3967445400_苗栗縣114學年度【國際教育優良課程方案徵選活動】佳作.png' },
        { label: '🏮 開啟獨立專頁 ↗', url: 'special-international.html' }
      ]
    });
  }

  // --- CLOSING SLIDE: Spotlight Documents & Direct Navigation ---
  const closingCards = [];
  validDocs.slice(0, 5).forEach((d, idx) => {
    closingCards.push({
      title: `📄 ${idx + 1}. ${truncateText(d.title, 34)}`,
      desc: truncateText(d.fullTitle, 44),
      url: d.url,
      go: d.url.toLowerCase().endsWith('.pdf') ? '開啟 PDF ↗' : '檢視原件 ↗',
      external: true
    });
  });
  closingCards.push({
    title: `${icon} 開啟本專題獨立完整專頁`,
    desc: `閱讀「${truncateText(feat.title, 26)}」完整圖文、全數相簿與佐證原件`,
    url: `special-${feat.id}.html`,
    go: '獨立專頁 ↗',
    external: false
  });
  closingCards.push({
    title: '🌟 返回主站「7 大旗艦教學專題」總覽',
    desc: '切換探索其他 6 個旗艦教學專題與對應互動簡報',
    url: 'index.html#teaching-spotlights',
    go: '專題總覽 ↗',
    external: false
  });
  closingCards.push({
    title: '🎬 前往 21 頁全站總覽 HTML 簡報',
    desc: '一次瀏覽徐秉鴻老師 2026 傑出永續人物與全站教學研究成果精華',
    url: 'slides.html',
    go: '全站簡報 ↗',
    external: false
  });

  addSlide(`
          <section class="deck-slide" data-section="原件檔案與延伸探索" data-title="${escapeHtml(feat.title)}｜原件下載與延伸探索入口">
            <div class="sl-pad">
              <div class="sl-head">
                <div>
                  <div class="sl-eyebrow emerald">SPOTLIGHT RESOURCES &amp; NEXT STEPS</div>
                  <h2 class="sl-title">${icon} 本專題原件典藏與延伸探索書籤</h2>
                  <p class="sl-sub">點選任一張卡片即可開啟教案簡報原件、檢視完整獨立專頁或切換至全站總簡報</p>
                </div>
                <span class="sl-tag-pill">🌱 感謝聆聽與指教</span>
              </div>
              <div class="sl-bookmarks-grid">
                ${closingCards.slice(0, 8).map(c => `
                  <a href="${c.url}" ${c.external ? 'target="_blank" rel="noopener noreferrer"' : ''} class="sl-bookmark-card">
                    <div>
                      <h4>${escapeHtml(c.title)}</h4>
                      <p>${escapeHtml(c.desc)}</p>
                    </div>
                    <span class="sl-bookmark-go">${escapeHtml(c.go)}</span>
                  </a>
                `).join('')}
              </div>
              <div class="sl-footer">
                <span>徐秉鴻老師｜7 大旗艦教學專題專屬簡報 · ${escapeHtml(feat.category)}</span>
                <span>按 O 總覽全簡報 · 按 T 手機閱讀模式 · Ctrl+P 輸出 16:9 PDF</span>
              </div>
            </div>
          </section>`, {
    section: '原件檔案與延伸探索',
    title: '本專題原件典藏與延伸探索書籤',
    summary: `彙整本專題全部代表性教案、獎狀原件與獨立專頁直達連結。`,
    readingText: closingCards.slice(0, 8).map(c => `${c.title}：${c.desc}`).join('\n'),
    notes: '感謝聆聽！點擊書籤即可檢視每一份 PDF 原始檔案、進入獨立深度專頁或切換瀏覽其他旗艦專題簡報。',
    links: [
      { label: `${icon} 開啟本專題獨立專頁`, url: `special-${feat.id}.html` },
      { label: '🌟 返回 7 大旗艦專題', url: 'index.html#teaching-spotlights' },
      { label: '🎬 21 頁全站總簡報 ↗', url: 'slides.html' }
    ]
  });

  const html = renderDeckShell({
    filename,
    pageTitle: `徐秉鴻老師｜旗艦專題「${feat.title}」HTML 互動簡報`,
    description: `${feat.category}｜${feat.title} — ${feat.subtitle}。16:9 向量自適應 HTML 互動簡報。`,
    backHref: `special-${feat.id}.html`,
    backLabel: '返回專題專頁',
    toolbarKicker: `${icon} 7 大旗艦專題`,
    toolbarTitle: feat.title,
    slidesHtml: slides.join('\n'),
    deckMeta: meta
  });

  return { filename, html, slideCount: slides.length };
}

// ============================================================================
// GENERATE & VALIDATE ALL 11 PRESENTATIONS
// ============================================================================
const outputs = [];
for (const p of pillars) {
  outputs.push(buildPillarDeck(p));
}
for (const feat of features) {
  outputs.push(buildSpotlightDeck(feat));
}

for (const out of outputs) {
  const fullPath = path.join(ROOT, out.filename);
  fs.writeFileSync(fullPath, out.html, 'utf8');
}

let allErrors = [];
for (const out of outputs) {
  // Strict automated validation per generated deck (after all 11 files exist on disk)
  const slideNodes = (out.html.match(/class="deck-slide/g) || []).length;
  const jsonMatch = out.html.match(/<script id="deck-data" type="application\/json">([\s\S]*?)<\/script>/);
  const parsed = JSON.parse(jsonMatch[1]);
  if (slideNodes !== parsed.length) {
    allErrors.push(`${out.filename}: DOM slides (${slideNodes}) != JSON (${parsed.length})`);
  }

  const refs = new Set();
  for (const r of out.html.matchAll(/(?:src|href)="([^"]+)"/g)) refs.add(r[1]);
  for (const it of parsed) for (const l of (it.links || [])) refs.add(l.url);

  const missing = [];
  for (const r of refs) {
    if (!fileExists(r)) missing.push(r);
  }
  if (missing.length) {
    allErrors.push(`${out.filename}: Missing refs -> ${missing.join(', ')}`);
  }

  const textNoHrefs = out.html.replace(/href="[^"]*"/g, '').replace(/"url":\s*"[^"]*"/g, '');
  for (const w of ['桂冠', '何芯語', '邱羽彤', '【NoBGM成果】']) {
    if (textNoHrefs.includes(w)) {
      allErrors.push(`${out.filename}: Forbidden visible text "${w}"`);
    }
  }

  console.log(`✅ Generated ${out.filename} (${out.slideCount} slides | ${refs.size} refs verified)`);
}

if (allErrors.length > 0) {
  console.error('❌ VALIDATION ERRORS:\n' + allErrors.join('\n'));
  process.exit(1);
}
console.log(`\n🎉 All ${outputs.length} presentations generated and 100% validated!`);
