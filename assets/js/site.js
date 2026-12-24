// Site interactions: theme, navigation, lazy media, portrait swap, and the robot stage boot.

import { mountSnow } from './snow.js?v=7';

const root = document.documentElement;
const THEME_KEY = 'jdv-theme';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ theme */

const themeButton = document.querySelector('.theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');

function resolvedTheme() {
  return root.dataset.theme || 'dark';
}

function syncTheme() {
  const theme = resolvedTheme();
  root.dataset.themeResolved = theme;
  if (themeButton) themeButton.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
  if (themeColor) themeColor.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim() || '#000000');
}

themeButton?.addEventListener('click', () => {
  root.dataset.theme = resolvedTheme() === 'light' ? 'dark' : 'light';
  try { localStorage.setItem(THEME_KEY, root.dataset.theme); } catch { /* private mode */ }
  syncTheme();
});
syncTheme();

/* -------------------------------------------------------------------- nav */

const nav = document.querySelector('[data-nav]');
if (nav) {
  const menuButton = nav.querySelector('.menu-toggle');
  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    menuButton?.setAttribute('aria-expanded', String(open));
    menuButton?.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menuButton?.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  nav.querySelectorAll('.nav-link').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Highlight the section currently in view.
  const links = new Map([...nav.querySelectorAll('.nav-link[href^="#"]')].map((a) => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const link = links.get(entry.target.id);
      if (link) link.classList.toggle('is-active', entry.isIntersecting);
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });
}

/* ------------------------------------------------------------ lazy videos */

// Only play visible previews. Pause them while a full video is open.
const player = document.querySelector('.screening');
const previews = new Set();
const hover = matchMedia('(hover: hover) and (pointer: fine)');
const dialogs = [...document.querySelectorAll('dialog')];
const papers = [...document.querySelectorAll('.pub')];
let hovered, focused;
function syncPreviews() {
  const pause = document.hidden || dialogs.some(dialog => dialog.open);
  for (const video of previews) {
    const paper = video.closest('.pub');
    if (pause || (paper && hover.matches && paper !== (hovered || focused))) video.pause();
    else video.play().catch(() => {});
  }
}

if (!reducedMotion) {
  // Desktop visitors preview the paper they point to or focus. Touch screens
  // keep the in-view behaviour, as do the climbing videos on the other page.
  for (const paper of papers) {
    paper.addEventListener('pointerenter', () => { hovered = paper; syncPreviews(); });
    paper.addEventListener('pointerleave', () => { hovered = null; syncPreviews(); });
    paper.addEventListener('focusin', () => { focused = paper; syncPreviews(); });
    paper.addEventListener('focusout', () => { focused = null; syncPreviews(); });
  }
  hover.addEventListener('change', syncPreviews);
  const observer = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio } of entries) {
      if (intersectionRatio >= 0.2) previews.add(target);
      else {
        previews.delete(target);
        target.pause();
      }
    }
    syncPreviews();
  }, { threshold: 0.2 });
  document.querySelectorAll('video[data-autoplay]').forEach(video => observer.observe(video));
  document.addEventListener('visibilitychange', syncPreviews);
}

for (const dialog of dialogs) {
  new MutationObserver(syncPreviews).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  dialog.querySelector('[data-close]')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
}

if (player) {
  import('./publications.js').then(m => m.mountCitations(document.querySelector('.citation')));
  import('./experiments.js').then(m => m.mountExperiments(document.querySelector('.experiment')));
  const buttons = [...document.querySelectorAll('button.pub-media:not([data-try])')];
  const video = player.querySelector('video');
  const project = player.querySelector('[data-project]');
  const error = player.querySelector('[role="status"]');
  let current, opener;

  function show(index) {
    current = (index + buttons.length) % buttons.length;
    const button = buttons[current];
    const paper = button.closest('.pub');
    const link = paper.querySelector('.pub-links a');
    const preview = button.querySelector('video');
    project.hidden = !link;
    project.href = link?.href || '';
    player.querySelector('h2').textContent = paper.querySelector('h3').textContent;
    player.querySelector('[data-counter]').textContent = 'Demo ' + (current + 1) + ' / ' + buttons.length;
    error.hidden = true;
    video.poster = preview.poster;
    video.src = button.dataset.full || preview.querySelector('source').src;
    error.querySelector('a').href = video.src;
    video.play().catch(() => {}); // Native controls remain available if autoplay is blocked.
  }

  buttons.forEach((button, i) => button.addEventListener('click', () => {
    opener = button;
    player.showModal();
    syncPreviews();
    show(i);
  }));
  video.addEventListener('error', () => { if (player.open && video.error) error.hidden = false; });
  player.querySelector('[data-prev]').addEventListener('click', () => show(current - 1));
  player.querySelector('[data-next]').addEventListener('click', () => show(current + 1));
  player.addEventListener('keydown', e => {
    if (e.target === video || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      show(current + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  player.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    opener.focus({ preventScroll: true });
    syncPreviews();
  });
}

/* ---------------------------------------------------------------- authors */

// Long author lists collapse to two lines with a toggle.
document.querySelectorAll('.authors[data-clamp]').forEach((p) => {
  p.classList.add('is-clamped');
  requestAnimationFrame(() => {
    if (p.scrollHeight <= p.clientHeight + 2) { p.classList.remove('is-clamped'); return; }
    const count = p.textContent.split(',').length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'authors-toggle';
    btn.textContent = `Show all ${count} authors`;
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      const open = p.classList.toggle('is-clamped') === false;
      btn.textContent = open ? 'Show fewer' : `Show all ${count} authors`;
      btn.setAttribute('aria-expanded', String(open));
    });
    p.after(btn);
  });
});

/* --------------------------------------------------------------- portrait */

// Click the portrait to flip through photos (the first one is picked at random inline).
const portrait = document.querySelector('[data-portrait]');
if (portrait) {
  const img = portrait.querySelector('img');
  const count = 5;
  for (let i = 1; i <= count; i++) new Image().src = `media/web/portrait-${i}.webp`;
  portrait.addEventListener('click', () => {
    const next = (Number(portrait.dataset.index || 1) % count) + 1;
    portrait.dataset.index = next;
    portrait.classList.add('is-swapping');
    setTimeout(() => {
      img.src = `media/web/portrait-${next}.webp`;
      img.decode().catch(() => {}).finally(() => portrait.classList.remove('is-swapping'));
    }, 220);
  });
}

/* --------------------------------------------------------- snow and robots */

const snow = document.querySelector('.snow');
if (snow) mountSnow(snow, document.querySelector('.snow-toggle'));

const stage = document.querySelector('[data-robot-stage]');
if (stage) {
  import('./robots.js?v=7').then(m => m.mountRobots(stage.parentElement));
  const boot = () => {
    stage.dataset.state = 'loading';
    import('./fr3-viewer.js?v=7')
      .then((m) => m.mountRobotStage(stage))
      .catch((err) => {
        console.error('[fr3] could not load the viewer', err);
        stage.dataset.state = 'error';
      });
  };
  // Give the page a paint before booting physics, without waiting for analytics.
  requestAnimationFrame(() => setTimeout(boot, 0));
}
