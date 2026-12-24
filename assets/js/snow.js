// A shallow snowfall behind the intro. Pointer input is passive so the arm and
// the page keep their normal drag, click and scroll behaviour.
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

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 30) return;
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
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
    if (enabled && visible && !document.hidden) {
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
