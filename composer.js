'use strict';

// Pure Canvas 2D thumbnail rendering engine (1280x720, zero external deps, iOS Safari safe).
const ThumbnailComposer = (() => {
  const W = 1280;
  const H = 720;

  const FONTS = {
    impact: "Impact, 'Arial Black', 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans TC', sans-serif",
    heavy: "'Arial Black', 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans TC', system-ui, sans-serif",
    clean: "system-ui, -apple-system, 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans TC', sans-serif",
    serif: "Georgia, 'Times New Roman', 'Noto Serif TC', 'PMingLiU', serif",
    mono: "ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, monospace"
  };

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Reusable offscreen buffers keep Safari memory flat during slider drags.
  const buf = {
    bg: makeCanvas(W, H),
    blurA: makeCanvas(320, 180),
    blurB: makeCanvas(160, 90),
    subRaw: makeCanvas(1, 1),
    subMask: makeCanvas(1, 1),
    subTint: makeCanvas(1, 1),
    subGlow: makeCanvas(320, 180),
    subGlowB: makeCanvas(160, 90),
    sample: null,
    subCacheKey: '',
    bgCacheKey: '',
    glowCacheKey: ''
  };

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#000000').replace('#', '');
    const full = clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16) || 0;
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  }

  function lightenHex(hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    if (amt >= 0) {
      return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
    }
    const f = 1 + amt;
    return rgbToHex(r * f, g * f, b * f);
  }

  // Generate an editorial studio portrait cutout so outline & rim glow work out of the box.
  function getSampleSubject() {
    if (buf.sample) return buf.sample;
    const sw = 640;
    const sh = 740;
    const c = makeCanvas(sw, sh);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, sw, sh);

    // Subtle soft studio rim back-fill inside silhouette
    ctx.save();

    // Shoulders & tailored jacket silhouette
    const jacketGrad = ctx.createLinearGradient(120, 410, 520, 740);
    jacketGrad.addColorStop(0, '#2a363c');
    jacketGrad.addColorStop(0.55, '#192226');
    jacketGrad.addColorStop(1, '#0f1417');
    ctx.fillStyle = jacketGrad;
    ctx.beginPath();
    ctx.moveTo(46, 740);
    ctx.quadraticCurveTo(56, 540, 178, 466);
    ctx.quadraticCurveTo(244, 434, 266, 420);
    ctx.lineTo(374, 420);
    ctx.quadraticCurveTo(396, 434, 462, 466);
    ctx.quadraticCurveTo(584, 540, 594, 740);
    ctx.closePath();
    ctx.fill();

    // Inner crew shirt V-panel
    const shirtGrad = ctx.createLinearGradient(250, 430, 390, 680);
    shirtGrad.addColorStop(0, '#e8e5dc');
    shirtGrad.addColorStop(1, '#b8b3a6');
    ctx.fillStyle = shirtGrad;
    ctx.beginPath();
    ctx.moveTo(256, 422);
    ctx.lineTo(384, 422);
    ctx.lineTo(348, 690);
    ctx.lineTo(292, 690);
    ctx.closePath();
    ctx.fill();

    // Jacket lapel lines
    ctx.strokeStyle = '#3a4952';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(258, 426);
    ctx.lineTo(294, 610);
    ctx.lineTo(260, 740);
    ctx.moveTo(382, 426);
    ctx.lineTo(346, 610);
    ctx.lineTo(380, 740);
    ctx.stroke();

    // Neck
    const neckGrad = ctx.createLinearGradient(268, 340, 372, 445);
    neckGrad.addColorStop(0, '#c89e7c');
    neckGrad.addColorStop(0.5, '#d6ad8c');
    neckGrad.addColorStop(1, '#9d7458');
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.moveTo(272, 344);
    ctx.lineTo(368, 344);
    ctx.lineTo(376, 442);
    ctx.quadraticCurveTo(320, 476, 264, 442);
    ctx.closePath();
    ctx.fill();

    // Neck shadow under chin
    ctx.fillStyle = 'rgba(58,34,20,0.28)';
    ctx.beginPath();
    ctx.ellipse(320, 360, 56, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.fillStyle = '#c29674';
    ctx.beginPath();
    ctx.ellipse(222, 248, 17, 30, -0.14, 0, Math.PI * 2);
    ctx.ellipse(418, 248, 17, 30, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Head base
    const faceGrad = ctx.createLinearGradient(232, 128, 412, 368);
    faceGrad.addColorStop(0, '#e0b796');
    faceGrad.addColorStop(0.58, '#d4a683');
    faceGrad.addColorStop(1, '#a97b5c');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.moveTo(228, 224);
    ctx.bezierCurveTo(224, 124, 416, 124, 412, 224);
    ctx.bezierCurveTo(410, 306, 372, 370, 320, 374);
    ctx.bezierCurveTo(268, 370, 230, 306, 228, 224);
    ctx.closePath();
    ctx.fill();

    // Soft side highlight for photographic depth
    const cheek = ctx.createRadialGradient(272, 230, 12, 272, 230, 96);
    cheek.addColorStop(0, 'rgba(255,242,226,0.22)');
    cheek.addColorStop(1, 'rgba(255,242,226,0)');
    ctx.fillStyle = cheek;
    ctx.fillRect(190, 130, 260, 260);

    // Sculpted hair silhouette (sits cleanly beneath headphones and frames forehead)
    const hairGrad = ctx.createLinearGradient(210, 88, 430, 260);
    hairGrad.addColorStop(0, '#2c2f34');
    hairGrad.addColorStop(0.5, '#191b1f');
    hairGrad.addColorStop(1, '#101114');
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.moveTo(222, 236);
    ctx.quadraticCurveTo(206, 152, 238, 114);
    ctx.quadraticCurveTo(292, 66, 376, 90);
    ctx.quadraticCurveTo(432, 114, 424, 188);
    ctx.quadraticCurveTo(422, 214, 412, 236);
    ctx.quadraticCurveTo(398, 184, 374, 174);
    ctx.quadraticCurveTo(344, 162, 318, 176);
    ctx.quadraticCurveTo(286, 162, 258, 176);
    ctx.quadraticCurveTo(234, 186, 222, 236);
    ctx.closePath();
    ctx.fill();

    // Subtle soft bangs highlight
    ctx.strokeStyle = 'rgba(255,248,232,0.16)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 134);
    ctx.quadraticCurveTo(320, 108, 382, 134);
    ctx.stroke();

    // Minimalist eyebrows beneath fringe
    ctx.strokeStyle = 'rgba(32,30,30,0.55)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(260, 202);
    ctx.quadraticCurveTo(278, 196, 298, 202);
    ctx.moveTo(342, 202);
    ctx.quadraticCurveTo(362, 196, 380, 202);
    ctx.stroke();

    // Studio headphones band + cups (iconic creator silhouette cue)
    ctx.strokeStyle = '#1b2024';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(320, 216, 116, Math.PI * 1.07, Math.PI * 1.93);
    ctx.stroke();
    ctx.strokeStyle = '#47545c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(320, 216, 122, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    for (const side of [-1, 1]) {
      const cx = 320 + side * 112;
      ctx.fillStyle = '#20272c';
      ctx.beginPath();
      ctx.ellipse(cx, 246, 22, 44, side * -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38444c';
      ctx.beginPath();
      ctx.ellipse(cx + side * 4, 246, 12, 30, side * -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Minimalist editorial glasses frames
    ctx.strokeStyle = '#181a1d';
    ctx.lineWidth = 6;
    ctx.fillStyle = 'rgba(220,235,240,0.12)';
    for (const gx of [254, 336]) {
      ctx.beginPath();
      ctx.roundRect(gx, 214, 52, 36, 9);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(306, 228);
    ctx.lineTo(336, 228);
    ctx.stroke();

    // Subtle lens glint
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(264, 224);
    ctx.lineTo(276, 238);
    ctx.moveTo(346, 224);
    ctx.lineTo(358, 238);
    ctx.stroke();

    // Subtle rim light stroke on left face edge
    ctx.strokeStyle = 'rgba(255,232,185,0.34)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(234, 250);
    ctx.quadraticCurveTo(236, 326, 290, 362);
    ctx.stroke();

    // Clean warm-light shoulder highlight
    ctx.strokeStyle = 'rgba(255,244,214,0.2)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(74, 620);
    ctx.quadraticCurveTo(96, 518, 190, 466);
    ctx.stroke();

    ctx.restore();
    buf.sample = c;
    return c;
  }

  // Cross-browser smooth blur via downscale-upscale ping-pong (100% iOS Safari safe).
  function drawBlurred(targetCtx, source, x, y, w, h, radius) {
    if (radius <= 0.5) {
      targetCtx.drawImage(source, x, y, w, h);
      return;
    }
    const factor = clamp(Math.round(radius / 3) + 1, 2, 16);
    const aw = Math.max(16, Math.round(w / factor));
    const ah = Math.max(9, Math.round(h / factor));
    const bw = Math.max(12, Math.round(aw * 0.6));
    const bh = Math.max(7, Math.round(ah * 0.6));
    if (buf.blurA.width !== aw || buf.blurA.height !== ah) {
      buf.blurA.width = aw;
      buf.blurA.height = ah;
    }
    if (buf.blurB.width !== bw || buf.blurB.height !== bh) {
      buf.blurB.width = bw;
      buf.blurB.height = bh;
    }
    const a = buf.blurA.getContext('2d');
    const b = buf.blurB.getContext('2d');
    a.imageSmoothingEnabled = true;
    b.imageSmoothingEnabled = true;
    a.clearRect(0, 0, aw, ah);
    a.drawImage(source, 0, 0, aw, ah);
    b.clearRect(0, 0, bw, bh);
    b.drawImage(buf.blurA, 0, 0, bw, bh);
    a.clearRect(0, 0, aw, ah);
    a.drawImage(buf.blurB, 0, 0, aw, ah);
    targetCtx.save();
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.drawImage(buf.blurA, x, y, w, h);
    targetCtx.restore();
  }

  function applyColorAdjust(ctx, w, h, brightness, contrast, saturation) {
    if (brightness === 100 && contrast === 100 && saturation === 100) return;
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const bri = brightness / 100;
    const con = contrast / 100;
    const sat = saturation / 100;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      let r = d[i] * bri;
      let g = d[i + 1] * bri;
      let b = d[i + 2] * bri;
      r = (r - 128) * con + 128;
      g = (g - 128) * con + 128;
      b = (b - 128) * con + 128;
      if (sat !== 1) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = lum + (r - lum) * sat;
        g = lum + (g - lum) * sat;
        b = lum + (b - lum) * sat;
      }
      d[i] = clamp(r, 0, 255);
      d[i + 1] = clamp(g, 0, 255);
      d[i + 2] = clamp(b, 0, 255);
    }
    ctx.putImageData(img, 0, 0);
  }

  function drawCover(ctx, source, w, h, flipX) {
    const sw = source.naturalWidth || source.width;
    const sh = source.naturalHeight || source.height;
    if (!sw || !sh) return;
    const scale = Math.max(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.save();
    if (flipX) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  function renderBackground(ctx, state, bgImage) {
    const bg = state.bg;
    const key = [
      bgImage ? 'img' : 'style',
      bgImage ? (bgImage.width || bgImage.naturalWidth) : 0,
      bg.style, bg.colorA, bg.colorB, bg.blur, bg.dim, bg.vignette, bg.flipX
    ].join('|');

    if (buf.bgCacheKey !== key) {
      const bctx = buf.bg.getContext('2d');
      bctx.clearRect(0, 0, W, H);
      if (bgImage) {
        const tmp = makeCanvas(W, H);
        drawCover(tmp.getContext('2d'), bgImage, W, H, bg.flipX);
        drawBlurred(bctx, tmp, 0, 0, W, H, bg.blur);
      } else {
        const g = bctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, bg.colorA);
        g.addColorStop(1, bg.colorB);
        bctx.fillStyle = g;
        bctx.fillRect(0, 0, W, H);

        if (bg.style === 'dark-grid') {
          // Subtle architectural grid lines + soft studio key light
          const keyLight = bctx.createRadialGradient(W * 0.72, H * 0.44, 40, W * 0.72, H * 0.44, 620);
          keyLight.addColorStop(0, 'rgba(245,196,81,0.16)');
          keyLight.addColorStop(1, 'rgba(245,196,81,0)');
          bctx.fillStyle = keyLight;
          bctx.fillRect(0, 0, W, H);

          bctx.strokeStyle = 'rgba(255,255,255,0.055)';
          bctx.lineWidth = 1.5;
          for (let x = 80; x < W; x += 80) {
            bctx.beginPath();
            bctx.moveTo(x, 0);
            bctx.lineTo(x, H);
            bctx.stroke();
          }
          for (let y = 80; y < H; y += 80) {
            bctx.beginPath();
            bctx.moveTo(0, y);
            bctx.lineTo(W, y);
            bctx.stroke();
          }
        } else if (bg.style === 'espresso') {
          const sun = bctx.createRadialGradient(W * 0.76, H * 0.34, 20, W * 0.76, H * 0.34, 580);
          sun.addColorStop(0, 'rgba(255,199,138,0.28)');
          sun.addColorStop(1, 'rgba(255,199,138,0)');
          bctx.fillStyle = sun;
          bctx.fillRect(0, 0, W, H);
          bctx.strokeStyle = 'rgba(255,244,224,0.06)';
          bctx.lineWidth = 2;
          bctx.beginPath();
          bctx.arc(W * 0.75, H * 0.5, 290, 0, Math.PI * 2);
          bctx.arc(W * 0.75, H * 0.5, 420, 0, Math.PI * 2);
          bctx.stroke();
        } else if (bg.style === 'teal') {
          const rim = bctx.createRadialGradient(W * 0.72, H * 0.45, 30, W * 0.72, H * 0.45, 620);
          rim.addColorStop(0, 'rgba(56,189,248,0.24)');
          rim.addColorStop(1, 'rgba(56,189,248,0)');
          bctx.fillStyle = rim;
          bctx.fillRect(0, 0, W, H);
          bctx.fillStyle = 'rgba(255,255,255,0.045)';
          for (let x = 32; x < W; x += 64) {
            for (let y = 32; y < H; y += 64) {
              bctx.fillRect(x - 1.5, y - 1.5, 3, 3);
            }
          }
        } else if (bg.style === 'split') {
          bctx.save();
          bctx.beginPath();
          bctx.moveTo(W * 0.56, 0);
          bctx.lineTo(W, 0);
          bctx.lineTo(W, H);
          bctx.lineTo(W * 0.46, H);
          bctx.closePath();
          bctx.fillStyle = bg.colorB;
          bctx.fill();
          bctx.restore();
          bctx.strokeStyle = 'rgba(255,255,255,0.35)';
          bctx.lineWidth = 6;
          bctx.beginPath();
          bctx.moveTo(W * 0.56, 0);
          bctx.lineTo(W * 0.46, H);
          bctx.stroke();
        } else if (bg.style === 'paper') {
          bctx.strokeStyle = 'rgba(30,36,32,0.05)';
          bctx.lineWidth = 1;
          for (let y = 48; y < H; y += 48) {
            bctx.beginPath();
            bctx.moveTo(0, y);
            bctx.lineTo(W, y);
            bctx.stroke();
          }
        }
      }

      if (bg.dim > 0) {
        bctx.fillStyle = `rgba(8,10,12,${(bg.dim / 100).toFixed(3)})`;
        bctx.fillRect(0, 0, W, H);
      }

      if (bg.vignette > 0) {
        const vig = bctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.68);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, `rgba(0,0,0,${((bg.vignette / 100) * 0.85).toFixed(3)})`);
        bctx.fillStyle = vig;
        bctx.fillRect(0, 0, W, H);
      }

      buf.bgCacheKey = key;
    }
    ctx.drawImage(buf.bg, 0, 0);
  }

  function sampleCornerColor(image) {
    if (!image) return '#22aa44';
    const sw = image.naturalWidth || image.width;
    const sh = image.naturalHeight || image.height;
    const c = makeCanvas(Math.min(64, sw), Math.min(64, sh));
    const ctx = c.getContext('2d');
    ctx.drawImage(image, 0, 0, c.width, c.height);
    const pts = [
      ctx.getImageData(2, 2, 1, 1).data,
      ctx.getImageData(c.width - 3, 2, 1, 1).data,
      ctx.getImageData(2, Math.floor(c.height * 0.25), 1, 1).data,
      ctx.getImageData(c.width - 3, Math.floor(c.height * 0.25), 1, 1).data
    ];
    let r = 0, g = 0, b = 0;
    for (const p of pts) {
      r += p[0];
      g += p[1];
      b += p[2];
    }
    return rgbToHex(r / pts.length, g / pts.length, b / pts.length);
  }

  // Process subject image (cutout mask, chroma key, color adjust) with padded canvas for stroke/glow.
  function prepareSubjectBuffer(subState, source) {
    const sw = source.naturalWidth || source.width;
    const sh = source.naturalHeight || source.height;
    const maxDim = 660;
    const fit = Math.min(1, maxDim / Math.max(sw, sh));
    const rw = Math.max(1, Math.round(sw * fit));
    const rh = Math.max(1, Math.round(sh * fit));
    const pad = 76;

    const key = [
      subState.source, sw, sh,
      subState.mask, subState.keyColor, subState.tolerance, subState.feather,
      subState.brightness, subState.contrast, subState.saturation,
      subState.strokeWidth, subState.strokeColor,
      subState.glowSize, subState.glowColor,
      subState.version || 0
    ].join('|');

    if (buf.subCacheKey === key) return { canvas: buf.subRaw, w: buf.subRaw.width, h: buf.subRaw.height, pad, rw, rh };

    const tw = rw + pad * 2;
    const th = rh + pad * 2;
    buf.subMask.width = tw;
    buf.subMask.height = th;
    buf.subTint.width = tw;
    buf.subTint.height = th;
    buf.subRaw.width = tw;
    buf.subRaw.height = th;

    const mctx = buf.subMask.getContext('2d');
    mctx.clearRect(0, 0, tw, th);

    // Apply shape mask if requested
    mctx.save();
    if (subState.mask === 'rounded') {
      mctx.beginPath();
      mctx.roundRect(pad, pad, rw, rh, Math.min(rw, rh) * 0.14);
      mctx.clip();
    } else if (subState.mask === 'circle') {
      const r = Math.min(rw, rh) * 0.48;
      mctx.beginPath();
      mctx.arc(pad + rw / 2, pad + rh / 2, r, 0, Math.PI * 2);
      mctx.clip();
    }
    mctx.drawImage(source, pad, pad, rw, rh);
    mctx.restore();

    // Lightweight chroma-key removal (zero 40MB AI model, runs instantaneously)
    if (subState.mask === 'chroma') {
      const [kr, kg, kb] = hexToRgb(subState.keyColor);
      const tol = subState.tolerance * 4.4; // max Euclidean ~441
      const soft = Math.max(8, subState.feather * 2.2);
      const img = mctx.getImageData(pad, pad, rw, rh);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const dr = d[i] - kr;
        const dg = d[i + 1] - kg;
        const db = d[i + 2] - kb;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist <= tol) {
          d[i + 3] = 0;
        } else if (dist < tol + soft) {
          d[i + 3] = Math.round(d[i + 3] * ((dist - tol) / soft));
        }
      }
      mctx.putImageData(img, pad, pad);
    }

    // Apply color adjustments only to subject region
    applyColorAdjust(mctx, tw, th, subState.brightness, subState.contrast, subState.saturation);

    const out = buf.subRaw.getContext('2d');
    out.clearRect(0, 0, tw, th);

    // 1. Soft Outer Rim Glow (downscale/upscale tint halo — smooth on all browsers)
    if (subState.glowSize > 0) {
      const tctx = buf.subTint.getContext('2d');
      tctx.clearRect(0, 0, tw, th);
      tctx.drawImage(buf.subMask, 0, 0);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = subState.glowColor;
      tctx.fillRect(0, 0, tw, th);
      tctx.globalCompositeOperation = 'source-over';

      const spread = subState.glowSize;
      const gSteps = Math.max(2, Math.min(8, Math.round(spread / 6)));
      const gw = Math.max(32, Math.round(tw / (2 + spread * 0.14)));
      const gh = Math.max(32, Math.round(th / (2 + spread * 0.14)));
      buf.subGlow.width = gw;
      buf.subGlow.height = gh;
      const gctx = buf.subGlow.getContext('2d');
      gctx.clearRect(0, 0, gw, gh);
      gctx.imageSmoothingEnabled = true;
      // Slightly thicken tint inside glow buffer so halo reads vividly
      const dirs = 8;
      const rMini = (spread * 0.22) * (gw / tw);
      for (let i = 0; i < dirs; i++) {
        const ang = (Math.PI * 2 * i) / dirs;
        gctx.drawImage(buf.subTint, Math.cos(ang) * rMini, Math.sin(ang) * rMini, gw, gh);
      }
      gctx.drawImage(buf.subTint, 0, 0, gw, gh);

      buf.subGlowB.width = Math.max(16, Math.round(gw * 0.55));
      buf.subGlowB.height = Math.max(16, Math.round(gh * 0.55));
      const gb = buf.subGlowB.getContext('2d');
      gb.clearRect(0, 0, buf.subGlowB.width, buf.subGlowB.height);
      gb.drawImage(buf.subGlow, 0, 0, buf.subGlowB.width, buf.subGlowB.height);
      gctx.clearRect(0, 0, gw, gh);
      gctx.drawImage(buf.subGlowB, 0, 0, gw, gh);

      out.save();
      out.globalAlpha = clamp(0.45 + gSteps * 0.08, 0.45, 0.95);
      out.imageSmoothingEnabled = true;
      out.drawImage(buf.subGlow, 0, 0, tw, th);
      out.globalAlpha = clamp(0.28 + spread / 90, 0.28, 0.65);
      out.drawImage(buf.subGlow, 0, 0, tw, th);
      out.restore();
    }

    // 2. Crisp Solid Cutout Outline Stroke (radial dilation, zero miter spikes)
    if (subState.strokeWidth > 0) {
      const tctx = buf.subTint.getContext('2d');
      tctx.clearRect(0, 0, tw, th);
      tctx.drawImage(buf.subMask, 0, 0);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = subState.strokeColor;
      tctx.fillRect(0, 0, tw, th);
      tctx.globalCompositeOperation = 'source-over';

      const r = subState.strokeWidth * 0.9;
      const rings = r > 10 ? [r * 0.52, r] : [r];
      for (const rad of rings) {
        const steps = rad > 12 ? 20 : 14;
        for (let i = 0; i < steps; i++) {
          const ang = (Math.PI * 2 * i) / steps;
          out.drawImage(buf.subTint, Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
      }
    }

    // 3. Sharp foreground subject on top
    out.drawImage(buf.subMask, 0, 0);

    buf.subCacheKey = key;
    return { canvas: buf.subRaw, w: tw, h: th, pad, rw, rh };
  }

  function renderSubject(ctx, state, subjectImage) {
    const sub = state.subject;
    if (!sub.visible || sub.source === 'none') return null;
    const source = sub.source === 'custom' && subjectImage ? subjectImage : getSampleSubject();
    const packed = prepareSubjectBuffer(sub, source);
    const baseHeight = H * 0.98;
    const drawScale = (baseHeight / packed.rh) * (sub.scale / 100);
    const drawW = packed.w * drawScale;
    const drawH = packed.h * drawScale;
    const cx = (sub.x / 100) * W;
    const cy = (sub.y / 100) * H;

    ctx.save();
    ctx.translate(cx, cy);
    if (sub.flipX) ctx.scale(-1, 1);
    ctx.drawImage(packed.canvas, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    const visW = packed.rw * drawScale;
    const visH = packed.rh * drawScale;
    return { id: 'subject', x: cx - visW / 2, y: cy - visH / 2, w: visW, h: visH, cx, cy };
  }

  function measureSpaced(ctx, text, tracking) {
    if (!tracking || text.length <= 1) return ctx.measureText(text).width;
    let total = 0;
    const chars = Array.from(text);
    for (let i = 0; i < chars.length; i++) {
      total += ctx.measureText(chars[i]).width;
      if (i < chars.length - 1) total += tracking;
    }
    return total;
  }

  function paintSpacedText(ctx, text, x, y, tracking, mode) {
    if (!tracking || text.length <= 1) {
      if (mode === 'stroke') ctx.strokeText(text, x, y);
      else ctx.fillText(text, x, y);
      return;
    }
    const chars = Array.from(text);
    const total = measureSpaced(ctx, text, tracking);
    let cursor = x;
    if (ctx.textAlign === 'center') cursor = x - total / 2;
    else if (ctx.textAlign === 'right') cursor = x - total;
    const prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (const ch of chars) {
      if (mode === 'stroke') ctx.strokeText(ch, cursor, y);
      else ctx.fillText(ch, cursor, y);
      cursor += ctx.measureText(ch).width + tracking;
    }
    ctx.textAlign = prevAlign;
  }

  function renderTextLayer(ctx, layer, id) {
    const raw = layer.text || '';
    if (!raw.trim()) return null;
    const content = layer.uppercase ? raw.toUpperCase() : raw;
    const lines = content.split(/\r?\n/);
    const fontStack = FONTS[layer.font] || FONTS.heavy;
    const fontSize = clamp(layer.size, 18, 240);
    const lh = fontSize * (layer.lineHeight || 1.04);
    const tracking = layer.letterSpacing || 0;
    const cx = (layer.x / 100) * W;
    const cy = (layer.y / 100) * H;
    const tiltRad = ((layer.tilt || 0) * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tiltRad);
    ctx.font = `900 ${fontSize}px ${fontStack}`;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.miterLimit = 2;

    const widths = lines.map(line => measureSpaced(ctx, line, tracking));
    const maxW = Math.max(40, ...widths);
    const totalH = lines.length * lh;
    const topY = -totalH / 2 + lh / 2;
    const align = layer.align || 'left';
    ctx.textAlign = align;
    const anchorX = align === 'left' ? -maxW / 2 : align === 'right' ? maxW / 2 : 0;

    const innerW = Math.max(0, layer.innerStroke || 0);
    const outerW = Math.max(0, layer.outerStroke || 0);
    const shadow = Math.max(0, layer.shadow || 0);

    // 1. Hard drop shadow behind outer border
    if (shadow > 0) {
      ctx.save();
      ctx.translate(shadow * 0.5, shadow * 0.72);
      ctx.globalAlpha = 0.72;
      const shWidth = (innerW + outerW) * 2;
      ctx.strokeStyle = '#050709';
      ctx.fillStyle = '#050709';
      if (shWidth > 0) {
        ctx.lineWidth = shWidth;
        lines.forEach((line, i) => paintSpacedText(ctx, line, anchorX, topY + i * lh, tracking, 'stroke'));
      }
      lines.forEach((line, i) => paintSpacedText(ctx, line, anchorX, topY + i * lh, tracking, 'fill'));
      ctx.restore();
    }

    // 2. Outer stroke ring (wider second border)
    if (outerW > 0) {
      ctx.strokeStyle = layer.outerColor || '#ffffff';
      ctx.lineWidth = (innerW + outerW) * 2;
      lines.forEach((line, i) => paintSpacedText(ctx, line, anchorX, topY + i * lh, tracking, 'stroke'));
    }

    // 3. Inner stroke ring
    if (innerW > 0) {
      ctx.strokeStyle = layer.innerColor || '#111111';
      ctx.lineWidth = innerW * 2;
      lines.forEach((line, i) => paintSpacedText(ctx, line, anchorX, topY + i * lh, tracking, 'stroke'));
    }

    // 4. Primary fill (solid or crisp vertical gradient)
    if (layer.useGradient) {
      const grad = ctx.createLinearGradient(0, -totalH / 2, 0, totalH / 2);
      grad.addColorStop(0, layer.color);
      grad.addColorStop(1, lightenHex(layer.color, -0.26));
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = layer.color;
    }
    lines.forEach((line, i) => paintSpacedText(ctx, line, anchorX, topY + i * lh, tracking, 'fill'));
    ctx.restore();

    const pad = innerW + outerW + 10;
    return {
      id,
      x: cx - maxW / 2 - pad,
      y: cy - totalH / 2 - pad,
      w: maxW + pad * 2,
      h: totalH + pad * 2,
      cx,
      cy
    };
  }

  function renderBadge(ctx, badge) {
    if (!badge.show || !badge.text.trim()) return null;
    const text = badge.text.trim();
    const fontSize = clamp(badge.size || 30, 18, 60);
    const cx = (badge.x / 100) * W;
    const cy = (badge.y / 100) * H;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((badge.tilt || 0) * Math.PI) / 180);
    ctx.font = `800 ${fontSize}px ${FONTS.heavy}`;
    const tw = ctx.measureText(text).width;
    const px = 22;
    const py = 12;
    const bw = tw + px * 2;
    const bh = fontSize + py * 2;
    ctx.fillStyle = badge.bgColor || '#f5c451';
    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = badge.textColor || '#14171a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 1);
    ctx.restore();
    return { id: 'badge', x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh, cx, cy };
  }

  function renderSafeZones(ctx, opts, activeBox, snapGuides, timestampText) {
    if (opts.grid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 8]);
      for (const f of [1 / 3, 2 / 3]) {
        ctx.beginPath();
        ctx.moveTo(W * f, 0);
        ctx.lineTo(W * f, H);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, H * f);
        ctx.lineTo(W, H * f);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(245,196,81,0.24)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(W / 2, 0);
      ctx.lineTo(W / 2, H);
      ctx.moveTo(0, H / 2);
      ctx.lineTo(W, H / 2);
      ctx.stroke();
      ctx.restore();
    }

    if (opts.progress) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(0, H - 10, W, 10);
      ctx.fillStyle = '#ff0033';
      ctx.fillRect(0, H - 10, W * 0.62, 10);
      ctx.restore();
    }

    if (opts.timestamp) {
      // Exact YouTube bottom-right safe zone indicator
      ctx.save();
      const label = timestampText || '12:34';
      ctx.font = `700 32px system-ui, -apple-system, sans-serif`;
      const tw = ctx.measureText(label).width;
      const pw = tw + 28;
      const ph = 48;
      const rx = W - 26 - pw;
      const ry = H - 24 - ph;
      // Subtle dashed warning halo around timestamp area
      ctx.strokeStyle = 'rgba(245,196,81,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(rx - 10, ry - 10, pw + 20, ph + 20);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(12,12,14,0.88)';
      ctx.beginPath();
      ctx.roundRect(rx, ry, pw, ph, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, rx + pw / 2, ry + ph / 2 + 1);
      ctx.restore();
    }

    if (snapGuides && (snapGuides.x !== null || snapGuides.y !== null)) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      if (snapGuides.x !== null) {
        ctx.beginPath();
        ctx.moveTo(snapGuides.x, 0);
        ctx.lineTo(snapGuides.x, H);
        ctx.stroke();
      }
      if (snapGuides.y !== null) {
        ctx.beginPath();
        ctx.moveTo(0, snapGuides.y);
        ctx.lineTo(W, snapGuides.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (activeBox) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(activeBox.x, activeBox.y, activeBox.w, activeBox.h);
      ctx.restore();
    }
  }

  function render(canvas, state, assets, options = {}) {
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    renderBackground(ctx, state, assets.bgImage);

    const boxes = [];
    const subBox = renderSubject(ctx, state, assets.subjectImage);
    if (subBox) boxes.push(subBox);

    const badgeBox = renderBadge(ctx, state.badge);
    if (badgeBox) boxes.push(badgeBox);

    const headBox = renderTextLayer(ctx, state.headline, 'headline');
    if (headBox) boxes.push(headBox);

    const subTextBox = renderTextLayer(ctx, state.subline, 'subline');
    if (subTextBox) boxes.push(subTextBox);

    if (options.showOverlays) {
      const activeBox = options.activeLayer
        ? boxes.find(b => b.id === options.activeLayer)
        : null;
      renderSafeZones(ctx, state.safeZone, activeBox, options.snapGuides, options.timestampText);
    }

    return boxes;
  }

  function hitTest(boxes, px, py) {
    // Reverse order so top-most text/badge layers grab pointer before subject
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
        return b.id;
      }
    }
    return null;
  }

  async function encodePng(state, assets) {
    const off = makeCanvas(W, H);
    render(off, state, assets, { showOverlays: false });
    return new Promise((resolve, reject) => {
      off.toBlob(blob => (blob ? resolve(blob) : reject(Error('PNG export failed'))), 'image/png');
    });
  }

  async function encodeJpgUnderLimit(state, assets, maxBytes = 2000000) {
    const off = makeCanvas(W, H);
    render(off, state, assets, { showOverlays: false });
    const steps = [0.92, 0.86, 0.8, 0.74, 0.68, 0.6, 0.52];
    let last = null;
    for (const q of steps) {
      const blob = await new Promise((resolve, reject) => {
        off.toBlob(b => (b ? resolve(b) : reject(Error('JPG export failed'))), 'image/jpeg', q);
      });
      last = { blob, quality: q, bytes: blob.size };
      if (blob.size <= maxBytes) return last;
    }
    return last;
  }

  function invalidateCache() {
    buf.subCacheKey = '';
    buf.bgCacheKey = '';
  }

  return {
    W,
    H,
    render,
    hitTest,
    sampleCornerColor,
    encodePng,
    encodeJpgUnderLimit,
    invalidateCache
  };
})();
