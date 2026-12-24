// Task planners in MuJoCo coordinates (metres, radians, Z up).
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

// Footholds lie in the middle of each tread. The two long landings have
// room for all four feet. Waypoints are spaced by half the shoulder span.
const stride = 0.30;
const rise = 0.082;
export const steps = [
  { x: -0.75, width: 0.9, z: 0, goal: 0 },
  { x: -0.15, width: 0.3, z: rise, goal: 2 },
  { x: 0.15, width: 0.3, z: 2 * rise, goal: 3 },
  { x: 0.75, width: 0.9, z: 3 * rise, goal: 5 },
];
const height = index => rise * clamp(index - 1, 0, 3);

export class SpotTask {
  constructor() {
    this.index = 0;
    this.goal = 5;
    this.next = 0;
    this.phase = 0;
    this.wait = 0.35;
  }

  select(goal) {
    this.goal = goal;
    this.wait = 0;
  }

  advance(dt, q) {
    if (this.wait > 0) this.wait -= dt;
    else if (this.next === this.index) {
      if (this.index === this.goal) this.goal = this.index < 3 ? 5 : 0;
      this.next += Math.sign(this.goal - this.index);
    }
    if (this.next !== this.index) {
      this.phase = Math.min(1, this.phase + dt / 0.86);
      if (this.phase === 1) {
        this.index = this.next;
        this.phase = 0;
        if (this.index === this.goal) this.wait = 1.45;
      }
    }
    const p = this.phase;
    const travel = p - 0.07 * Math.sin(2 * Math.PI * p);
    const x = steps[0].x + stride * mix(this.index, this.next, travel);
    const front = mix(height(this.index + 1), height(this.next + 1), smooth(p));
    const rear = mix(height(this.index - 1), height(this.next - 1), smooth(p));
    const pitch = -Math.atan2(front - rear, 0.5957);
    const z = 0.516 + (front + rear) / 2 + 0.009 * Math.sin(2 * Math.PI * p) ** 2;
    q.set([x, 0, z, Math.cos(pitch / 2), 0, Math.sin(pitch / 2), 0]);
    const c = Math.cos(pitch), s = Math.sin(pitch);
    for (let leg = 0; leg < 4; leg++) {
      // Alternate diagonal pairs. Keep stance feet fixed in the world;
      // lift the swing pair above the higher edge before crossing it.
      const side = leg < 2 ? 1 : -1;
      const a = this.index + side, b = this.next + side;
      const t = clamp(2 * p - (leg === 0 || leg === 3 ? 0 : 1), 0, 1);
      const dx = steps[0].x + stride * mix(a, b, smooth(t)) - x;
      const lift = Math.sin(Math.PI * t) ** 2 * (0.065 + Math.abs(height(a) - height(b)) * 0.65);
      const dz = 0.036 + mix(height(a), height(b), smooth(t)) + lift - z;
      // Solve the hip and knee in the pitched torso frame. The knee
      // anchor on Spot is 25 mm forward of the upper link's centreline.
      const u = dx * c - dz * s - side * 0.29785, v = dx * s + dz * c;
      const upper = Math.hypot(0.025, 0.32), lower = 0.3365;
      const bias = Math.atan2(0.025, 0.32);
      const cosKnee = (u * u + v * v - upper ** 2 - lower ** 2) / (2 * upper * lower);
      const knee = -Math.acos(clamp(cosKnee, -1, 1));
      const hip = Math.atan2(-u, -v) - Math.atan2(lower * Math.sin(knee), upper + lower * Math.cos(knee));
      q[8 + 3 * leg] = hip + bias;
      q[9 + 3 * leg] = knee - bias;
    }
  }
}

const open = 0.039, closed = 0.0249;
const home = i => [-0.535 + i * 0.24, -0.67, 0.43];
const tower = i => [0.425, -0.775, 0.70 + i * 0.10];

// Convert a fingertip centre into the Menagerie joint order. Each of the
// four telescope sections contributes 1/4 of the horizontal extension.
function stretchPose(x, y, z, grip) {
  const base = x + 0.021331;
  const wheel = -base / 0.0508;
  const reach = (-y - 0.35415) / 4;
  const fingers = 10 * grip;
  const tilt = -Math.atan2(1.302 - z, -y);
  return [base, 0, 0, 1, 0, 0, 0, wheel, wheel, z - 0.52397,
    reach, reach, reach, reach, 0, grip, fingers, 0, -fingers, fingers, 0, fingers, -1.61, tilt];
}

export class StretchTask {
  constructor() {
    this.order = [0, 1, 2];
    this.count = 0;
    this.unloading = false;
    this.moves = [];
    this.pose = stretchPose(-0.24, -0.43, 0.58, open);
    this.elapsed = 0;
  }

  select(i) {
    // While still lining up, we can retarget the current pickup directly.
    if (!this.unloading && this.moves.length && this.moves[0].approach && this.order.indexOf(i) >= this.count) {
      this.pose = this.pose.map((start, j) => mix(start, this.moves[0].end[j], smooth(this.elapsed / this.moves[0].seconds)));
      this.moves = [];
      this.elapsed = 0;
    }
    // A request during a transfer queues the next reachable cube.
    const at = this.order.indexOf(i);
    const slot = this.count + (this.moves.length && !this.pause ? 1 : 0);
    if (!this.unloading && at >= slot) {
      this.order.splice(at, 1);
      this.order.splice(slot, 0, i);
    }
  }

  plan(q) {
    const level = this.unloading ? this.count - 1 : this.count;
    this.active = this.order[level];
    const addr = 24 + this.active * 7;
    const [x, y, z] = q.subarray(addr, addr + 3);
    const [toX, toY, toZ] = this.unloading ? home(this.active) : tower(level);
    this.destination = [toX, toY, toZ];
    const above = Math.max(z, toZ) + 0.14;
    // Retract before driving to avoid brushing the neighbouring blocks.
    const move = (seconds, ...target) => this.moves.push({ seconds, end: stretchPose(...target) });
    move(0.48 + Math.abs(x - this.pose[0]) * 1.25, x, -0.41, z + 0.14, open);
    this.moves[0].approach = true;
    move(0.65, x, y, z + 0.14, open);
    move(0.46, x, y, z, open);
    move(0.39, x, y, z, closed);
    move(0.45, x, y, z + 0.14, closed);
    move(0.78, x, -0.41, above, closed);
    move(0.55 + Math.abs(x - toX) * 1.25, toX, -0.41, above, closed);
    move(0.78, toX, toY, above, closed);
    move(0.45 + (above - toZ) * 0.7, toX, toY, toZ + 0.008, closed);
    move(0.35, toX, toY, toZ + 0.008, open);
    move(0.45, toX, toY, toZ + 0.14, open);
    move(0.66, toX, -0.41, toZ + 0.14, open);
  }

  // Prescribe only the robot joints and their velocities. The free blocks
  // are grasped by friction and integrated by MuJoCo throughout the move.
  advance(dt, q, v) {
    if (!this.moves.length) this.plan(q);
    const { seconds, end } = this.moves[0];
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / seconds);
    const u = smooth(t), speed = 6 * t * (1 - t) / seconds;
    for (let j = 0; j < end.length; j++) {
      q[j] = mix(this.pose[j], end[j], u);
      if (j !== 3) v[j > 3 ? j - 1 : j] = (end[j] - this.pose[j]) * speed;
    }
    if (t < 1) return;
    this.pose = end;
    this.elapsed = 0;
    this.moves.shift();
    if (this.moves.length) return;
    if (this.pause) { this.pause = false; return; }

    const addr = 24 + this.active * 7;
    const error = this.destination.map((value, i) => value - q[addr + i]);
    if (!(Math.hypot(...error) < 0.025)) {
      this.failed = true;
      return;
    }
    this.count += this.unloading ? -1 : 1;
    if (this.count === 3 || this.count === 0) {
      this.unloading = this.count === 3;
      this.moves.push({ seconds: 1.1, end });
      this.pause = true;
    }
  }
}
