// Keep the Franka simulation and Stretch independent so only
// the selected one renders. Mobile assets load on first use.
export function mountRobots(studio) {
  const stage = studio.querySelector('[data-robot-stage]');
  const demo = studio.querySelector('.robot-demo');
  const canvas = demo.querySelector('canvas');
  const buttons = studio.querySelectorAll('[data-model]');
  const reset = studio.querySelector('.reset');
  const hint = studio.querySelector('.robot-hint');
  const names = { arm: 'Franka FR3', stretch: 'Hello Robot Stretch 2' };
  const hero = studio.closest('[data-robot-hero]');
  const playground = document.querySelector('.playground');
  const expand = studio.querySelector('[data-expand]');
  const gift = studio.querySelector('[data-gift]');
  const tasks = studio.querySelectorAll('[data-formation], [data-first]');
  let viewer;

  function update() {
    const model = studio.dataset.robot;
    const arm = model === 'arm';
    const surface = arm ? stage : demo;
    const ready = surface.dataset.state === 'ready';
    const manual = stage.dataset.interactive === 'true';
    reset.disabled = !ready || (arm && !manual);
    reset.title = 'Reset ' + names[model];
    tasks.forEach(button => { button.disabled = !ready; });
    let text = '';
    if (surface.dataset.state === 'error') {
      text = 'Still preview · Live simulation unavailable';
    } else if (ready) {
      if (arm && hero.hasAttribute('data-expanded')) text = 'Tap to pick or place · Drag to throw or orbit';
      else if (arm) text = manual ? 'Hover to steer · Click to pick or place · Drag to throw' : 'Expand to play with the robot';
      else if (viewer.paused) text = 'Tap the robot or press Space to resume';
      else text = viewer.current.task.unloading ? 'Returning blocks to the bench · Drag to orbit' : 'Tap a block to queue it · Drag to orbit';
    }
    if (hint.textContent !== text) hint.textContent = text;
  }

  async function select(model) {
    if (studio.dataset.robot === model) return;
    studio.dataset.robot = model;
    buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.model === model)));
    stage.hidden = model !== 'arm';
    demo.hidden = !stage.hidden;
    if (!stage.hidden) {
      viewer?.hide();
      update();
      return;
    }
    demo.dataset.state = 'loading';
    canvas.setAttribute('aria-label', names[model] + ' stacking blocks');
    update();
    try {
      const { MobileViewer } = await import('./mobile-viewer.js?v=10');
      if (studio.dataset.robot !== model) return;
      if (!viewer) viewer = new MobileViewer(canvas, update);
      await viewer.show();
      if (studio.dataset.robot !== model) return;
      demo.dataset.state = 'ready';
    } catch (err) {
      if (studio.dataset.robot !== model) return;
      console.error('Could not start ' + names[model], err);
      demo.dataset.state = 'error';
    }
    update();
  }

  buttons.forEach(btn => btn.addEventListener('click', () => {
    select(btn.dataset.model);
  }));
  reset.addEventListener('click', () => {
    if (!viewer?.current) return;
    viewer.current.reset();
    viewer.draw(0);
    update();
  });
  studio.querySelectorAll('[data-first]').forEach(button => {
    button.addEventListener('click', () => {
      if (!viewer?.current) return;
      viewer.current.reset();
      viewer.current.task.select(Number(button.dataset.first));
      viewer.paused = false;
      viewer.run();
    });
  });

  // A modal works on mobile browsers without the Fullscreen API. Move the live
  // hero as a unit so both WebGL contexts and the snow keep their state.
  const placeholder = document.createElement('div');
  let entering = false;
  function setExpanded(on) {
    const title = on ? 'Close robot playground' : 'Open robot playground';
    expand.title = title + ' (P)';
    expand.setAttribute('aria-label', title);
    expand.querySelector('use').setAttribute('href', on ? '#i-close' : '#i-expand');
    hero.toggleAttribute('data-expanded', on);
    update();
  }
  async function togglePlayground() {
    if (entering) return;
    if (playground.open) return playground.close();
    if (document.fullscreenElement === hero) return document.exitFullscreen();
    entering = true;
    // Use browser fullscreen for the live simulation. A static preview or
    // loading frame can fill the viewport without taking over the display.
    const surface = stage.hidden ? demo : stage;
    if (surface.dataset.state === 'ready' && document.fullscreenEnabled && !document.fullscreenElement) {
      try {
        await hero.requestFullscreen();
        entering = false;
        return;
      } catch { /* Embedded browsers may only allow the modal. */ }
    }
    placeholder.style.height = hero.offsetHeight + 'px';
    hero.before(placeholder);
    playground.append(hero);
    playground.showModal();
    setExpanded(true);
    entering = false;
    expand.focus({ preventScroll: true });
  }
  playground.addEventListener('close', () => {
    placeholder.replaceWith(hero);
    setExpanded(false);
    expand.focus({ preventScroll: true });
  });
  document.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === hero;
    if (on || (!playground.open && hero.hasAttribute('data-expanded'))) {
      setExpanded(on);
      expand.focus({ preventScroll: true });
    }
  });
  expand.addEventListener('click', togglePlayground);

  function wrapGifts() {
    const on = hero.toggleAttribute('data-gifts');
    gift.setAttribute('aria-pressed', String(on));
    if (on) hero.dispatchEvent(new CustomEvent('flurry'));
    viewer?.draw(0);
  }
  gift.addEventListener('click', wrapGifts);
  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    if (event.target.isContentEditable || event.target.closest?.('input, textarea, select')) return;
    if (!playground.open && document.querySelector('dialog[open]')) return;
    const key = event.key.toLowerCase();
    if (key === 'p') togglePlayground();
    if (key === 'g') wrapGifts();
  });

  new MutationObserver(update).observe(stage, { attributes: true, attributeFilter: ['data-state', 'data-interactive'] });
  update();
}
