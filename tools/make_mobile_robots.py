"""Export the Menagerie task rigs and web meshes.

Run with Python, MuJoCo, Open3D, NumPy and trimesh:
    python tools/make_mobile_robots.py ../mujoco_menagerie
"""
import shutil
import sys
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

import mujoco as mj
import numpy as np
import open3d as o3d
import trimesh

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'robots'
OUT.mkdir(exist_ok=True)


def vec(values):
    return ' '.join(f'{v:.10g}' for v in values)


def rotation(quat):
    mat = np.empty(9)
    mj.mju_quat2Mat(mat, quat)
    return mat.reshape(3, 3)


def visuals(m, name):
    """Bake compiled mesh scale and local offsets, preserving each link frame."""
    parts = defaultdict(list)
    for i in range(m.ngeom):
        g = m.geom(i)
        if g.group[0] != 2 or g.type[0] != mj.mjtGeom.mjGEOM_MESH:
            continue
        mat = m.material(g.matid[0]).name
        if 'Sticker' in mat:
            continue
        k = g.dataid[0]
        va, fa = m.mesh_vertadr[k], m.mesh_faceadr[k]
        faces = m.mesh_face[fa:fa + m.mesh_facenum[k]]
        vertices = m.mesh_vert[va:va + m.mesh_vertnum[k]] @ rotation(g.quat).T + g.pos
        parts[m.body(g.bodyid[0]).name, mat].append(trimesh.Trimesh(vertices, faces))
    scene = trimesh.Scene()
    for (link, mat), pieces in parts.items():
        raw = trimesh.util.concatenate(pieces)
        surface = o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(raw.vertices),
                                            o3d.utility.Vector3iVector(raw.faces))
        target = int(np.clip(raw.area * 35000, 220, 19000))
        if target < len(raw.faces):
            surface = surface.simplify_quadric_decimation(target)
        mesh = trimesh.Trimesh(np.asarray(surface.vertices), np.asarray(surface.triangles))
        mesh = trimesh.graph.smooth_shade(mesh, angle=np.deg2rad(38))
        mesh.metadata.clear()
        rgb = np.maximum(m.material(mat).rgba[:3], .008)
        if mat == 'wrap':
            rgb = [1, .54, .015]
        elif 'Black' in mat or mat == 'Carbon_Fiber':
            rgb = [.042, .045, .05] if mat != 'Pure_Black' else [.008] * 3
        pbr = trimesh.visual.material.PBRMaterial(name=mat, baseColorFactor=[*rgb, 1.0],
                    metallicFactor=.48 if 'Metal' in mat else .12, roughnessFactor=.38)
        mesh.visual = trimesh.visual.TextureVisuals(material=pbr)
        scene.add_geometry(mesh, node_name=f'{link}__{mat}')
    scene.export(str(OUT / f'{name}.glb'), include_normals=True)
    print(name, sum(len(mesh.faces) for mesh in scene.geometry.values()), 'triangles')


def rig(m, name):
    # Joint positions are planned directly. Only the contact surfaces needed
    # for the task are retained in the physics model, separately from the GLB.
    root = ET.Element('mujoco', model=name)
    ET.SubElement(root, 'compiler', angle='radian')
    ET.SubElement(root, 'option', timestep='.002', cone='elliptic', impratio='100', integrator='implicitfast')
    if name == 'stretch':
        # Reflected inertia for the high-gain position servo. Cube joints
        # stay free. A box approximates the flat contact patch on each pad.
        ET.SubElement(ET.SubElement(root, 'default'), 'joint', armature='10')
    bodies = [ET.SubElement(root, 'worldbody')]
    for i in range(1, m.nbody):
        b = m.body(i)
        node = ET.SubElement(bodies[b.parentid[0]], 'body', name=b.name, pos=vec(b.pos), quat=vec(b.quat))
        bodies.append(node)
        if b.mass[0] > 0:
            ET.SubElement(node, 'inertial', mass=vec(b.mass), pos=vec(b.ipos),
                          quat=vec(b.iquat), diaginertia=vec(b.inertia))
        for j in range(b.jntadr[0], b.jntadr[0] + b.jntnum[0]):
            joint = m.joint(j)
            if joint.type[0] == mj.mjtJoint.mjJNT_FREE:
                ET.SubElement(node, 'freejoint')
                continue
            kind = 'slide' if joint.type[0] == mj.mjtJoint.mjJNT_SLIDE else 'hinge'
            elem = ET.SubElement(node, 'joint', name=joint.name, type=kind,
                                 pos=vec(joint.pos), axis=vec(joint.axis))
            if joint.limited[0]:
                elem.set('range', vec(joint.range))
        if b.name.endswith('_lleg'):
            ET.SubElement(node, 'site', name=b.name[:2], pos='0 0 -.3365', size='.036')
        if b.name.startswith('rubber_tip'):
            ET.SubElement(node, 'geom', type='box', pos='0 0 .012', size='.015 .015 .005',
                          friction='2 .01 .001', condim='4', solref='.006 1')
    if name == 'stretch':
        world = bodies[0]
        ET.SubElement(world, 'geom', type='plane', size='2 2 .1')
        for i, (x, y, z, width) in enumerate([(-.295, -.67, .38, .76), (.425, -.775, .65, .36)]):
            ET.SubElement(world, 'geom', name=f'stand{i}', type='box', pos=vec([x, y, z / 2]),
                          size=vec([width / 2, .16, z / 2]))
        for i, x in enumerate([-.535, -.295, -.055]):
            cube = ET.SubElement(world, 'body', name=f'cube{i}', pos=vec([x, -.67, .43]))
            ET.SubElement(cube, 'freejoint')
            ET.SubElement(cube, 'geom', type='box', size='.05 .05 .05', mass='.09', solref='.006 1')
    ET.indent(root)
    path = OUT / f'{name}.xml'
    ET.ElementTree(root).write(path, encoding='unicode')
    compiled = mj.MjModel.from_xml_path(str(path))
    if name == 'stretch':
        assert np.all(compiled.dof_armature[23:] == 0)
    assert np.allclose(m.jnt_axis, compiled.jnt_axis[:m.njnt])
    assert np.allclose(m.body_pos, compiled.body_pos[:m.nbody])


for directory, robot in [('boston_dynamics_spot', 'spot'), ('hello_robot_stretch', 'stretch')]:
    source = Path(sys.argv[1]) / directory
    model = mj.MjModel.from_xml_path(str(source / f'{robot}.xml'))
    shutil.copyfile(source / 'LICENSE', OUT / f'LICENSE-{robot}')
    rig(model, robot)
    visuals(model, robot)
