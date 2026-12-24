import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadMuJoCo, fetchBytes } from './mujoco-runtime.js';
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
    // MuJoCo uses Z up. The lights and camera use three.js's Y up.
    this.group.rotation.x = -Math.PI / 2;
    this.group.add(links);
    this.picks = [];
    this.bodies = [];
    links.traverse(mesh => {
      if (!mesh.isMesh) return;
      this.track(mesh, mesh.name.split('__')[0]);
    });
    this.buildStands();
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
      box(this.group, [w - 0.025, 0.30, 0.025], [x, y, 0.013], 0x3d4044);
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
    this.az = -2.33;
    this.el = 0.34;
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
    this.visible = false;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.75;
    pmrem.dispose();
    room.dispose();

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2, 4, 2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1.75, right: 1.75, top: 1.75, bottom: -1.75, near: 1, far: 8 });
    key.shadow.normalBias = 0.004;
    key.shadow.bias = -0.0002;
    const rim = new THREE.DirectionalLight(0xffffff, 1.8);
    rim.position.set(-1, 1, -2);
    this.scene.add(key, key.target, rim);

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ opacity: 0.32 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.grid = new THREE.GridHelper(2.8, 28, 0x888888, 0x888888);
    this.grid.position.y = 0.001;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.16;
    this.scene.add(this.floor, this.grid);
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
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.draw(0);
  }

  draw(dt) {
    const w = this.current;
    if (!w) return;
    const unloading = w.task.unloading;
    w.tick(dt);
    if (unloading !== w.task.unloading) this.update();
    const { az, el } = w;
    const d = Math.max(2.11, 2.03 / this.camera.aspect) / 0.46;
    const target = new THREE.Vector3(0, 0.61, 0.37);
    this.camera.position.set(Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el));
    this.camera.position.multiplyScalar(d).add(target);
    this.camera.lookAt(target);
    this.renderer.render(this.scene, this.camera);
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
