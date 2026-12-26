// The intro and the visible snowbanks share a frame loop. Pointer input is
// passive so the robots and media keep their normal drag and click behaviour.
export function mountSnow(canvas, toggle) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const host = canvas.parentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = !motion.matches;
  try {
    if (localStorage.getItem('jdv-snow') === 'off') enabled = false;
  } catch { /* private mode */ }

  let width, height, flakes, frame, last, visible = false;
  let pointer = null;
  let sparks = [];
  const banks = new Map();
  const inView = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const bank = banks.get(entry.target);
      if (entry.isIntersecting) inView.add(bank);
      else inView.delete(bank);
    }
    sync();
  });
  for (const media of document.querySelectorAll('.portrait, .pub-media, .reel')) {
    const bank = createBank(media, enabled);
    banks.set(bank.canvas, bank);
    observer.observe(bank.canvas);
  }

  function brush(e) {
    if (!enabled || e.target.closest?.('dialog, .lightbox, .nav')) return;
    for (const bank of inView) {
      const rect = bank.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top - ABOVE;
      if (x >= 0 && x <= rect.width && y >= -16 && y <= 13) {
        bank.clearPatch(x, e.type === 'pointerdown' ? 36 : 23);
      }
    }
  }
  document.addEventListener('pointermove', brush, { passive: true });
  document.addEventListener('pointerdown', brush, { passive: true });
  host.addEventListener('flurry', event => {
    if (!enabled || motion.matches || !visible) return;
    const { x, y } = event.detail || { x: width / 2, y: height * 0.52 };
    sparks = Array.from({ length: 38 }, () => ({
      x, y, vx: (Math.random() - 0.5) * 380, vy: -65 - Math.random() * 230,
      life: 0.5 + Math.random() * 0.5,
    }));
  });

  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.min(245, Math.ceil(width * height / 4900));
    flakes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width, y: Math.random() * height,
      vx: 0, vy: 0, phase: Math.random() * 6.28,
      depth: Math.random(), crystal: i % 13 === 0,
    }));
  }

  function needsFrame() {
    if (enabled) return visible || inView.size > 0;
    for (const bank of inView) if (bank.depth > 0) return true;
    return false;
  }

  function draw(now) {
    if (now - last >= 30) {
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      if (enabled && visible) drawIntro(now, dt);
      for (const bank of inView) bank.draw(dt, enabled);
      if (!needsFrame()) return;
    }
    frame = requestAnimationFrame(draw);
  }

  function drawIntro(now, dt) {
    ctx.clearRect(0, 0, width, height);
    const light = document.documentElement.dataset.themeResolved === 'light' && !host.classList.contains('climb-hero');
    if (sparks.length) {
      ctx.fillStyle = light ? '#995900' : '#ffda8c';
      sparks = sparks.filter(s => (s.life -= dt) > 0);
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += dt * 460;
        ctx.globalAlpha = s.life;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = ctx.strokeStyle = light ? '#4e9ccd' : '#e1f6ff';
    for (const f of flakes) {
      const sway = Math.sin(now * 0.0008 + f.phase);
      if (pointer && now - pointer.time < 250) {
        const dx = f.x - pointer.x, dy = f.y - pointer.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const push = Math.max(0, 1 - distance / pointer.radius) * pointer.force * dt;
        f.vx += dx / distance * push;
        f.vy += dy / distance * push;
      }
      f.x += (5 + sway * 16 + f.vx) * dt;
      f.y += (18 + f.depth * 36 + f.vy) * dt;
      f.vx *= Math.exp(-3 * dt);
      f.vy *= Math.exp(-3 * dt);
      if (f.y > height + 10 || f.y < -40) { f.y = -8; f.x = Math.random() * width; f.vy = 0; }
      if (f.x > width + 10) f.x = -9;
      if (f.x < -10) f.x = width + 9;

      ctx.globalAlpha = (light ? 0.17 : 0.21) + f.depth * (light ? 0.38 : 0.62);
      ctx.beginPath();
      if (f.crystal) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(sway + f.phase);
        ctx.scale(0.6 + f.depth * 0.6, 0.6 + f.depth * 0.6);
        for (let i = 0; i < 6; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.moveTo(0, 0); ctx.lineTo(0, 6);
          ctx.moveTo(-1.7, 5.2); ctx.lineTo(0, 3.5); ctx.lineTo(1.7, 5.2);
        }
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.arc(f.x, f.y, 0.6 + 1.7 * f.depth, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    canvas.hidden = !enabled;
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? 'Turn off snow' : 'Turn on snow';
    if (!enabled) {
      for (const bank of banks.values()) {
        if (!inView.has(bank) || motion.matches || document.hidden) bank.reset();
      }
    }
    if (!document.hidden && needsFrame()) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }

  function stir(e) {
    if (!enabled) return;
    const rect = host.getBoundingClientRect();
    const tap = e.type === 'pointerdown';
    pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top, time: performance.now(),
      radius: tap ? 200 : 125, force: tap ? 2100 : 880 };
  }

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem('jdv-snow', enabled ? 'on' : 'off'); } catch { /* private mode */ }
    sync();
  });
  motion.addEventListener('change', () => { if (motion.matches) { enabled = false; sync(); } });
  host.addEventListener('pointermove', stir, { passive: true });
  host.addEventListener('pointerdown', stir, { passive: true });
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(host);
  document.addEventListener('visibilitychange', sync);
  resize();
  sync();
}

// Coordinates are relative to the top of the picture. Only this narrow strip
// needs repainting, even when the picture below it is a playing video.
const ABOVE = 24, STRIP = ABOVE + 62;

function createBank(media, seed) {
  const canvas = document.createElement('canvas');
  canvas.className = 'snow-cap';
  canvas.setAttribute('aria-hidden', 'true');
  media.parentElement.append(canvas);
  const ctx = canvas.getContext('2d');
  const bank = { canvas, draw, reset, clearPatch, depth: 0 };
  let width, points = [], powder = [], flakes = [], snow;
  const phase = Math.random() * 6.28;
  let slip = 6 + Math.random() * 6;

  function resize() {
    const w = media.offsetWidth;
    if (!w) return;
    canvas.style.left = media.offsetLeft + 'px';
    canvas.style.top = media.offsetTop - ABOVE + 'px';
    if (w === width) return;
    width = w;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.style.width = width + 'px';
    canvas.style.height = STRIP + 'px';
    canvas.width = width * ratio;
    canvas.height = STRIP * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, ABOVE * ratio);
    snow = ctx.createLinearGradient(0, -7, 0, 4);
    snow.addColorStop(0, '#fff');
    snow.addColorStop(0.55, '#eaf7ff');
    snow.addColorStop(1, '#9dbbd4');

    // Follow the rounded corners and keep cleared patches through resizes.
    const radius = parseFloat(getComputedStyle(media).borderTopLeftRadius);
    const n = Math.ceil(width / 4);
    points = Array.from({ length: n + 1 }, (_, i) => {
      const x = 4 + (width - 8) * i / n;
      const edge = Math.min(x, width - x);
      const y = radius - Math.sqrt(radius ** 2 - Math.max(0, radius - edge) ** 2);
      const limit = 8 + 1.8 * Math.sin(x / 16 + phase) + 1.3 * Math.sin(x / 6) + Math.random();
      const prev = points[Math.round(i / n * (points.length - 1))];
      const h = prev ? prev.h : seed ? Math.max(0, limit - 7) : 0;
      return { x, y, h, max: limit * Math.min(1, (edge - 4) / radius) };
    });
    flakes = Array.from({ length: Math.ceil(width / 48) }, () => ({
      i: Math.floor(Math.random() * n), y: -Math.random() * ABOVE, speed: 18 + Math.random() * 18,
    }));
    powder = [];
  }
  const layout = new ResizeObserver(resize);
  layout.observe(media);
  layout.observe(media.parentElement);

  function reset() {
    for (const p of points) p.h = 0;
    powder = [];
    bank.depth = 0;
    if (width) ctx.clearRect(0, -ABOVE, width, STRIP);
  }

  function clearPatch(x, range) {
    for (const p of points) {
      const t = (p.x - x) / range;
      if (Math.abs(t) >= 1) continue;
      const removed = p.h * (1 - t * t);
      p.h -= removed;
      if (removed > 1 && powder.length < 48) {
        powder.push({ x: p.x, y: -removed / 2, vx: t * 50, vy: -Math.random() * 45,
          size: Math.min(3.6, removed * 0.45), life: 0.38 + Math.random() * 0.22 });
      }
    }
  }

  function dot(x, y, size, alpha) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(dt, enabled) {
    if (!points.length) return;
    ctx.clearRect(0, -ABOVE, width, STRIP);
    ctx.fillStyle = '#d6eeff';
    if (enabled) {
      for (const f of flakes) {
        const p = points[f.i];
        f.y += f.speed * dt;
        if (f.y >= p.y - p.h * 0.8) {
          p.h += 1.6;
          f.y = -ABOVE;
          f.i = Math.floor(Math.random() * points.length);
        } else {
          dot(p.x + Math.sin(f.y / 9) * 3, f.y, f.speed / 26, (ABOVE + f.y) / 34);
        }
      }
      if ((slip -= dt) <= 0) {
        const x = 15 + Math.random() * 15;
        clearPatch(Math.random() < 0.5 ? x : width - x, 14);
        slip = 8 + Math.random() * 10;
      }
    }

    bank.depth = 0;
    for (const p of points) {
      p.h = enabled ? Math.min(p.max, p.h + dt * 0.65) : Math.max(0, p.h - dt * 8);
      bank.depth = Math.max(bank.depth, p.h);
    }
    if (!bank.depth) { reset(); return; }

    // Smooth the ridge and lower lip separately for soft, irregular edges.
    ctx.globalAlpha = 1;
    ctx.fillStyle = snow;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const side of [-0.8, 0.28]) {
      const step = side < 0 ? 1 : -1;
      for (let i = step > 0 ? 0 : points.length - 1; points[i + step]; i += step) {
        const a = points[i], b = points[i + step];
        const y = a.y + side * a.h;
        ctx.quadraticCurveTo(a.x, y, (a.x + b.x) / 2, (y + b.y + side * b.h) / 2);
      }
    }
    ctx.closePath();
    ctx.shadowColor = '#31516e80';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#edfaff';
    powder = powder.filter(p => (p.life -= dt) > 0);
    for (const p of powder) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 350 * dt;
      dot(p.x, p.y, p.size, Math.min(1, p.life * 3));
    }
  }
  return bank;
}
