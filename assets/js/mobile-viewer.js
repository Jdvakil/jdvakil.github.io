import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HOME_VIEW, createStudio, reflectBase, wrapBlocks, celebrate } from './studio.js?v=10';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadMuJoCo, fetchBytes } from './mujoco-runtime.js?v=6';
import { StretchTask } from './mobile-tasks.js?v=5';

const assets = new URL('../robots/', import.meta.url);
const colors = [0xff632e, 0x50bff7, 0xffc438];

function box(group, dimensions, position, color, radius = 0.009) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...dimensions, 2, radius),
    new THREE.MeshStandardMaterial({ color, roughness: 0.43, metalness: 0.14 }));
  mesh.position.set(...position);
  mesh.receiveShadow = mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

class Workspace {
  static async load() {
    const [mj, xml, glb] = await Promise.all([
      loadMuJoCo(),
      fetchBytes(new URL('stretch.xml', assets)),
      new GLTFLoader().loadAsync(new URL('stretch.glb', assets).href),
    ]);
    return new Workspace(mj, new TextDecoder().decode(xml), glb.scene);
  }

  constructor(mj, xml, links) {
    this.mj = mj;
    const vfs = new mj.MjVFS();
    try {
      this.model = mj.MjModel.from_xml_string(xml, vfs);
    } finally {
      vfs.delete();
    }
    this.data = new mj.MjData(this.model);
    this.group = new THREE.Group();
    // Stretch uses 10 cm cubes and Franka uses 5 cm cubes. Fit each cube to
    // one grid cell in the display only. MuJoCo still runs in metres.
    const scale = 0.5;
    this.group.scale.setScalar(scale);
    // Convert Z-up to Y-up, then turn the bench toward the shared camera.
    this.group.rotation.set(-Math.PI / 2, HOME_VIEW.az + 2.33, 0, 'YXZ');
    this.group.position.set(0.27, 0, 0);
    this.group.translateY(0.37 * scale);
    this.group.add(links);
    this.picks = [];
    this.bodies = [];
    links.traverse(mesh => {
      if (!mesh.isMesh) return;
      const [body, material] = mesh.name.split('__');
      if (material === 'Reflective_Metal') {
        mesh.material.metalness = 0.8;
        mesh.material.roughness = 0.24;
      }
      this.track(mesh, body);
    });
    // Add after traversal so the reflections are never registered as bodies.
    for (const { mesh } of this.bodies) {
      if (/^(base_link|link_(left|right)_wheel)__/.test(mesh.name)) reflectBase(mesh);
    }
    this.buildStands();
    this.wrap = wrapBlocks(this.picks);
    this.reset();
  }

  track(mesh, name) {
    const id = this.mj.mj_name2id(this.model, this.mj.mjtObj.mjOBJ_BODY.value, name);
    if (id < 0) throw new Error('Missing body ' + name);
    mesh.castShadow = mesh.receiveShadow = true;
    this.bodies.push({ mesh, id });
  }

  buildStands() {
    for (const [x, y, h, w] of [[-0.295, -0.67, 0.38, 0.76], [0.425, -0.775, 0.65, 0.36]]) {
      box(this.group, [w, 0.32, 0.04], [x, y, h - 0.02], 0x57595e);
      reflectBase(box(this.group, [w - 0.025, 0.30, 0.025], [x, y, 0.013], 0x3d4044));
      for (const side of [-1, 1]) {
        box(this.group, [0.034, 0.04, h - 0.05], [x + side * (w / 2 - 0.048), y, h / 2 - 0.01], 0x696c70);
      }
    }
    for (const [i, color] of colors.entries()) {
      const cube = box(this.group, [0.1, 0.1, 0.1], [0, 0, 0], color);
      cube.userData.target = i;
      this.track(cube, 'cube' + i);
      this.picks.push(cube);
    }
  }

  reset() {
    this.mj.mj_resetData(this.model, this.data);
    this.task = new StretchTask();
    this.acc = 0;
    Object.assign(this, HOME_VIEW);
    this.data.qpos.set(this.task.pose);
    this.mj.mj_forward(this.model, this.data);
  }

  tick(dt) {
    const { data, model, mj, task } = this;
    this.acc += dt;
    const step = model.opt.timestep;
    while (this.acc >= step) {
      this.acc -= step;
      task.advance(step, data.qpos, data.qvel);
      // Gravity and velocity compensation for the driven joints only.
      data.qfrc_applied.set(data.qfrc_bias.subarray(0, 23));
      mj.mj_step(model, data);
      if (task.failed) { this.reset(); break; }
    }
    const next = task.order[task.count + (task.moves.length && !task.pause ? 1 : 0)];
    for (const cube of this.picks) {
      cube.material.emissive.copy(cube.material.color);
      cube.material.emissiveIntensity = !task.unloading && next === cube.userData.target ? 0.22 : 0;
    }
    const p = data.xpos, q = data.xquat;
    for (const { mesh, id } of this.bodies) {
      mesh.position.fromArray(p, id * 3);
      mesh.quaternion.set(q[id * 4 + 1], q[id * 4 + 2], q[id * 4 + 3], q[id * 4]);
    }
  }
}

export class MobileViewer {
  constructor(canvas, update) {
    this.update = update;
    this.canvas = canvas;
    this.hero = canvas.closest('[data-robot-hero]');
    this.visible = false;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.studio = createStudio(canvas);
    this.renderer = this.studio.renderer;
    this.scene = this.studio.scene;
    this.camera = this.studio.camera;
    this.bindInput();
    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.run();
    }).observe(canvas);
    document.addEventListener('visibilitychange', () => this.run());
    this.motion.addEventListener('change', () => { this.paused = this.motion.matches; this.run(); });
  }

  async show() {
    this.hide();
    this.requested = true;
    if (!this.workspace) {
      this.workspace = Workspace.load().catch(err => { this.workspace = null; throw err; });
    }
    const workspace = await this.workspace;
    if (!this.requested || this.current) return;
    this.current = workspace;
    this.paused = this.motion.matches;
    this.scene.add(workspace.group);
    this.resize();
    this.run();
  }

  hide() {
    this.requested = false;
    this.press = null;
    if (this.current) this.scene.remove(this.current.group);
    this.current = null;
    cancelAnimationFrame(this.frame);
  }

  resize() {
    if (this.studio.resize()) this.draw(0);
  }

  draw(dt) {
    const w = this.current;
    if (!w) return;
    const { unloading, count } = w.task;
    w.wrap(this.hero.hasAttribute('data-gifts'));
    w.tick(dt);
    if (unloading !== w.task.unloading) this.update();
    this.studio.orbit(w);
    this.renderer.render(this.scene, this.camera);
    if (w.task.count > count) celebrate(this.canvas, this.camera, w.picks[w.task.active]);
  }

  run() {
    this.update();
    cancelAnimationFrame(this.frame);
    if (!this.current || !this.visible || document.hidden || this.paused) return;
    let last = performance.now();
    const frame = now => {
      this.draw(Math.max(0, Math.min(0.05, (now - last) / 1000)));
      last = now;
      this.frame = requestAnimationFrame(frame);
    };
    this.frame = requestAnimationFrame(frame);
  }

  bindInput() {
    const c = this.canvas;
    const ray = new THREE.Raycaster();
    const pick = e => {
      const r = c.getBoundingClientRect();
      ray.setFromCamera({ x: 2 * (e.clientX - r.left) / r.width - 1, y: 1 - 2 * (e.clientY - r.top) / r.height }, this.camera);
      return ray.intersectObjects(this.current.picks, false)[0]?.object;
    };
    c.addEventListener('pointerdown', e => {
      if (!this.current || e.button !== 0) return;
      c.setPointerCapture(e.pointerId);
      this.press = { x: e.clientX, y: e.clientY, id: e.pointerId, az: this.current.az, el: this.current.el };
    });
    c.addEventListener('pointermove', e => {
      if (!this.current) return;
      const p = this.press;
      if (!p) { c.style.cursor = pick(e) ? 'pointer' : 'grab'; return; }
      if (p.id !== e.pointerId) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(dx, dy) > 5) p.drag = true;
      if (!p.drag) return;
      this.current.az = p.az - dx * 0.008;
      this.current.el = THREE.MathUtils.clamp(p.el + dy * 0.006, 0.1, 1.2);
      if (this.paused) this.draw(0);
    });
    c.addEventListener('lostpointercapture', () => { this.press = null; });
    c.addEventListener('pointerup', e => {
      const p = this.press;
      if (!this.current || !p || p.id !== e.pointerId || p.drag) return;
      let hit = pick(e);
      if (hit && ray.intersectObject(this.current.group, true)[0]?.object !== hit) hit = null;
      if (hit) this.current.task.select(hit.userData.target);
      this.paused = hit ? false : !this.paused;
      this.run();
    });
    c.addEventListener('keydown', e => {
      if (!this.current || e.repeat) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this.paused = !this.paused;
        this.run();
      }
    });
  }
}
