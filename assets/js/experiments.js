// Small, self-contained physics illustrations. The values are teaching examples.
const { PI, cos, sin, hypot, sqrt } = Math;
const ice = '#89dcff', gold = '#ffbd61', green = '#77ebba', red = '#ff806e';
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));

function line(c, a, b, color, width = 1) {
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function disc(c, [x, y], r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, PI * 2);
  c.fill();
}

function label(c, text, x, y, color = '#b0b7bf') {
  c.fillStyle = color;
  c.font = '500 17px monospace';
  c.textAlign = 'center';
  c.fillText(text, x, y);
}

function joint(c, pos, radius, color = ice) {
  disc(c, pos, radius, '#07090b');
  disc(c, pos, radius - 2, '#818991');
  disc(c, pos, radius - 4, '#1e2329');
  disc(c, pos, radius * 0.47, '#06070a');
  disc(c, pos, radius * 0.28, color);
}

function link(c, a, b) {
  c.lineCap = 'round';
  line(c, a, b, '#07090b', 28);
  line(c, a, b, '#868d94', 24);
  line(c, a, b, '#dee2e6', 20);
  line(c, a, b, '#484e55', 5);
  c.lineCap = 'butt';
}

function block(c, [x, y], size) {
  const gradient = c.createLinearGradient(x, y - size / 2, x, y + size / 2);
  gradient.addColorStop(0, '#ffdd91');
  gradient.addColorStop(0.12, gold);
  gradient.addColorStop(1, '#d95c17');
  c.fillStyle = gradient;
  c.beginPath();
  c.roundRect(x - size / 2, y - size / 2, size, size, 6);
  c.fill();
}

function draw(canvas, experiment, value, choice, progress) {
  const c = canvas.getContext('2d');
  const scale = canvas.width / 640;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  const bg = c.createRadialGradient(320, 130, 20, 320, 130, 340);
  bg.addColorStop(0, '#1d2226');
  bg.addColorStop(1, '#070809');
  c.fillStyle = bg;
  c.fillRect(0, 0, 640, 268);
  for (let x = 16; x < 640; x += 24) {
    for (let y = 14; y < 268; y += 24) disc(c, [x, y], 1, '#42464b');
  }
  return experiment.paint(c, value, choice, progress);
}

const energy = {
  title: 'How hard should the robot push?',
  intro: 'Slide the block into the green zone. Change the surface and try to stop in the same place.',
  note: 'A 1 kg block gets one push. Sliding friction removes energy in proportion to distance.',
  parameter: 'Energy', unit: 'J', range: [0.1, 2.4, 0.05, 0.9],
  group: 'Surface', options: ['Smooth', 'Matte', 'Rough'], action: 'Push block',
  paint(c, joules, choice, t) {
    const deceleration = [0.25, 0.32, 0.4][choice] * 9.81;
    const distance = joules / deceleration;
    const x = 96 + 480 * distance * t * (2 - t);
    const hit = distance >= 0.56 && distance <= 0.66;
    const goal = 96 + 480 * 0.61;
    c.fillStyle = '#77ebba20';
    c.fillRect(goal - 24, 110, 48, 70);
    c.strokeStyle = green;
    c.setLineDash([5, 5]);
    c.strokeRect(goal - 24, 110, 48, 70);
    c.setLineDash([]);
    label(c, 'TARGET', goal, 92, green);
    line(c, [32, 181], [610, 181], '#9ca5b0', 2);
    for (let i = 0; i <= 20; i++) {
      const at = 96 + 24 * i;
      line(c, [at, 183], [at, i % 5 ? 190 : 198], '#a1a7ab');
      if (!(i % 5)) label(c, i * 5 + ' cm', at, 222);
    }
    line(c, [20, 159], [75 - 15 * Math.min(t * 6, 1), 159], '#adb6be', 13);
    line(c, [16, 159], [50, 159], '#505961', 42);
    line(c, [16, 149], [50, 149], '#bdc6d0', 5);
    line(c, [96, 159], [x, 159], ice, 2);
    block(c, [x, 159], 42);
    return {
      seconds: sqrt(2 * joules) / deceleration * 2,
      text: t < 1 ? 'Aim for 56–66 cm' : Math.round(distance * 100) + ' cm · ' +
        (hit ? 'On target' : distance < 0.56 ? 'Try more energy' : 'Try less energy'),
      success: t === 1 && hit,
    };
  },
};

// Closest point on a finite arm segment to the centre of the obstacle.
function closest(a, b, p) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const u = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
  return [a[0] + dx * u, a[1] + dy * u];
}

const reach = {
  title: 'Can the elbow clear the obstacle?',
  intro: 'The hand can reach the same point two ways. Move the target or flip the elbow to keep the whole arm clear.',
  note: 'Top view of two 41 cm links. Clearance includes the width of the arm and the radius of the post.',
  parameter: 'Reach', unit: 'cm', range: [70, 81, 0.5, 75],
  group: 'Elbow position', options: ['Elbow up', 'Elbow down'], action: 'Flip elbow',
  paint(c, cm, side) {
    const base = [106, 134], target = [106 + cm * 5, 134], post = [284, 49];
    const dy = sqrt(205 ** 2 - (cm * 2.5) ** 2) * (side ? 1 : -1);
    const elbow = [106 + cm * 2.5, 134 + dy];
    const dist = p => hypot(p[0] - post[0], p[1] - post[1]);
    const near = [closest(base, elbow, post), closest(elbow, target, post)].sort((a, b) => dist(a) - dist(b))[0];
    const gap = (dist(near) - 26 - 14) / 5;
    const color = gap > 0 ? green : red;
    c.setLineDash([6, 6]);
    const other = [elbow[0], 134 - dy];
    line(c, base, other, '#818991', 2);
    line(c, other, target, '#818991', 2);
    c.setLineDash([]);
    disc(c, post, 40, gap > 0 ? '#77ebba20' : '#ff806e40');
    line(c, post, near, color, 2);
    link(c, base, elbow);
    link(c, elbow, target);
    joint(c, base, 34);
    joint(c, elbow, 14, color);
    joint(c, target, 14, green);
    disc(c, post, 26, color);
    disc(c, post, 22, '#15171a');
    label(c, 'POST', post[0], post[1] + 5, color);
    label(c, 'HAND', target[0] + 54, 139, green);
    return { text: gap > 0 ? gap.toFixed(1) + ' cm clearance' : 'Collision at the post', success: gap > 0 };
  },
};

const payload = {
  title: 'How fast can the arm carry a load?',
  intro: 'Move the payload to the green marker. Give the motor more time or reduce the load to stay within its torque limit.',
  note: 'A horizontal arm accelerates for half the move and brakes for half. The motor can supply up to 4 N·m.',
  parameter: 'Move time', unit: 's', range: [0.5, 2, 0.05, 0.8],
  group: 'Payload', options: ['1 kg', '2 kg', '3 kg'], action: 'Move arm',
  paint(c, seconds, choice, t) {
    const inertia = 0.15 + (choice + 1) * 0.45 ** 2;
    const sweep = 0.76 * PI;
    const torque = inertia * 4 * sweep / (seconds * seconds);
    const fraction = Math.min(1, 4 / torque);
    const progress = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
    const base = [320, 232], angle = -PI * 0.88;
    const point = f => [320 + 177 * cos(angle + sweep * f), 232 + 177 * sin(angle + sweep * f)];
    for (let i = 0; i <= 48; i++) disc(c, point(i / 48), 2.1, i <= progress * fraction * 48 ? ice : '#62696f');
    const end = point(1), hand = point(fraction * progress);
    disc(c, end, 32, '#77ebba20');
    disc(c, end, 21, green);
    disc(c, end, 17, '#1d2226');
    label(c, 'GOAL', end[0], end[1] - 43, green);
    link(c, base, hand);
    joint(c, base, 31);
    joint(c, hand, 28);
    block(c, hand, 32 + choice * 6);
    label(c, choice + 1 + ' kg', hand[0], hand[1] + 5, '#16110a');
    return {
      seconds, success: fraction === 1 && t === 1,
      text: torque.toFixed(1) + ' N·m required · ' + (fraction < 1 ? 'Over limit' : t === 1 ? 'Reached goal' : 'Within limit'),
    };
  },
};

export function mountExperiments(dialog) {
  const models = { energy, reach, payload };
  const range = dialog.querySelector('input');
  const canvas = dialog.querySelector('canvas');
  const options = dialog.querySelector('.options');
  const status = dialog.querySelector('[role="status"]');
  const run = dialog.querySelector('[data-run]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let model, choice, frame;

  function render(t = 0) {
    const value = Number(range.value);
    const result = draw(canvas, model, value, choice, t);
    const display = value + ' ' + model.unit;
    if (range.getAttribute('aria-valuetext') !== display) {
      range.setAttribute('aria-valuetext', display);
      dialog.querySelector('output').textContent = display;
    }
    if (status.textContent !== result.text) status.textContent = result.text;
    status.classList.toggle('success', result.success);
    canvas.setAttribute('aria-label', model.parameter + ' ' + display + ', ' + model.options[choice] + '. ' + result.text);
    return result.seconds;
  }

  function select(index) {
    cancelAnimationFrame(frame);
    choice = index;
    [...options.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    render();
  }

  function open(name) {
    model = models[name];
    dialog.querySelector('h2').textContent = model.title;
    dialog.querySelector('[data-intro]').textContent = model.intro;
    dialog.querySelector('.model-note').textContent = model.note;
    dialog.querySelector('[data-parameter]').textContent = model.parameter;
    const [min, max, step, value] = model.range;
    Object.assign(range, { min, max, step, value });
    range.setAttribute('aria-label', model.parameter);
    run.textContent = model.action;
    options.setAttribute('aria-label', model.group);
    options.replaceChildren(...model.options.map((text, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.onclick = () => select(i);
      return button;
    }));
    select(0);
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  run.addEventListener('click', () => {
    if (model === reach) return select(1 - choice);
    cancelAnimationFrame(frame);
    if (reduced.matches) return render(1);
    const start = performance.now(), duration = render() * 1000;
    function step(now) {
      const t = clamp((now - start) / duration, 0, 1);
      render(t);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  });
  range.addEventListener('input', () => select(choice));
  dialog.addEventListener('close', () => cancelAnimationFrame(frame));
  document.querySelectorAll('[data-try]').forEach(button => {
    button.addEventListener('click', () => open(button.dataset.try));
  });

  const preview = document.querySelector('.trajectory canvas');
  const paper = preview.closest('.pub');
  let animation;
  const still = () => {
    cancelAnimationFrame(animation);
    draw(preview, payload, 1.5, 1, 0.4);
  };
  function play() {
    if (reduced.matches || dialog.open) return;
    cancelAnimationFrame(animation);
    const start = performance.now();
    function move(now) {
      const t = clamp((now - start) / 1500, 0, 1);
      draw(preview, payload, 1.5, 1, t);
      if (t < 1) animation = requestAnimationFrame(move);
    }
    animation = requestAnimationFrame(move);
  }
  paper.addEventListener('pointerenter', play);
  paper.addEventListener('focusin', play);
  paper.addEventListener('pointerleave', still);
  paper.addEventListener('focusout', still);
  still();
}
