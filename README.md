# jdvakil.github.io

Personal site of Jay Vakil. Plain static HTML/CSS/JS served by GitHub Pages; there is no build step.

## Layout

```
index.html              home page (bio, publications, experience, press, teaching)
bouldering.html         bouldering reels
assets/css/site.css     design tokens, light/dark themes, all page styles
assets/js/site.js       theme toggle, nav, lazy video, portrait swap, robot boot
assets/js/fr3-sim.js    MuJoCo simulation + IK controller + pick-and-place autopilot
assets/js/fr3-viewer.js three.js renderer and pointer interaction
assets/js/robots.js     robot selector and loading states
assets/js/mobile-viewer.js  three.js workspaces for Spot and Stretch
assets/js/mobile-tasks.js   stair gait and block transfer planners
assets/js/mujoco-runtime.js shared, integrity-checked WebAssembly loader
assets/robots/           Menagerie rigs, visual meshes, previews and licenses
assets/js/snow.js       interactive snowfall for the homepage and bouldering intro
assets/fr3/             robot model: scene.xml (MJCF), collision meshes, fr3.glb (visuals)
media/web/              web-optimised images, videos, portraits and colour logos
tools/                  scripts that regenerate assets/fr3/fr3.glb, media/web/ and the logos
```

## Interactive demos

The Franka arm starts first. The other two robots load on demand. Drag to orbit
either scene, tap the robot or press Space to pause, and use the reset button
to restart. A still render is shown if WebGL or the shared runtime is unavailable.

- Boston Dynamics Spot climbs three steps and backs down. Tap a tread to change
  the destination. The planner alternates diagonal foot pairs and solves the leg
  angles against stair height. MuJoCo computes the resulting link poses.
  The gait is kinematic and assumes a supported torso.
- Hello Robot Stretch 2 drives between a low bench and a raised stand, stacks
  three cubes and returns them. Tap a cube on the bench to prioritize it.
  The planner prescribes base and joint motion. MuJoCo simulates fingertip
  friction, gravity, free cubes and contact with the stands at 500 Hz.

The two compact rigs retain Menagerie body frames, joint axes, ranges and
inertias. The GLBs contain simplified visual meshes. To rebuild the rigs and
meshes, run `python tools/make_mobile_robots.py ../mujoco_menagerie`.
The Spot model uses BSD-3-Clause and the Stretch model uses Clear BSD.
Their notices are in `assets/robots/`. Run `python tools/check_mobile_tasks.py`
with Node, NumPy and native MuJoCo available to test stair clearance, joint
limits and two full stack and return cycles offline.

The snowflake button toggles snowfall on both pages. Snow responds to pointer movement
and taps, pauses outside the viewport, and starts off for visitors who prefer reduced motion.

## The Franka arm

A Franka Research 3 with a Franka Hand, simulated live in the browser by the official
MuJoCo WebAssembly build (`@mujoco/mujoco`, loaded from jsDelivr) and rendered with three.js.

- Physics runs at 500 Hz. A damped-least-squares IK controller drives the arm's position
  actuators; the gripper uses the Menagerie Franka Hand tendon actuator.
- Visitors can hover to steer the gripper, click a block to pick it up, click the table (or
  another block) to place it, drag blocks to throw them, drag the arm to move it, and drag
  empty space to orbit. This only works on large screens with a mouse or trackpad; phones and
  tablets get a hands-off demo. After a few idle seconds the autopilot takes over again and cycles through arrangements on its own: a tower, a row sorted by
  colour, twin towers, and a 2x2 grid, clearing blockers and recovering thrown blocks.
- `window.fr3` exposes the running stage in the browser console (`fr3.sim` is the simulation).

The arm model comes from `mujoco_menagerie/franka_fr3` and the hand from
`mujoco_menagerie/franka_emika_panda`, both Apache-2.0 (licenses in `assets/fr3/`).

To test the simulation headless, load `assets/js/fr3-sim.js` in Node 18+ with
`@mujoco/mujoco` installed and feed it `assets/fr3/scene.xml` plus the files in
`assets/fr3/meshes/`.

## Local preview

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Logo masks use root-relative URLs (`/media/web/logos/...`), so preview from the repo root.
