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
  let viewer;

  function update() {
    const model = studio.dataset.robot;
    const arm = model === 'arm';
    const surface = arm ? stage : demo;
    const ready = surface.dataset.state === 'ready';
    const manual = stage.dataset.interactive === 'true';
    reset.disabled = !ready || (arm && !manual);
    reset.title = 'Reset ' + names[model];
    let text = '';
    if (surface.dataset.state === 'error') {
      text = 'Still preview · Live simulation unavailable';
    } else if (ready) {
      if (arm) text = manual ? 'Hover to steer · Click to pick or place · Drag to throw' : 'Live simulation · Interactive on desktop';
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
      const { MobileViewer } = await import('./mobile-viewer.js?v=6');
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
  new MutationObserver(update).observe(stage, { attributes: true, attributeFilter: ['data-state', 'data-interactive'] });
  update();
}
