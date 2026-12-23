// The two lightweight demos are articulated SVG illustrations. They share a
// floor and materials, and can also run if the WebGL arm is unavailable.
const frame = `
<svg viewBox="0 0 520 400" aria-hidden="true">
  <defs>
    <linearGradient id="shell" x2="0.12" y2="1">
      <stop stop-color="#fff"/><stop offset=".38" stop-color="#eef5fc"/>
      <stop offset=".84" stop-color="#c3d1df"/><stop offset="1" stop-color="#91a5bb"/>
    </linearGradient>
    <linearGradient id="metal" x2="1" y2=".2">
      <stop stop-color="#60758e"/><stop offset=".3" stop-color="#d8e4ef"/>
      <stop offset=".6" stop-color="#91a6b9"/><stop offset="1" stop-color="#455a70"/>
    </linearGradient>
    <linearGradient id="carbon" x2=".28" y2="1">
      <stop stop-color="#455466"/><stop offset=".54" stop-color="#202e40"/><stop offset="1" stop-color="#0b1320"/>
    </linearGradient>
    <radialGradient id="lens" cx=".36" cy=".26" r=".72">
      <stop stop-color="white"/><stop offset=".17" stop-color="#73e5ff"/>
      <stop offset=".56" stop-color="#0071a8"/><stop offset="1" stop-color="#062643"/>
    </radialGradient>
    <radialGradient id="shade"><stop stop-color="#010918" stop-opacity=".6"/><stop offset="1" stop-color="#010918" stop-opacity="0"/></radialGradient>
    <g id="optic">
      <circle r="14" fill="#080e18" stroke="#506177" stroke-width="2"/>
      <circle r="9" fill="url(#lens)" stroke="#141e2f" stroke-width="2"/>
      <circle cx="3" cy="3" r="1.5" fill="#adfbff"/>
    </g>
    <g id="vents" stroke="#52637a" stroke-width="3" stroke-linecap="round">
      <path d="M0 0l-5 12M7 0l-5 12M14 0l-5 12M21 0l-5 12M28 0l-5 12"/>
    </g>
  </defs>
  <g fill="none" stroke="currentColor" opacity=".23">
    <path d="M38 302h444M16 318h488M6 340h508M40 370h440M75 292L16 355M124 292l-57 87M173 292l-36 96M222 292l-14 104M271 292l6 104M320 292l27 96M369 292l50 87M418 292l67 74"/>
    <ellipse cx="260" cy="332" rx="216" ry="47" stroke-dasharray="5 5"/>
  </g>`;

const dog = `
  <defs>
    <g id="hip">
      <circle r="29" fill="url(#carbon)" stroke="#73869c"/>
      <circle r="23" fill="url(#shell)" stroke="#f3faff"/>
      <circle r="16" fill="none" stroke="#99adbf"/>
      <path d="M-9 3h12l6-7" stroke="#8599ac" stroke-width="3" fill="none"/>
      <path d="M-20 14a25 25 0 0 0 42-3" fill="none" stroke="#23bdf5" stroke-width="3"/>
    </g>
    <g id="upper">
      <path d="M-23 2Q-24-20 0-20T23 2L13 99H-13Z" fill="url(#carbon)" stroke="#5b7086"/>
      <path d="M-19 21L16 14 12 66 2 80H-12Z" fill="url(#shell)" stroke="#98adbe"/>
      <path d="M-15 48L12 39 11 46-14 55Z" fill="#fa6838"/>
      <path d="M-6 62H6" stroke="#667989" stroke-width="2"/>
    </g>
    <g id="lower">
      <path d="M-14 0Q-12-10 12 0L6 94H-6Z" fill="url(#carbon)" stroke="#526579"/>
      <path d="M-9 20L5 27 3 78H-4Z" fill="url(#metal)"/>
      <circle r="17" fill="url(#carbon)" stroke="#5b7189"/>
      <circle r="10" fill="url(#metal)"/><circle r="5" fill="#35485c"/>
      <rect x="-8" y="82" width="16" height="10" rx="2" fill="#fb6637"/>
    </g>
    <g id="paw">
      <ellipse cy="12" rx="32" ry="7" fill="url(#shade)"/>
      <path d="M-11-2Q-7-9 5-6L16 4Q19 12 10 12H-9Q-15 10-11-2" fill="url(#carbon)" stroke="#677d91"/>
    </g>
  </defs>
  <ellipse cx="248" cy="326" rx="201" ry="32" fill="url(#shade)"/>
  <g class="far" style="filter:brightness(.63)"></g>
  <g class="body">
    <path d="M138 116H344L384 133 360 189 166 193 114 174Z" fill="url(#carbon)" stroke="#627386"/>
    <path d="M154 118V98Q154 90 162 90H201Q209 90 209 98V115" fill="none" stroke="#536475" stroke-width="8"/>
    <path d="M300 149L360 89 390 107 352 169Z" fill="url(#carbon)" stroke="#536b7d"/>
    <g class="head">
      <path d="M317 111L327 71Q332 56 352 56H397Q421 56 429 76L434 103Q434 120 417 125H341Z" fill="url(#shell)" stroke="#96a9bd"/>
      <path d="M388 61L413 64Q431 68 433 84L437 107Q437 122 424 124L390 121Q383 120 383 106L380 74Q380 63 388 61" fill="url(#carbon)" stroke="#697b8b"/>
      <use href="#optic" x="410" y="88"/>
      <rect x="398" y="109" width="25" height="3" rx="1.5" fill="#70e9ff"/>
      <circle cx="349" cy="89" r="14" fill="url(#metal)"/>
      <circle cx="349" cy="89" r="10" fill="url(#carbon)"/>
      <circle cx="349" cy="89" r="4" fill="#59d9ff"/>
      <path d="M338 64H370" stroke="#fff" stroke-width="3"/>
    </g>
    <path d="M98 137Q103 106 135 106H309L358 124 368 158 334 178H125Q90 170 98 137" fill="url(#shell)" stroke="#8ca1b5"/>
    <path d="M105 124Q114 109 136 109H306L335 119H140Z" fill="#fff"/>
    <path d="M180 122L193 170H288L309 122Z" fill="#c8d6e2" stroke="#91a6bb"/>
    <use href="#vents" x="204" y="140"/>
    <rect x="257" y="142" width="25" height="7" rx="3" fill="#364c61"/>
    <path d="M261 145.5h13" stroke="#73edff" stroke-width="3"/>
    <path d="M191 180h97" stroke="#53687b" stroke-width="3"/>
    <path d="M99 136h8v16h-8" fill="#ff643e"/>
  </g>
  <g class="near"></g>`;

const rover = `
  <defs>
    <g id="wheel">
      <circle r="48" fill="url(#carbon)" stroke="#627182"/>
      <circle r="44" fill="none" stroke="#0b1420" stroke-width="8" stroke-dasharray="5 3.64"/>
      <circle r="34" fill="#101b28" stroke="#425367" stroke-width="2"/>
      <circle r="26" fill="url(#metal)" stroke="#8a9bad" stroke-width="2"/>
      <circle r="19" fill="url(#carbon)" stroke="#172b41" stroke-width="5" stroke-dasharray="7 8"/>
      <circle r="9" fill="url(#shell)"/><circle r="5" fill="#54667c"/>
    </g>
  </defs>
  <g class="chassis">
    <ellipse cx="254" cy="328" rx="215" ry="27" fill="url(#shade)"/>
    <g style="filter:brightness(.65)">
      <g transform="translate(153 271)"><use class="tire" href="#wheel"/></g>
      <g transform="translate(287 271)"><use class="tire" href="#wheel"/></g>
      <g transform="translate(421 271)"><use class="tire" href="#wheel"/></g>
    </g>
    <path d="M125 216L162 267H409L427 201Z" fill="url(#carbon)"/>
    <path d="M138 180V88" stroke="#5e768d" stroke-width="4"/>
    <rect x="134" y="78" width="8" height="26" rx="4" fill="url(#metal)"/>
    <rect x="127" y="156" width="22" height="32" rx="7" fill="url(#carbon)"/>
    <rect x="180" y="138" width="64" height="46" rx="12" fill="url(#metal)"/>
    <rect x="179" y="145" width="66" height="21" rx="4" fill="url(#carbon)"/>
    <rect class="scanner" x="184" y="152" width="13" height="6" rx="3" fill="#62edff"/>
    <path d="M303 182V91H331V182Z" fill="url(#metal)" stroke="#576b82"/>
    <path d="M309 169V111" stroke="#405464" stroke-width="5"/>
    <rect x="289" y="160" width="56" height="22" rx="6" fill="url(#carbon)"/>
    <g class="head">
      <rect x="236" y="44" width="161" height="66" rx="22" fill="url(#shell)" stroke="#7991a8"/>
      <rect x="247" y="52" width="140" height="50" rx="16" fill="url(#carbon)"/>
      <use href="#optic" x="274" y="76"/><use href="#optic" x="359" y="76"/>
      <rect x="302" y="69" width="30" height="14" rx="5" fill="#09121f"/>
      <circle cx="311" cy="76" r="3" fill="#ff6a34"/><circle cx="323" cy="76" r="3" fill="#60daff"/>
      <path d="M262 48h106" stroke="#fff" stroke-width="3"/>
    </g>
    <path d="M75 191L131 176H392L437 197 421 235 366 251H104Z" fill="url(#carbon)" stroke="#61798f"/>
    <path d="M73 188L119 173H396L438 193 377 202H87Z" fill="url(#shell)" stroke="#8396ab"/>
    <path d="M77 193H377L352 234H99Z" fill="url(#shell)" stroke="#8396ab"/>
    <path d="M91 201L97 212H365L371 201Z" fill="#fc6f3c"/>
    <path d="M389 208l35-6" stroke="#71dcff" stroke-width="5" stroke-linecap="round"/>
    <use href="#vents" x="216" y="217"/>
    <path d="M104 292L217 236 248 292M218 236L309 243 382 292" fill="none" stroke="#243447" stroke-width="24" stroke-linejoin="round"/>
    <path d="M104 292L217 236 248 292M218 236L309 243 382 292" fill="none" stroke="url(#metal)" stroke-width="14" stroke-linejoin="round"/>
    <circle cx="217" cy="236" r="19" fill="url(#carbon)" stroke="#9faec0"/>
    <circle cx="217" cy="236" r="10" fill="url(#shell)"/>
    <g transform="translate(110 292)"><use class="tire" href="#wheel"/></g>
    <g transform="translate(246 292)"><use class="tire" href="#wheel"/></g>
    <g transform="translate(382 292)"><use class="tire" href="#wheel"/></g>
  </g>`;

const radians = Math.PI / 180;
const transform = (part, value) => part.setAttribute('transform', value);

function makeDog(svg) {
  const body = svg.querySelector('.body'), head = svg.querySelector('.head');
  // Each pair of links meets at a knee. Solve for both angles from the
  // moving shoulder and fixed paw so the feet stay planted during a bow.
  function leg(layer, hipX, hipY, footX, footY) {
    const group = svg.querySelector(layer);
    group.insertAdjacentHTML('beforeend', `
      <use href="#paw" x="${footX}" y="${footY}"/>
      <g><use href="#lower"/><use href="#upper"/><use href="#hip"/></g>`);
    const [lower, upper, hip] = group.lastElementChild.children;
    return (x, y, angle) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      const hx = x + hipX * c - hipY * s, hy = y + hipX * s + hipY * c;
      const dx = footX - hx, dy = footY - hy;
      const base = Math.atan2(-dx, dy);
      const bend = Math.acos(Math.min(1, Math.hypot(dx, dy) / 194));
      transform(hip, `translate(${hx} ${hy})`);
      transform(upper, `translate(${hx} ${hy}) rotate(${(base + bend) / radians})`);
      transform(lower, `translate(${footX} ${footY}) rotate(${(base - bend) / radians}) translate(0 -97)`);
    };
  }
  const legs = [
    leg('.far', 167, 146, 198, 304), leg('.far', 349, 146, 397, 304),
    leg('.near', 139, 159, 118, 328), leg('.near', 328, 159, 316, 328),
  ];
  return (x, y, action) => {
    const angle = (y * 4 + action * 17) * radians;
    const dx = 140 + x * 13 - 140 * Math.cos(angle) + 159 * Math.sin(angle);
    const dy = 159 + y * 7 + action * 8 - 140 * Math.sin(angle) - 159 * Math.cos(angle);
    transform(body, `translate(${dx} ${dy}) rotate(${angle / radians})`);
    transform(head, `rotate(${y * 14 - action * 24} 349 89)`);
    legs.forEach(update => update(dx, dy, angle));
  };
}

function makeRover(svg) {
  const chassis = svg.querySelector('.chassis'), head = svg.querySelector('.head');
  const tires = svg.querySelectorAll('.tire'), scanner = svg.querySelector('.scanner');
  return (x, y, action) => {
    const travel = x * 43;
    transform(chassis, `translate(${travel} 0)`);
    tires.forEach(tire => transform(tire, `rotate(${travel / 48 / radians})`));
    transform(head, `translate(${x * 10} ${y * 22 - action * 18}) rotate(${y * 7 + action * 11} 316 76)`);
    transform(scanner, `translate(${22 + x * 20 + action * 22} 0)`);
  };
}

export function mountRobots(studio) {
  const stage = studio.querySelector('.stage');
  const demo = studio.querySelector('.robot-demo');
  const buttons = studio.querySelectorAll('[data-model]');
  const reset = studio.querySelector('.reset');
  const hint = studio.querySelector('.robot-hint');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let render, frameId, actionStart, pointer, visible = false;
  let x = 0, y = 0;

  function tick(now) {
    const time = now / 1000;
    const idle = !motion.matches && !pointer;
    const targetX = pointer ? pointer.x : idle ? Math.sin(time * 0.85) * 0.56 : 0;
    const targetY = pointer ? pointer.y : idle ? Math.sin(time * 1.7) * 0.35 : 0;
    x += (targetX - x) * 0.09;
    y += (targetY - y) * 0.09;
    const progress = Math.min(1, Math.max(0, (now - actionStart) / 1200));
    render(x, y, Math.sin(progress * Math.PI) ** 2);
    if (!motion.matches || progress < 1 || Math.abs(x - targetX) + Math.abs(y - targetY) > 0.01) {
      frameId = requestAnimationFrame(tick);
    }
  }

  function animate() {
    cancelAnimationFrame(frameId);
    if (render && visible && !document.hidden) frameId = requestAnimationFrame(tick);
  }

  function updateControls() {
    const arm = studio.dataset.robot === 'arm';
    const interactive = stage.dataset.interactive === 'true';
    reset.hidden = !arm || !interactive || stage.dataset.state !== 'ready';
    let text = '';
    if (arm && stage.dataset.state === 'ready') {
      text = interactive ? 'Hover to steer · Click to pick or place · Drag to throw' : 'Live simulation · Interactive on desktop';
    } else if (!arm) {
      text = studio.dataset.robot === 'dog' ? 'Move to guide · Tap to bow' : 'Move to drive · Tap to scan';
    }
    if (hint.textContent !== text) hint.textContent = text;
  }

  function select(model) {
    studio.dataset.robot = model;
    stage.hidden = model !== 'arm';
    demo.hidden = !stage.hidden;
    buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.model === model)));
    pointer = null;
    actionStart = -Infinity;
    x = y = 0;
    render = null;
    if (stage.hidden) {
      const isDog = model === 'dog';
      demo.innerHTML = frame + (isDog ? dog : rover) + '</svg>';
      demo.setAttribute('aria-label', isDog ? 'Make the quadruped bow' : 'Raise the rover camera to scan');
      render = isDog ? makeDog(demo) : makeRover(demo);
      render(0, 0, 0);
    }
    updateControls();
    animate();
  }

  buttons.forEach(btn => btn.addEventListener('click', () => select(btn.dataset.model)));
  demo.addEventListener('pointermove', e => {
    const rect = demo.getBoundingClientRect();
    pointer = { x: (e.clientX - rect.left) * 2 / rect.width - 1, y: (e.clientY - rect.top) * 2 / rect.height - 1 };
    if (motion.matches) animate();
  });
  demo.addEventListener('pointerleave', () => { pointer = null; animate(); });
  demo.addEventListener('click', () => { actionStart = performance.now(); animate(); });
  motion.addEventListener('change', animate);
  document.addEventListener('visibilitychange', animate);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; animate(); }).observe(studio);
  function syncStage() {
    if (stage.dataset.state === 'error') {
      const arm = studio.querySelector('[data-model="arm"]');
      arm.disabled = true;
      arm.title = 'Live simulation unavailable';
      if (!stage.hidden) select('dog');
    }
    updateControls();
  }
  new MutationObserver(syncStage).observe(stage, { attributes: true, attributeFilter: ['data-state', 'data-interactive'] });
  syncStage();
}
