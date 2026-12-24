// Both robot views share one framing, floor and lighting setup.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const HOME_VIEW = { az: 1.16, el: 0.30 };
const target = new THREE.Vector3(0.27, 0.35, 0);

export function createStudio(canvas) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.06).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  room.dispose();

  // The square renders use this lens and orbit. Fit that square uniformly
  // inside the stage, preserving the canvas aspect ratio for picking too.
  const camera = new THREE.PerspectiveCamera(25, 1, 0.05, 30);
  const poster = canvas.parentElement.querySelector('.robot-poster');
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return false;
    renderer.setSize(Math.round(width), Math.round(height), false);
    camera.aspect = width / height;
    camera.zoom = poster.getBoundingClientRect().width / height;
    camera.updateProjectionMatrix();
    return true;
  }
  function orbit({ az, el }) {
    camera.position.set(Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el));
    camera.position.multiplyScalar(3.1).add(target);
    camera.lookAt(target);
  }
  const span = 0.95;
  const key = new THREE.DirectionalLight(0xfff5e8, 2.25);
  key.target.position.set(0.3, 0.3, 0);
  key.position.set(2.6, 4, -2).add(key.target.position);
  key.castShadow = true;
  const resolution = small ? 1024 : 2048;
  key.shadow.mapSize.set(resolution, resolution);
  Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 9 });
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.003 * span;
  key.shadow.radius = resolution / 360;
  const rim = new THREE.DirectionalLight(0xe4efff, 2.4);
  rim.position.set(-1.6, 1.2, 1.4);
  const fill = new THREE.DirectionalLight(0xffffff, 0.55);
  fill.position.set(-1.7, 1, -0.6);
  scene.add(key, key.target, rim, fill);

  const plane = new THREE.PlaneGeometry(5, 5);
  const floor = new THREE.Mesh(plane, new THREE.ShadowMaterial({ depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const grid = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    vertexShader: GRID_VERT,
    fragmentShader: GRID_FRAG,
    uniforms: {
      uColor: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() },
      uAlpha: { value: 0.12 },
    },
    transparent: true, depthWrite: false, toneMapped: false,
  }));
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = 0.0005;
  grid.renderOrder = -2;
  scene.add(floor, grid);
  function applyTheme() {
    const css = getComputedStyle(document.documentElement);
    const uniforms = grid.material.uniforms;
    const rgb = css.getPropertyValue('--stage-grid').trim().split(/\s+/).map(n => Number(n) / 255);
    uniforms.uColor.value.setRGB(...rgb, THREE.SRGBColorSpace);
    uniforms.uAlpha.value = parseFloat(css.getPropertyValue('--stage-grid-alpha'));
    uniforms.uAccent.value.setStyle(css.getPropertyValue('--accent').trim());
    floor.material.opacity = parseFloat(css.getPropertyValue('--stage-shadow'));
  }
  applyTheme();
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return { scene, renderer, camera, orbit, resize };
}

// Mirror only meshes near the floor, without rendering the entire scene twice.
// Parenting the reflection to its source keeps it in sync even when thrown.
export function reflectBase(mesh) {
  const reflection = new THREE.Mesh(mesh.geometry, new THREE.ShaderMaterial({
    uniforms: { tint: { value: mesh.material.color } },
    vertexShader: `
      varying float height;
      varying float light;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        height = p.y;
        p.y = -p.y;
        light = 0.4 + 0.6 * abs(dot(normalMatrix * normal, normalize(vec3(1., 2., 1.))));
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float height;
      varying float light;
      void main() {
        float fade = 1.0 - smoothstep(0.0, 0.105, height);
        gl_FragColor = vec4(tint * light, 0.23 * fade * fade);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, transparent: true, depthWrite: false,
  }));
  reflection.renderOrder = -1;
  reflection.raycast = () => {};
  mesh.add(reflection);
}

const GRID_VERT = /* glsl */ `
  varying vec2 vXY;
  varying vec3 vClip;
  void main() {
    vXY = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vClip = gl_Position.xyw;
  }
`;

// Engineering-paper floor: 5 cm minor / 25 cm major lines, the robot's 855 mm reach
// circle, all fading out radially so the stage melts into the page.
const GRID_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uAlpha;
  varying vec2 vXY;
  varying vec3 vClip;
  float line(vec2 p, float spacing, float width) {
    vec2 q = p / spacing;
    vec2 footprint = max(fwidth(q), vec2(1e-5));
    vec2 g = abs(fract(q - 0.5) - 0.5) / footprint;
    // Fade lines that project to less than a few pixels apart at low angles.
    vec2 lines = max(1.0 - g / width, 0.0) * (1.0 - smoothstep(0.15, 0.45, footprint));
    return max(lines.x, lines.y);
  }
  float ring(float d, float r, float width) {
    return 1.0 - min(abs(d - r) / (fwidth(d) * width), 1.0);
  }
  void main() {
    vec2 edge = abs(vClip.xy / vClip.z);
    float fade = 1.0 - smoothstep(0.35, 0.98, length(vXY - vec2(0.27, 0.0)));
    fade *= 1.0 - smoothstep(0.68, 1.0, max(edge.x, edge.y));
    float minor = line(vXY, 0.05, 0.9) * 0.28;
    float major = line(vXY, 0.25, 1.1) * 0.7;
    float d = length(vXY);
    float reach = ring(d, 0.855, 1.2);
    float dash = step(0.55, fract(atan(vXY.y, vXY.x) * 72.0 / 6.2831853));
    float a = (max(minor, major) * uAlpha + 0.075 * fade) * fade;
    vec3 col = uColor;
    float ra = reach * dash * fade * fade * 0.4;
    col = mix(col, uAccent, ra / max(a + ra, 1e-4));
    gl_FragColor = vec4(col, clamp(a + ra, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

// Gift wrap changes only the surface. Collisions, grip and mass stay the same.
export function wrapBlocks(blocks) {
  const originals = blocks.map(block => block.material);
  let wrapped = false, gifts;
  return enabled => {
    if (wrapped === enabled) return;
    wrapped = enabled;
    if (!gifts) gifts = originals.map((material, index) => {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 128;
      const c = tile.getContext('2d');
      const paper = blocks.length === 3 ? ['#f06427', '#158abc', '#dfa718'] : ['#c91e35', '#087458', '#2447b0', '#7b1a37'];
      c.fillStyle = paper[index];
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = '#fff8d9';
      for (let x = 16; x < 128; x += 32) {
        for (let y = 16; y < 128; y += 32) c.fillRect(x - 2, y - 2, 4, 4);
      }
      for (let i = 0; i < 2; i++) {
        c.fillStyle = '#ffca53';
        c.fillRect(53, 0, 22, 128);
        c.fillStyle = '#fff0b8';
        c.fillRect(56, 0, 2, 128);
        c.fillRect(70, 0, 2, 128);
        c.translate(128, 0);
        c.rotate(Math.PI / 2);
      }
      const gift = material.clone();
      gift.color.set(0xffffff);
      gift.map = new THREE.CanvasTexture(tile);
      gift.map.colorSpace = THREE.SRGBColorSpace;
      return gift;
    });
    blocks.forEach((block, i) => { block.material = (enabled ? gifts : originals)[i]; });
  };
}

export function celebrate(canvas, camera, block) {
  const hero = canvas.closest('[data-gifts]');
  if (!hero || !block) return;
  const point = block.getWorldPosition(new THREE.Vector3()).project(camera);
  const bounds = canvas.getBoundingClientRect(), parent = hero.getBoundingClientRect();
  const x = bounds.left - parent.left + bounds.width * (1 + point.x) / 2;
  const y = bounds.top - parent.top + bounds.height * (1 - point.y) / 2;
  hero.dispatchEvent(new CustomEvent('flurry', { detail: { x, y } }));
}
