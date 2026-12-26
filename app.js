'use strict';

(() => {
  const STORAGE_KEY = 'thumbnail-composer:state:v1';
  const LANG_KEY = 'thumbnail-composer:lang:v1';
  const MAX_HISTORY = 25;
  const MAX_IMG_EDGE = 1600;
  const MAX_BACKUP_IMG_CHARS = 900000;
  const YT_MAX_BYTES = 2000000;
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;

  const el = id => document.getElementById(id);
  const canvas = el('canvas');
  const helpDialog = el('helpDialog');
  const feedDialog = el('feedDialog');
  const languageSelect = el('language');

  function makeTemplate(id, lang) {
    const t = messages[lang] || messages.en;
    const base = {
      template: id,
      safeZone: { timestamp: true, progress: false, grid: false },
      badge: {
        show: true,
        text: t.defaultBadge,
        size: 28,
        x: 24,
        y: 19,
        tilt: -2,
        bgColor: '#f5c451',
        textColor: '#161a1c'
      },
      headline: {
        text: t.defaultHeadline,
        font: 'heavy',
        size: 118,
        x: 31,
        y: 49,
        tilt: -2,
        lineHeight: 1.04,
        letterSpacing: 1,
        align: 'left',
        uppercase: false,
        color: '#ffffff',
        useGradient: true,
        innerColor: '#111518',
        innerStroke: 6,
        outerColor: '#f5c451',
        outerStroke: 4,
        shadow: 10
      },
      subline: {
        text: t.defaultSubline,
        font: 'heavy',
        size: 36,
        x: 31,
        y: 78,
        tilt: 0,
        lineHeight: 1.1,
        letterSpacing: 1,
        align: 'left',
        uppercase: false,
        color: '#f5c451',
        useGradient: false,
        innerColor: '#111518',
        innerStroke: 5,
        outerColor: '#000000',
        outerStroke: 0,
        shadow: 6
      },
      subject: {
        visible: true,
        source: 'sample',
        x: 74,
        y: 58,
        scale: 106,
        flipX: false,
        mask: 'none',
        keyColor: '#22aa44',
        tolerance: 22,
        feather: 10,
        strokeWidth: 10,
        strokeColor: '#ffffff',
        glowSize: 28,
        glowColor: '#f5c451',
        brightness: 100,
        contrast: 106,
        saturation: 104,
        version: 1
      },
      bg: {
        style: 'dark-grid',
        colorA: '#1d242b',
        colorB: '#11171b',
        blur: 0,
        dim: 0,
        vignette: 36,
        flipX: false
      }
    };

    if (id === 'story') {
      base.bg.style = 'espresso';
      base.bg.colorA = '#3b241d';
      base.bg.colorB = '#1a110f';
      base.badge.bgColor = '#fff7e6';
      base.badge.textColor = '#3a2219';
      base.headline.color = '#fff4d8';
      base.headline.outerColor = '#d97745';
      base.headline.innerColor = '#231410';
      base.subline.color = '#ffd1a3';
      base.subject.strokeColor = '#fff8ec';
      base.subject.glowColor = '#f59e0b';
      base.subject.glowSize = 34;
    } else if (id === 'tutorial') {
      base.bg.style = 'teal';
      base.bg.colorA = '#102a30';
      base.bg.colorB = '#0b181d';
      base.badge.bgColor = '#38bdf8';
      base.badge.textColor = '#071b24';
      base.headline.color = '#ffffff';
      base.headline.outerColor = '#38bdf8';
      base.headline.innerColor = '#06131a';
      base.headline.tilt = 0;
      base.subline.color = '#7dd3fc';
      base.subject.strokeColor = '#e0f2fe';
      base.subject.glowColor = '#38bdf8';
    } else if (id === 'split') {
      base.bg.style = 'split';
      base.bg.colorA = '#1e2428';
      base.bg.colorB = '#27473b';
      base.bg.vignette = 24;
      base.badge.bgColor = '#ef4444';
      base.badge.textColor = '#ffffff';
      base.headline.color = '#ffffff';
      base.headline.outerColor = '#000000';
      base.headline.outerStroke = 0;
      base.headline.innerStroke = 7;
      base.headline.tilt = -3;
      base.subline.color = '#fde047';
      base.subject.strokeColor = '#f5c451';
      base.subject.glowColor = '#fde047';
    }
    return base;
  }

  function safeReadStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function safeWriteStorage(key, val) {
    try {
      localStorage.setItem(key, val);
      return true;
    } catch {
      return false;
    }
  }
  function safeRemoveStorage(key) {
    try { localStorage.removeItem(key); } catch {}
  }

  function resolveInitialLang() {
    const query = new URLSearchParams(location.search).get('lang');
    const qMatch = matchLanguage(query);
    if (qMatch) return qMatch;
    const saved = matchLanguage(safeReadStorage(LANG_KEY));
    if (saved) return saved;
    return detectLanguage(navigator.languages, navigator.language);
  }

  let currentLang = resolveInitialLang();
  let state = makeTemplate('tech', currentLang);
  let assets = { bgImage: null, subjectImage: null, bgDataUrl: null, subjectDataUrl: null };
  let history = [];
  let historyIdx = -1;
  let dirty = false;
  let selectedLayer = 'headline';
  let lastBoxes = [];
  let activeDrag = null;
  let snapGuides = { x: null, y: null };
  let selectionHideTimer = null;
  let showSelectionBox = false;
  let sizeTimer = null;
  let toastTimer = null;

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }
  function validColor(val, fallback) {
    return typeof val === 'string' && HEX_RE.test(val) ? val : fallback;
  }
  function validStr(val, maxLen, fallback) {
    return typeof val === 'string' ? val.slice(0, maxLen) : fallback;
  }

  function sanitizeState(raw, lang) {
    if (!raw || typeof raw !== 'object') return makeTemplate('tech', lang);
    const tpl = ['tech', 'story', 'tutorial', 'split'].includes(raw.template) ? raw.template : 'tech';
    const d = makeTemplate(tpl, lang);
    const fonts = ['impact', 'heavy', 'clean', 'serif', 'mono'];
    const aligns = ['left', 'center', 'right'];
    const masks = ['none', 'chroma', 'rounded', 'circle'];
    const styles = ['dark-grid', 'espresso', 'teal', 'split', 'paper'];

    function cleanText(src, def) {
      if (!src || typeof src !== 'object') return def;
      return {
        text: validStr(src.text, 80, def.text),
        font: fonts.includes(src.font) ? src.font : def.font,
        size: clampNum(src.size, 18, 220, def.size),
        x: clampNum(src.x, 5, 95, def.x),
        y: clampNum(src.y, 5, 95, def.y),
        tilt: clampNum(src.tilt, -18, 18, def.tilt),
        lineHeight: clampNum(src.lineHeight, 0.75, 1.6, def.lineHeight),
        letterSpacing: clampNum(src.letterSpacing, -4, 24, def.letterSpacing),
        align: aligns.includes(src.align) ? src.align : def.align,
        uppercase: Boolean(src.uppercase),
        color: validColor(src.color, def.color),
        useGradient: Boolean(src.useGradient),
        innerColor: validColor(src.innerColor, def.innerColor),
        innerStroke: clampNum(src.innerStroke, 0, 20, def.innerStroke),
        outerColor: validColor(src.outerColor, def.outerColor),
        outerStroke: clampNum(src.outerStroke, 0, 24, def.outerStroke),
        shadow: clampNum(src.shadow, 0, 28, def.shadow)
      };
    }

    const sz = raw.safeZone && typeof raw.safeZone === 'object' ? raw.safeZone : {};
    const bd = raw.badge && typeof raw.badge === 'object' ? raw.badge : {};
    const sb = raw.subject && typeof raw.subject === 'object' ? raw.subject : {};
    const bg = raw.bg && typeof raw.bg === 'object' ? raw.bg : {};

    return {
      template: tpl,
      safeZone: {
        timestamp: sz.timestamp !== undefined ? Boolean(sz.timestamp) : d.safeZone.timestamp,
        progress: Boolean(sz.progress),
        grid: Boolean(sz.grid)
      },
      badge: {
        show: bd.show !== undefined ? Boolean(bd.show) : d.badge.show,
        text: validStr(bd.text, 24, d.badge.text),
        size: clampNum(bd.size, 18, 60, d.badge.size),
        x: clampNum(bd.x, 5, 95, d.badge.x),
        y: clampNum(bd.y, 5, 95, d.badge.y),
        tilt: clampNum(bd.tilt, -18, 18, d.badge.tilt),
        bgColor: validColor(bd.bgColor, d.badge.bgColor),
        textColor: validColor(bd.textColor, d.badge.textColor)
      },
      headline: cleanText(raw.headline, d.headline),
      subline: cleanText(raw.subline, d.subline),
      subject: {
        visible: sb.visible !== undefined ? Boolean(sb.visible) : d.subject.visible,
        source: ['sample', 'custom', 'none'].includes(sb.source) ? sb.source : d.subject.source,
        x: clampNum(sb.x, 0, 100, d.subject.x),
        y: clampNum(sb.y, 0, 110, d.subject.y),
        scale: clampNum(sb.scale, 40, 170, d.subject.scale),
        flipX: Boolean(sb.flipX),
        mask: masks.includes(sb.mask) ? sb.mask : d.subject.mask,
        keyColor: validColor(sb.keyColor, d.subject.keyColor),
        tolerance: clampNum(sb.tolerance, 4, 65, d.subject.tolerance),
        feather: clampNum(sb.feather, 0, 35, d.subject.feather),
        strokeWidth: clampNum(sb.strokeWidth, 0, 28, d.subject.strokeWidth),
        strokeColor: validColor(sb.strokeColor, d.subject.strokeColor),
        glowSize: clampNum(sb.glowSize, 0, 60, d.subject.glowSize),
        glowColor: validColor(sb.glowColor, d.subject.glowColor),
        brightness: clampNum(sb.brightness, 60, 140, d.subject.brightness),
        contrast: clampNum(sb.contrast, 60, 150, d.subject.contrast),
        saturation: clampNum(sb.saturation, 0, 180, d.subject.saturation),
        version: Number.isInteger(sb.version) ? sb.version : 1
      },
      bg: {
        style: styles.includes(bg.style) ? bg.style : d.bg.style,
        colorA: validColor(bg.colorA, d.bg.colorA),
        colorB: validColor(bg.colorB, d.bg.colorB),
        blur: clampNum(bg.blur, 0, 24, d.bg.blur),
        dim: clampNum(bg.dim, 0, 75, d.bg.dim),
        vignette: clampNum(bg.vignette, 0, 90, d.bg.vignette),
        flipX: Boolean(bg.flipX)
      }
    };
  }

  function loadInitialState() {
    const raw = safeReadStorage(STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const next = sanitizeState(parsed, currentLang);
      // If custom image wasn't persisted in browser storage, gracefully fall back to sample portrait.
      if (next.subject.source === 'custom' && !assets.subjectImage) {
        next.subject.source = 'sample';
      }
      state = next;
    } catch {
      safeRemoveStorage(STORAGE_KEY);
    }
  }

  function persistState() {
    const ok = safeWriteStorage(STORAGE_KEY, JSON.stringify(state));
    if (!ok) toast(t('toastStorageWarn'));
  }

  function t(key) {
    return (messages[currentLang] && messages[currentLang][key]) || messages.en[key] || key;
  }

  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  function pushHistory() {
    const snap = cloneState(state);
    if (historyIdx < history.length - 1) history = history.slice(0, historyIdx + 1);
    const prev = history[historyIdx];
    if (prev && JSON.stringify(prev) === JSON.stringify(snap)) return;
    history.push(snap);
    if (history.length > MAX_HISTORY) history.shift();
    else historyIdx++;
    updateUndoRedo();
  }

  function updateUndoRedo() {
    el('undoBtn').disabled = historyIdx <= 0;
    el('redoBtn').disabled = historyIdx >= history.length - 1;
  }

  window.isComposerDirty = () => dirty;

  function toast(text) {
    const node = el('toast');
    if (!node) return;
    node.textContent = text;
    clearTimeout(toastTimer);
    if (typeof node.showPopover === 'function') {
      try { if (!node.matches(':popover-open')) node.showPopover(); } catch { node.classList.add('show'); }
    } else {
      node.classList.add('show');
    }
    toastTimer = setTimeout(() => {
      if (typeof node.hidePopover === 'function') {
        try { node.hidePopover(); } catch {}
      }
      node.classList.remove('show');
    }, 2100);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return Math.round(bytes / 1024) + ' KB';
    return (bytes / 1048576).toFixed(2) + ' MB';
  }

  function scheduleSizeMeter() {
    clearTimeout(sizeTimer);
    sizeTimer = setTimeout(async () => {
      try {
        const res = await ThumbnailComposer.encodeJpgUnderLimit(state, assets, YT_MAX_BYTES);
        const meter = el('sizeMeter');
        const ok = res.bytes <= YT_MAX_BYTES;
        meter.textContent = `1280 × 720 · JPG ${formatBytes(res.bytes)} / 2.0 MB · Q${Math.round(res.quality * 100)}${ok ? '' : ' !'}`;
      } catch {}
    }, 420);
  }

  function draw() {
    lastBoxes = ThumbnailComposer.render(canvas, state, assets, {
      showOverlays: true,
      activeLayer: showSelectionBox ? selectedLayer : null,
      snapGuides,
      timestampText: t('sampleTag')
    });
    if (feedDialog.open) drawFeedPreviews();
  }

  function drawFeedPreviews() {
    const targets = [el('feedCanvasLarge'), el('feedCanvasMed'), el('feedCanvasTiny')];
    for (const target of targets) {
      if (!target) continue;
      const ctx = target.getContext('2d');
      ctx.clearRect(0, 0, target.width, target.height);
      const temp = document.createElement('canvas');
      temp.width = ThumbnailComposer.W;
      temp.height = ThumbnailComposer.H;
      ThumbnailComposer.render(temp, state, assets, { showOverlays: false });
      ctx.drawImage(temp, 0, 0, target.width, target.height);
    }
  }

  function syncControls() {
    el('toggleTimestamp').setAttribute('aria-pressed', String(state.safeZone.timestamp));
    el('toggleProgress').setAttribute('aria-pressed', String(state.safeZone.progress));
    el('toggleGrid').setAttribute('aria-pressed', String(state.safeZone.grid));

    el('headText').value = state.headline.text;
    el('headFont').value = state.headline.font;
    el('headAlignLeft').setAttribute('aria-pressed', String(state.headline.align === 'left'));
    el('headAlignCenter').setAttribute('aria-pressed', String(state.headline.align === 'center'));
    el('headAlignRight').setAttribute('aria-pressed', String(state.headline.align === 'right'));
    el('headSize').value = state.headline.size;
    el('headSizeVal').textContent = Math.round(state.headline.size);
    el('headTilt').value = state.headline.tilt;
    el('headTiltVal').textContent = state.headline.tilt + '°';
    el('headLineGap').value = Math.round(state.headline.lineHeight * 100);
    el('headLineGapVal').textContent = state.headline.lineHeight.toFixed(2);
    el('headColor').value = state.headline.color;
    el('headGrad').checked = state.headline.useGradient;
    el('headUpper').checked = state.headline.uppercase;
    el('headInnerColor').value = state.headline.innerColor;
    el('headInnerWidth').value = state.headline.innerStroke;
    el('headInnerWidthVal').textContent = state.headline.innerStroke;
    el('headOuterColor').value = state.headline.outerColor;
    el('headOuterWidth').value = state.headline.outerStroke;
    el('headOuterWidthVal').textContent = state.headline.outerStroke;
    el('headShadow').value = state.headline.shadow;
    el('headShadowVal').textContent = state.headline.shadow;

    el('subText').value = state.subline.text;
    el('subSize').value = state.subline.size;
    el('subSizeVal').textContent = Math.round(state.subline.size);
    el('subColor').value = state.subline.color;
    el('subInnerColor').value = state.subline.innerColor;
    el('subInnerWidth').value = state.subline.innerStroke;
    el('subInnerWidthVal').textContent = state.subline.innerStroke;

    el('badgeShow').checked = state.badge.show;
    el('badgeText').value = state.badge.text;
    el('badgeBgColor').value = state.badge.bgColor;
    el('badgeTextColor').value = state.badge.textColor;

    el('subMask').value = state.subject.mask;
    el('chromaControls').hidden = state.subject.mask !== 'chroma';
    el('subKeyColor').value = state.subject.keyColor;
    el('subTolerance').value = state.subject.tolerance;
    el('subToleranceVal').textContent = state.subject.tolerance;
    el('subFeather').value = state.subject.feather;
    el('subFeatherVal').textContent = state.subject.feather;
    el('subStrokeWidth').value = state.subject.strokeWidth;
    el('subStrokeWidthVal').textContent = state.subject.strokeWidth;
    el('subStrokeColor').value = state.subject.strokeColor;
    el('subGlowSize').value = state.subject.glowSize;
    el('subGlowSizeVal').textContent = state.subject.glowSize;
    el('subGlowColor').value = state.subject.glowColor;
    el('subScale').value = state.subject.scale;
    el('subScaleVal').textContent = state.subject.scale + '%';
    el('subBright').value = state.subject.brightness;
    el('subBrightVal').textContent = state.subject.brightness;
    el('subContrast').value = state.subject.contrast;
    el('subContrastVal').textContent = state.subject.contrast;
    el('subSat').value = state.subject.saturation;
    el('subSatVal').textContent = state.subject.saturation;
    el('subFlipBtn').setAttribute('aria-pressed', String(state.subject.flipX));

    el('bgStyle').value = state.bg.style;
    el('bgColorA').value = state.bg.colorA;
    el('bgColorB').value = state.bg.colorB;
    el('bgBlur').value = state.bg.blur;
    el('bgBlurVal').textContent = state.bg.blur;
    el('bgDim').value = state.bg.dim;
    el('bgDimVal').textContent = state.bg.dim + '%';
    el('bgVig').value = state.bg.vignette;
    el('bgVigVal').textContent = state.bg.vignette + '%';
    el('flipBgBtn').setAttribute('aria-pressed', String(state.bg.flipX));

    el('tplTechBtn').setAttribute('aria-pressed', String(state.template === 'tech'));
    el('tplStoryBtn').setAttribute('aria-pressed', String(state.template === 'story'));
    el('tplTutorialBtn').setAttribute('aria-pressed', String(state.template === 'tutorial'));
    el('tplSplitBtn').setAttribute('aria-pressed', String(state.template === 'split'));
  }

  function commit(saveHistory = true) {
    dirty = true;
    draw();
    persistState();
    if (saveHistory) pushHistory();
    scheduleSizeMeter();
  }

  function applyLanguage(lang) {
    currentLang = messages[lang] ? lang : 'en';
    const w = messages[currentLang];
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.title = w.appName;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', w.appDesc);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', w.appName);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', w.appDesc);

    el('appTitle').textContent = w.appName;
    el('version').textContent = `${RELEASE} · ${w.betaBadge} · by TaiOne`;
    languageSelect.setAttribute('aria-label', w.language);
    el('help').setAttribute('aria-label', w.help);
    el('close').setAttribute('aria-label', w.close);
    el('closeFeed').setAttribute('aria-label', w.close);
    el('undoBtn').setAttribute('aria-label', w.undo);
    el('undoBtn').title = w.undo;
    el('redoBtn').setAttribute('aria-label', w.redo);
    el('redoBtn').title = w.redo;

    const feedback = el('feedback');
    if (feedback) {
      feedback.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?app=thumbnail-composer&v=' +
        encodeURIComponent(RELEASE) + '&lang=' + encodeURIComponent(currentLang));
    }

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (w[key] !== undefined) node.textContent = w[key];
    }
    const status = el('updateStatus');
    if (status?.dataset.text && w[status.dataset.text]) {
      status.textContent = w[status.dataset.text];
    }
    draw();
  }

  function populateLanguageMenu() {
    languageSelect.replaceChildren();
    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.dataset.text = 'auto';
    autoOpt.textContent = t('auto');
    languageSelect.append(autoOpt);
    for (const [code, data] of Object.entries(messages)) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = data.name;
      languageSelect.append(opt);
    }
    const saved = matchLanguage(safeReadStorage(LANG_KEY));
    const urlLang = matchLanguage(new URLSearchParams(location.search).get('lang'));
    languageSelect.value = urlLang || saved || 'auto';
  }

  function selectTab(tabId) {
    const map = {
      tabTextBtn: 'panelText',
      tabSubjectBtn: 'panelSubject',
      tabBackdropBtn: 'panelBackdrop',
      tabProjectBtn: 'panelProject'
    };
    for (const [btnId, panelId] of Object.entries(map)) {
      const active = btnId === tabId;
      el(btnId).setAttribute('aria-selected', String(active));
      el(panelId).hidden = !active;
    }
  }

  function flashSelectionBox() {
    showSelectionBox = true;
    clearTimeout(selectionHideTimer);
    draw();
    selectionHideTimer = setTimeout(() => {
      if (!activeDrag) {
        showSelectionBox = false;
        draw();
      }
    }, 1400);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // Downscale oversized photos safely before holding in memory or canvas.
  async function decodeAndCapImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const node = new Image();
        node.onload = () => resolve(node);
        node.onerror = () => reject(Error('Image decode failed'));
        node.setAttribute('src', url);
      });
      const nw = img.naturalWidth || img.width;
      const nh = img.naturalHeight || img.height;
      const scaled = nw > MAX_IMG_EDGE || nh > MAX_IMG_EDGE;
      const ratio = scaled ? Math.min(MAX_IMG_EDGE / nw, MAX_IMG_EDGE / nh) : 1;
      const tw = Math.max(1, Math.round(nw * ratio));
      const th = Math.max(1, Math.round(nh * ratio));
      const off = document.createElement('canvas');
      off.width = tw;
      off.height = th;
      off.getContext('2d').drawImage(img, 0, 0, tw, th);
      return { canvas: off, scaled };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function canvasToSafeDataUrl(c, preferPng) {
    if (!c) return null;
    try {
      if (preferPng) {
        const png = c.toDataURL('image/png');
        if (png.length <= MAX_BACKUP_IMG_CHARS) return png;
      }
      const jpg = c.toDataURL('image/jpeg', 0.82);
      return jpg.length <= MAX_BACKUP_IMG_CHARS ? jpg : null;
    } catch {
      return null;
    }
  }

  async function loadImageFromDataUrl(dataUrl) {
    if (typeof dataUrl !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/i.test(dataUrl)) return null;
    if (dataUrl.length > MAX_BACKUP_IMG_CHARS + 50000) return null;
    try {
      const img = await new Promise((resolve, reject) => {
        const node = new Image();
        node.onload = () => resolve(node);
        node.onerror = () => reject(Error('Bad data URL'));
        node.setAttribute('src', dataUrl);
      });
      const off = document.createElement('canvas');
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      off.getContext('2d').drawImage(img, 0, 0);
      return off;
    } catch {
      return null;
    }
  }

  async function handleImageFile(file, role) {
    if (!file || !file.type.startsWith('image/')) {
      toast(t('toastImageFail'));
      return;
    }
    try {
      const { canvas: decoded, scaled } = await decodeAndCapImage(file);
      if (role === 'subject') {
        assets.subjectImage = decoded;
        assets.subjectDataUrl = canvasToSafeDataUrl(decoded, file.type === 'image/png');
        state.subject.visible = true;
        state.subject.source = 'custom';
        state.subject.version = (state.subject.version || 0) + 1;
        state.subject.keyColor = ThumbnailComposer.sampleCornerColor(decoded);
        selectTab('tabSubjectBtn');
      } else {
        assets.bgImage = decoded;
        assets.bgDataUrl = canvasToSafeDataUrl(decoded, false);
        selectTab('tabBackdropBtn');
      }
      ThumbnailComposer.invalidateCache();
      syncControls();
      commit(true);
      toast(scaled ? t('toastImageBig') : t('toastImageLoaded'));
    } catch {
      toast(t('toastImageFail'));
    }
  }

  function applyTemplatePreset(id) {
    const prevSource = state.subject.source;
    const prevVisible = state.subject.visible;
    const prevHead = state.headline.text;
    const prevSub = state.subline.text;
    const prevBadge = state.badge.text;
    const next = makeTemplate(id, currentLang);
    // Preserve custom user uploads and edited copy when switching visual themes
    if (prevSource === 'custom' && assets.subjectImage) next.subject.source = 'custom';
    next.subject.visible = prevVisible;
    if (dirty) {
      next.headline.text = prevHead;
      next.subline.text = prevSub;
      next.badge.text = prevBadge;
    }
    next.safeZone = { ...state.safeZone };
    state = next;
    ThumbnailComposer.invalidateCache();
    syncControls();
    commit(true);
  }

  // Pointer drag-and-snap directly on canvas
  function canvasPoint(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * ThumbnailComposer.W,
      y: ((ev.clientY - rect.top) / rect.height) * ThumbnailComposer.H
    };
  }

  function getLayerObj(id) {
    if (id === 'subject') return state.subject;
    if (id === 'headline') return state.headline;
    if (id === 'subline') return state.subline;
    if (id === 'badge') return state.badge;
    return null;
  }

  canvas.addEventListener('pointerdown', ev => {
    const pt = canvasPoint(ev);
    const hit = ThumbnailComposer.hitTest(lastBoxes, pt.x, pt.y);
    if (!hit) {
      showSelectionBox = false;
      draw();
      return;
    }
    selectedLayer = hit;
    const layer = getLayerObj(hit);
    activeDrag = {
      id: hit,
      startX: pt.x,
      startY: pt.y,
      origX: layer.x,
      origY: layer.y,
      moved: false
    };
    showSelectionBox = true;
    canvas.classList.add('dragging');
    try { canvas.setPointerCapture(ev.pointerId); } catch {}
    if (hit === 'subject') selectTab('tabSubjectBtn');
    else selectTab('tabTextBtn');
    draw();
  });

  canvas.addEventListener('pointermove', ev => {
    if (!activeDrag) return;
    const pt = canvasPoint(ev);
    const layer = getLayerObj(activeDrag.id);
    if (!layer) return;
    const dxPct = ((pt.x - activeDrag.startX) / ThumbnailComposer.W) * 100;
    const dyPct = ((pt.y - activeDrag.startY) / ThumbnailComposer.H) * 100;
    let nx = Math.max(2, Math.min(98, activeDrag.origX + dxPct));
    let ny = Math.max(2, Math.min(108, activeDrag.origY + dyPct));
    snapGuides = { x: null, y: null };
    if (Math.abs(nx - 50) < 1.6) { nx = 50; snapGuides.x = ThumbnailComposer.W / 2; }
    if (Math.abs(ny - 50) < 1.6) { ny = 50; snapGuides.y = ThumbnailComposer.H / 2; }
    layer.x = Number(nx.toFixed(2));
    layer.y = Number(ny.toFixed(2));
    activeDrag.moved = true;
    dirty = true;
    draw();
  });

  function endDrag() {
    if (!activeDrag) return;
    const moved = activeDrag.moved;
    activeDrag = null;
    snapGuides = { x: null, y: null };
    canvas.classList.remove('dragging');
    if (moved) {
      persistState();
      pushHistory();
      scheduleSizeMeter();
    }
    flashSelectionBox();
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Drag & drop image files onto the canvas
  const dropZone = el('dropZone');
  const dropScrim = el('dropScrim');
  let dragDepth = 0;
  dropZone.addEventListener('dragenter', ev => {
    if (!ev.dataTransfer?.types?.includes('Files')) return;
    ev.preventDefault();
    dragDepth++;
    dropScrim.hidden = false;
  });
  dropZone.addEventListener('dragover', ev => {
    if (ev.dataTransfer?.types?.includes('Files')) ev.preventDefault();
  });
  dropZone.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropScrim.hidden = true;
  });
  dropZone.addEventListener('drop', ev => {
    ev.preventDefault();
    dragDepth = 0;
    dropScrim.hidden = true;
    const file = ev.dataTransfer?.files?.[0];
    if (file) {
      // PNGs default to subject cutout; JPEG/WebP photos default to backdrop
      const role = file.type === 'image/png' ? 'subject' : 'backdrop';
      handleImageFile(file, role);
    }
  });

  // Wire header controls
  languageSelect.addEventListener('change', () => {
    const val = languageSelect.value;
    if (val === 'auto') {
      safeRemoveStorage(LANG_KEY);
      applyLanguage(detectLanguage(navigator.languages, navigator.language));
    } else {
      safeWriteStorage(LANG_KEY, val);
      applyLanguage(val);
    }
  });
  el('help').addEventListener('click', () => helpDialog.showModal());
  el('feedBtn').addEventListener('click', () => {
    feedDialog.showModal();
    drawFeedPreviews();
  });
  el('undoBtn').addEventListener('click', () => {
    if (historyIdx <= 0) return;
    historyIdx--;
    state = cloneState(history[historyIdx]);
    ThumbnailComposer.invalidateCache();
    syncControls();
    draw();
    persistState();
    updateUndoRedo();
    scheduleSizeMeter();
  });
  el('redoBtn').addEventListener('click', () => {
    if (historyIdx >= history.length - 1) return;
    historyIdx++;
    state = cloneState(history[historyIdx]);
    ThumbnailComposer.invalidateCache();
    syncControls();
    draw();
    persistState();
    updateUndoRedo();
    scheduleSizeMeter();
  });

  // Safe zone toggles
  el('toggleTimestamp').addEventListener('click', () => {
    state.safeZone.timestamp = !state.safeZone.timestamp;
    syncControls();
    commit(false);
  });
  el('toggleProgress').addEventListener('click', () => {
    state.safeZone.progress = !state.safeZone.progress;
    syncControls();
    commit(false);
  });
  el('toggleGrid').addEventListener('click', () => {
    state.safeZone.grid = !state.safeZone.grid;
    syncControls();
    commit(false);
  });

  // Export actions
  el('exportPngBtn').addEventListener('click', async () => {
    try {
      const blob = await ThumbnailComposer.encodePng(state, assets);
      triggerDownload(blob, 'thumbnail-composer-1280x720.png');
      toast(t('toastExportPng'));
    } catch {
      toast(t('toastImageFail'));
    }
  });
  el('exportJpgBtn').addEventListener('click', async () => {
    try {
      const res = await ThumbnailComposer.encodeJpgUnderLimit(state, assets, YT_MAX_BYTES);
      triggerDownload(res.blob, 'thumbnail-composer-1280x720.jpg');
      toast(t('toastExportJpg').replace('{size}', formatBytes(res.bytes)));
    } catch {
      toast(t('toastImageFail'));
    }
  });
  el('copyImgBtn').addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw Error('Unsupported');
      const blob = await ThumbnailComposer.encodePng(state, assets);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast(t('toastCopied'));
    } catch {
      toast(t('toastCopyFail'));
    }
  });

  // Template presets & reset
  el('tplTechBtn').addEventListener('click', () => applyTemplatePreset('tech'));
  el('tplStoryBtn').addEventListener('click', () => applyTemplatePreset('story'));
  el('tplTutorialBtn').addEventListener('click', () => applyTemplatePreset('tutorial'));
  el('tplSplitBtn').addEventListener('click', () => applyTemplatePreset('split'));
  el('resetBtn').addEventListener('click', () => {
    assets = { bgImage: null, subjectImage: null, bgDataUrl: null, subjectDataUrl: null };
    state = makeTemplate('tech', currentLang);
    dirty = false;
    ThumbnailComposer.invalidateCache();
    syncControls();
    draw();
    persistState();
    pushHistory();
    scheduleSizeMeter();
    toast(t('toastReset'));
  });

  // Tabs
  for (const id of ['tabTextBtn', 'tabSubjectBtn', 'tabBackdropBtn', 'tabProjectBtn']) {
    el(id).addEventListener('click', () => selectTab(id));
  }

  // Helper for binding inputs
  function bindInput(id, eventName, handler, saveOnFinish = false) {
    const node = el(id);
    if (!node) return;
    node.addEventListener(eventName, () => {
      handler(node);
      commit(saveOnFinish ? false : true);
    });
    if (saveOnFinish) {
      node.addEventListener('change', () => {
        pushHistory();
        scheduleSizeMeter();
      });
    }
  }

  // Headline controls
  bindInput('headText', 'input', n => { state.headline.text = n.value; }, true);
  bindInput('headFont', 'change', n => { state.headline.font = n.value; });
  for (const [id, val] of [['headAlignLeft', 'left'], ['headAlignCenter', 'center'], ['headAlignRight', 'right']]) {
    el(id).addEventListener('click', () => {
      state.headline.align = val;
      syncControls();
      commit(true);
    });
  }
  bindInput('headSize', 'input', n => { state.headline.size = Number(n.value); el('headSizeVal').textContent = n.value; }, true);
  bindInput('headTilt', 'input', n => { state.headline.tilt = Number(n.value); el('headTiltVal').textContent = n.value + '°'; }, true);
  bindInput('headLineGap', 'input', n => { state.headline.lineHeight = Number(n.value) / 100; el('headLineGapVal').textContent = (Number(n.value) / 100).toFixed(2); }, true);
  bindInput('headColor', 'input', n => { state.headline.color = n.value; }, true);
  bindInput('headGrad', 'change', n => { state.headline.useGradient = n.checked; });
  bindInput('headUpper', 'change', n => { state.headline.uppercase = n.checked; });
  bindInput('headInnerColor', 'input', n => { state.headline.innerColor = n.value; }, true);
  bindInput('headInnerWidth', 'input', n => { state.headline.innerStroke = Number(n.value); el('headInnerWidthVal').textContent = n.value; }, true);
  bindInput('headOuterColor', 'input', n => { state.headline.outerColor = n.value; }, true);
  bindInput('headOuterWidth', 'input', n => { state.headline.outerStroke = Number(n.value); el('headOuterWidthVal').textContent = n.value; }, true);
  bindInput('headShadow', 'input', n => { state.headline.shadow = Number(n.value); el('headShadowVal').textContent = n.value; }, true);

  // Subline controls
  bindInput('subText', 'input', n => { state.subline.text = n.value; }, true);
  bindInput('subSize', 'input', n => { state.subline.size = Number(n.value); el('subSizeVal').textContent = n.value; }, true);
  bindInput('subColor', 'input', n => { state.subline.color = n.value; }, true);
  bindInput('subInnerColor', 'input', n => { state.subline.innerColor = n.value; }, true);
  bindInput('subInnerWidth', 'input', n => { state.subline.innerStroke = Number(n.value); el('subInnerWidthVal').textContent = n.value; }, true);

  // Badge controls
  bindInput('badgeShow', 'change', n => { state.badge.show = n.checked; });
  bindInput('badgeText', 'input', n => { state.badge.text = n.value; }, true);
  bindInput('badgeBgColor', 'input', n => { state.badge.bgColor = n.value; }, true);
  bindInput('badgeTextColor', 'input', n => { state.badge.textColor = n.value; }, true);

  // Subject controls
  el('uploadSubjectBtn').addEventListener('click', () => el('subjectFileInput').click());
  el('subjectFileInput').addEventListener('change', ev => {
    const file = ev.target.files?.[0];
    if (file) handleImageFile(file, 'subject');
    ev.target.value = '';
  });
  el('sampleSubjectBtn').addEventListener('click', () => {
    state.subject.visible = true;
    state.subject.source = 'sample';
    state.subject.version = (state.subject.version || 0) + 1;
    ThumbnailComposer.invalidateCache();
    syncControls();
    commit(true);
  });
  el('clearSubjectBtn').addEventListener('click', () => {
    state.subject.visible = false;
    syncControls();
    commit(true);
  });
  el('subMask').addEventListener('change', ev => {
    state.subject.mask = ev.target.value;
    syncControls();
    commit(true);
  });
  bindInput('subKeyColor', 'input', n => { state.subject.keyColor = n.value; }, true);
  el('pickCornerBtn').addEventListener('click', () => {
    const imgSource = state.subject.source === 'custom' ? assets.subjectImage : null;
    if (!imgSource) return;
    state.subject.keyColor = ThumbnailComposer.sampleCornerColor(imgSource);
    syncControls();
    commit(true);
  });
  bindInput('subTolerance', 'input', n => { state.subject.tolerance = Number(n.value); el('subToleranceVal').textContent = n.value; }, true);
  bindInput('subFeather', 'input', n => { state.subject.feather = Number(n.value); el('subFeatherVal').textContent = n.value; }, true);
  bindInput('subStrokeWidth', 'input', n => { state.subject.strokeWidth = Number(n.value); el('subStrokeWidthVal').textContent = n.value; }, true);
  bindInput('subStrokeColor', 'input', n => { state.subject.strokeColor = n.value; }, true);
  bindInput('subGlowSize', 'input', n => { state.subject.glowSize = Number(n.value); el('subGlowSizeVal').textContent = n.value; }, true);
  bindInput('subGlowColor', 'input', n => { state.subject.glowColor = n.value; }, true);
  bindInput('subScale', 'input', n => { state.subject.scale = Number(n.value); el('subScaleVal').textContent = n.value + '%'; }, true);
  bindInput('subBright', 'input', n => { state.subject.brightness = Number(n.value); el('subBrightVal').textContent = n.value; }, true);
  bindInput('subContrast', 'input', n => { state.subject.contrast = Number(n.value); el('subContrastVal').textContent = n.value; }, true);
  bindInput('subSat', 'input', n => { state.subject.saturation = Number(n.value); el('subSatVal').textContent = n.value; }, true);

  for (const [id, hex] of [['swWhite', '#ffffff'], ['swGold', '#f5c451'], ['swCyan', '#38bdf8'], ['swRed', '#ef4444']]) {
    el(id).addEventListener('click', () => {
      state.subject.strokeColor = hex;
      syncControls();
      commit(true);
    });
  }
  for (const [id, hex] of [['glGold', '#f5c451'], ['glCyan', '#38bdf8'], ['glCoral', '#fb7185'], ['glWhite', '#ffffff']]) {
    el(id).addEventListener('click', () => {
      state.subject.glowColor = hex;
      syncControls();
      commit(true);
    });
  }
  el('subFlipBtn').addEventListener('click', () => {
    state.subject.flipX = !state.subject.flipX;
    syncControls();
    commit(true);
  });
  el('subCenterBtn').addEventListener('click', () => {
    state.subject.x = 74;
    state.subject.y = 58;
    state.subject.scale = 106;
    syncControls();
    commit(true);
    flashSelectionBox();
  });

  // Backdrop controls
  el('uploadBgBtn').addEventListener('click', () => el('bgFileInput').click());
  el('bgFileInput').addEventListener('change', ev => {
    const file = ev.target.files?.[0];
    if (file) handleImageFile(file, 'backdrop');
    ev.target.value = '';
  });
  el('clearBgBtn').addEventListener('click', () => {
    assets.bgImage = null;
    assets.bgDataUrl = null;
    ThumbnailComposer.invalidateCache();
    commit(true);
  });
  el('flipBgBtn').addEventListener('click', () => {
    state.bg.flipX = !state.bg.flipX;
    syncControls();
    commit(true);
  });
  el('bgStyle').addEventListener('change', ev => {
    state.bg.style = ev.target.value;
    assets.bgImage = null;
    assets.bgDataUrl = null;
    if (ev.target.value === 'dark-grid') { state.bg.colorA = '#1d242b'; state.bg.colorB = '#11171b'; }
    else if (ev.target.value === 'espresso') { state.bg.colorA = '#3b241d'; state.bg.colorB = '#1a110f'; }
    else if (ev.target.value === 'teal') { state.bg.colorA = '#102a30'; state.bg.colorB = '#0b181d'; }
    else if (ev.target.value === 'split') { state.bg.colorA = '#1e2428'; state.bg.colorB = '#27473b'; }
    else if (ev.target.value === 'paper') { state.bg.colorA = '#f2efe7'; state.bg.colorB = '#dfd9cc'; }
    ThumbnailComposer.invalidateCache();
    syncControls();
    commit(true);
  });
  bindInput('bgColorA', 'input', n => { state.bg.colorA = n.value; }, true);
  bindInput('bgColorB', 'input', n => { state.bg.colorB = n.value; }, true);
  bindInput('bgBlur', 'input', n => { state.bg.blur = Number(n.value); el('bgBlurVal').textContent = n.value; }, true);
  bindInput('bgDim', 'input', n => { state.bg.dim = Number(n.value); el('bgDimVal').textContent = n.value + '%'; }, true);
  bindInput('bgVig', 'input', n => { state.bg.vignette = Number(n.value); el('bgVigVal').textContent = n.value + '%'; }, true);

  // Project JSON backup / restore
  el('exportJsonBtn').addEventListener('click', () => {
    const payload = {
      app: 'thumbnail-composer',
      version: RELEASE,
      exportedAt: new Date().toISOString(),
      state,
      images: {
        bg: assets.bgDataUrl,
        subject: assets.subjectDataUrl
      }
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerDownload(blob, 'thumbnail-composer-backup.json');
    toast(t('toastBackupSaved'));
  });
  el('importJsonBtn').addEventListener('click', () => el('jsonFileInput').click());
  el('jsonFileInput').addEventListener('change', async ev => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || parsed.app !== 'thumbnail-composer' || !parsed.state) {
        throw Error('Bad backup schema');
      }
      const next = sanitizeState(parsed.state, currentLang);
      const nextBg = parsed.images?.bg ? await loadImageFromDataUrl(parsed.images.bg) : null;
      const nextSub = parsed.images?.subject ? await loadImageFromDataUrl(parsed.images.subject) : null;
      assets.bgImage = nextBg;
      assets.bgDataUrl = nextBg ? parsed.images.bg : null;
      assets.subjectImage = nextSub;
      assets.subjectDataUrl = nextSub ? parsed.images.subject : null;
      if (next.subject.source === 'custom' && !nextSub) next.subject.source = 'sample';
      state = next;
      ThumbnailComposer.invalidateCache();
      syncControls();
      commit(true);
      toast(t('toastBackupLoaded'));
    } catch {
      toast(t('toastBackupInvalid'));
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', ev => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (!typing && (ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      if (ev.shiftKey) el('redoBtn').click();
      else el('undoBtn').click();
      return;
    }
    if (document.activeElement === canvas && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) {
      ev.preventDefault();
      const layer = getLayerObj(selectedLayer);
      if (!layer) return;
      const step = ev.shiftKey ? 2 : 0.6;
      if (ev.key === 'ArrowLeft') layer.x = Math.max(2, layer.x - step);
      if (ev.key === 'ArrowRight') layer.x = Math.min(98, layer.x + step);
      if (ev.key === 'ArrowUp') layer.y = Math.max(2, layer.y - step);
      if (ev.key === 'ArrowDown') layer.y = Math.min(108, layer.y + step);
      flashSelectionBox();
      commit(true);
    }
  });

  // Initialize
  loadInitialState();
  populateLanguageMenu();
  applyLanguage(currentLang);
  syncControls();
  history = [cloneState(state)];
  historyIdx = 0;
  updateUndoRedo();
  scheduleSizeMeter();
})();
