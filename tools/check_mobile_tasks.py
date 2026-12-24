"""Exercise the browser planners offline with Node and native MuJoCo.

Run from any directory with: python tools/check_mobile_tasks.py
"""
from pathlib import Path
import json
import subprocess

import mujoco as mj
import numpy as np

assets = Path(__file__).resolve().parents[1] / 'assets'
planners = (assets / 'js/mobile-tasks.js').read_text()


def run(script):
    data = subprocess.check_output(['node', '--input-type=module'], input=(planners + script).encode())
    return np.frombuffer(data, dtype=np.float64)


def check_spot():
    model = mj.MjModel.from_xml_path(str(assets / 'robots/spot.xml'))
    data = mj.MjData(model)
    samples = run("""
const task = new SpotTask(), q = new Float64Array(19), rows = [];
for (let i = 0; i < 1600; i++) {
  if (i === 1200) task.select(2);
  task.advance(0.01, q);
  rows.push(...q);
}
process.stdout.write(Buffer.from(new Float64Array(rows).buffer));
""").reshape(-1, model.nq)
    assert np.isclose(samples[:, 0].max(), .75)
    assert np.isclose(samples[1150, 0], -.75)
    assert np.isclose(samples[1450, 0], -.15)
    for pose in samples:
        data.qpos[:] = pose
        mj.mj_forward(model, data)
        assert np.all(pose[7:] >= model.jnt_range[1:, 0])
        assert np.all(pose[7:] <= model.jnt_range[1:, 1])
        ground = .082 * np.searchsorted([-.30, 0, .30], data.site_xpos[:, 0])
        clearance = data.site_xpos[:, 2] - ground - .036
        assert clearance.min() >= -1e-6
        assert (clearance < 1e-6).sum() >= 2
    print('Spot reached both landings and the selected tread with no foot penetration.')


def check_stretch():
    model = mj.MjModel.from_xml_path(str(assets / 'robots/stretch.xml'))
    data = mj.MjData(model)
    # Transfer plans read block positions once at pickup and check them at
    # completion. Batch the intervening servo commands across the Node boundary.
    for cycle, order in enumerate(([0, 1, 2], [2, 0, 1])):
        for i in range(6):
            level = min(i, 5 - i)
            cube = order[level]
            state = dict(order=order, count=i if i < 3 else 6 - i, unloading=i >= 3)
            if i or cycle:
                state['pose'] = data.qpos[:24].tolist()
            script = f"""
const task = Object.assign(new StretchTask(), {json.dumps(state)});
const q = new Float64Array({json.dumps(data.qpos.tolist())}), v = new Float64Array(41);
const rows = [];
do {{
  task.advance({model.opt.timestep}, q, v);
  rows.push(...q.subarray(0, 24), ...v.subarray(0, 23));
}} while (task.moves.length && !task.pause);
process.stdout.write(Buffer.from(new Float64Array(rows).buffer));
"""
            for row in run(script).reshape(-1, 47):
                data.qpos[:24] = row[:24]
                data.qvel[:23] = row[24:]
                data.qfrc_applied[:23] = data.qfrc_bias[:23]
                mj.mj_step(model, data)
            goal = [.425, -.775, .70 + .10 * level] if i < 3 else [-.535 + cube * .24, -.67, .43]
            error = np.linalg.norm(data.body(f'cube{cube}').xpos - goal)
            assert error < .01, (order, i, error)
        print(f'Stretch stacked and returned all three cubes in pickup order {order}.')


if __name__ == '__main__':
    check_spot()
    check_stretch()
