// Keep the Franka simulation and the mobile workspaces independent so only
// the selected one renders. Mobile assets load on first use.
export function mountRobots(studio) {
  const stage = studio.querySelector('[data-robot-stage]');
  const demo = studio.querySelector('.robot-demo');
  const canvas = demo.querySelector('canvas');
  const buttons = studio.querySelectorAll('[data-model]');
  const reset = studio.querySelector('.reset');
  const hint = studio.querySelector('.robot-hint');
  const names = { arm: 'Franka FR3', spot: 'Boston Dynamics Spot', stretch: 'Hello Robot Stretch 2' };
  let viewer, picked = false;

  function update() {
    const model = studio.dataset.robot;
    const arm = model === 'arm';
    const surface = arm ? stage : demo;
    const ready = surface.dataset.state === 'ready';
    const manual = stage.dataset.interactive === 'true';
    reset.hidden = !ready || (arm && !manual);
    reset.title = 'Reset ' + names[model];
    let text = '';
    if (surface.dataset.state === 'error') {
      surface.querySelector('.label').textContent = 'Simulation unavailable';
      text = arm ? 'Check your connection and WebGL support.' : 'Still preview · Live simulation unavailable';
    } else if (ready) {
      if (arm) text = manual ? 'Hover to steer · Click to pick or place · Drag to throw' : 'Live simulation · Interactive on desktop';
      else if (viewer.paused) text = 'Tap the robot or press Space to resume';
      else if (model === 'spot') text = 'Tap a step to guide Spot · Drag to orbit';
      else text = viewer.current.task.unloading ? 'Returning blocks to the bench · Drag to orbit' : 'Tap a block to queue it · Drag to orbit';
    }
    if (hint.textContent !== text) hint.textContent = text;
  }

  async function select(model) {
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
    demo.querySelector('.label').textContent = 'Loading ' + names[model];
    canvas.setAttribute('aria-label', names[model] + (model === 'spot' ? ' climbing stairs' : ' stacking blocks'));
    update();
    try {
      const { MobileViewer } = await import('./mobile-viewer.js');
      if (studio.dataset.robot !== model) return;
      if (!viewer) viewer = new MobileViewer(canvas, update);
      await viewer.show(model);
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
    picked = true;
    select(btn.dataset.model);
  }));
  reset.addEventListener('click', () => {
    if (!viewer?.current) return;
    viewer.current.reset();
    viewer.draw(0);
    update();
  });
  function syncArm() {
    if (!picked && !stage.hidden && stage.dataset.state === 'error') select('spot');
    else update();
  }
  new MutationObserver(syncArm).observe(stage, { attributes: true, attributeFilter: ['data-state', 'data-interactive'] });
  syncArm();
}
