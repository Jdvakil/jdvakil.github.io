# jdvakil.github.io

Personal site of Jay Vakil. Plain static HTML/CSS/JS served by GitHub Pages; there is no build step.

## Layout

```
index.html              home page (bio, publications, experience, press, teaching)
bouldering.html         bouldering reels
assets/css/site.css     design tokens, light/dark themes, all page styles
assets/js/site.js       theme toggle, nav, publication player, portrait swap, robot boot
assets/js/publications.js  BibTeX from the visible publication metadata
assets/js/experiments.js   interactive illustrations of three research concepts
assets/js/studio.js     shared lighting, reflections, shadows, floor grid and gift wrap
assets/js/fr3-sim.js    MuJoCo simulation + IK controller + pick-and-place autopilot
assets/js/fr3-viewer.js three.js renderer and pointer interaction
assets/js/robots.js     robot selector and loading states
assets/js/mobile-viewer.js  three.js workspace for Stretch
assets/js/mobile-tasks.js   Stretch block transfer planner
assets/js/mujoco-runtime.js shared, integrity-checked WebAssembly loader
assets/robots/           Stretch rig, meshes and license, plus both robot previews
assets/js/snow.js       interactive snowfall for the homepage and bouldering intro
assets/fr3/             robot model: scene.xml (MJCF), collision meshes, fr3.glb (visuals)
media/web/              web-optimised images, videos, portraits and colour logos
tools/                  scripts that regenerate assets/fr3/fr3.glb, media/web/ and the logos
```

## Interactive demos

The Franka arm starts first. Hello Robot Stretch 2 loads on demand. Each
robot has a transparent WebP render of its initial pose, which fades out after
the first live frame. If WebGL or the shared runtime is unavailable, the
selected robot remains visible as a still. Keep the camera framing and
startup poses in sync with the images when updating either model.

Use the expand button or press **P** to open the robot playground. A live
robot can enter browser fullscreen. During loading or when fullscreen is
unavailable the playground fills the viewport. The four Franka buttons start
a fresh arrangement. The three Stretch buttons restart with the chosen cube.
Press **G** or tap the gift icon to wrap the blocks. With snow enabled, each
placement sends up a small burst of gold sparks. Escape closes the playground.

Stretch drives between a low bench and a raised stand, stacks three cubes and
returns them. Tap a cube to prioritize it, drag to orbit, or press Space to
pause. The planner prescribes base and joint motion. MuJoCo simulates fingertip
friction, gravity, free cubes and contact with the stands at 500 Hz.

The Stretch rig retains Menagerie body frames, joint axes, ranges and inertias.
Its Clear BSD notice is in `assets/robots/LICENSE-stretch`. Rebuild the rig and
meshes with `python tools/make_mobile_robots.py ../mujoco_menagerie`. Run
`python tools/check_mobile_tasks.py` with Node, NumPy and native MuJoCo
available to test two full stack and return cycles offline.

The snowflake button toggles snowfall on both pages. Snow responds to pointer movement
and taps, pauses outside the viewport, and starts off for visitors who prefer reduced motion.

## Publications

Hover over a paper or focus its controls to preview its clip. Touch screens
play visible previews. Open a thumbnail to watch the full clip, then use the
arrow buttons or keys to change videos. The player reads `data-full` from each
button and falls back to its preview source. Escape closes the player.

The first three papers have interactive illustrations. These use simplified
mechanics with illustrative parameters. The first models sliding friction,
the second computes clearance for two inverse kinematics solutions, and the
third applies a torque limit to a horizontal arm carrying a point mass.

Each article has a stable `data-cite` key. The BibTeX reader uses the displayed
title, author order, venue, submission status and optional project link.
Keep the author names comma-separated and mark submissions with `.pending`
so that they export as unpublished.

## The Franka arm

A Franka Research 3 with a Franka Hand, simulated live in the browser by the official
MuJoCo WebAssembly build (`@mujoco/mujoco`, loaded from jsDelivr) and rendered with three.js.

- Physics runs at 500 Hz. A damped-least-squares IK controller drives the arm's position
  actuators; the gripper uses the Menagerie Franka Hand tendon actuator.
- Visitors can hover to steer the gripper, click a block to pick it up, click the table (or
  another block) to place it, drag blocks to throw them, drag the arm to move it, and drag
  empty space to orbit. Phones and tablets get a hands-off preview on the page.
  In the playground, touch works directly and the arm waits for a tap or drag
  before handing over control. After a few idle seconds the autopilot takes
  over and cycles through a tower, a row sorted by colour, twin towers and a
  2x2 grid, clearing blockers and recovering thrown blocks.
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
