"""
Bon 3D — the receipt mascot, modelled, rigged and animated from code.

    blender -b --factory-startup -P scripts/bon3d/bon.py -- <out_dir> [--still]

Renders transparent PNG frames + meta.json (hand positions per frame, in pixels) to
<out_dir>. scripts/bon3d/build.mjs packs them into public/bon3d/bon.webp (sprite sheet).

Animations
  pull   36 frames, loops — hand-over-hand pulling the data string, looking up
  cheer  30 frames, plays once — lets go, jumps, arms up, happy ^^ eyes
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "bon3d_out")
STILL = "--still" in argv
os.makedirs(os.path.join(OUT, "frames"), exist_ok=True)

RES_X, RES_Y = 576, 720          # rendered at 2x, packed at half size
PULL = (1, 36)                    # frames 1..36, frame 37 == frame 1
CHEER = (101, 130)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ───────────────────────── materials ─────────────────────────
def mat(name, color, rough=0.55, emit=None, emit_strength=0.0, sss=0.0, spec=0.35):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = spec
    if sss and "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = sss
        bsdf.inputs["Subsurface Radius"].default_value = (0.2, 0.12, 0.08)
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return m

def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

PAPER = mat("paper", srgb("#FFFDF6"), rough=1.0, spec=0.0, emit=srgb("#FFF6EA"), emit_strength=0.32)
INK = mat("ink", srgb("#231C18"), rough=0.6, spec=0.15)
GLOSS = mat("eye", srgb("#1A1412"), rough=0.08, spec=1.0)
WHITE = mat("glint", (1, 1, 1), rough=0.2, emit=(1, 1, 1), emit_strength=2.0)
BLUSH = mat("blush", srgb("#FF5C86"), rough=0.8, spec=0.0, emit=srgb("#FF6F91"), emit_strength=0.15)
MOUTH = mat("mouth", srgb("#3A1E1A"), rough=0.4)
TONGUE = mat("tongue", srgb("#FF6F91"), rough=0.5)
ORANGE = mat("orange", srgb("#F2541F"), rough=0.6, spec=0.1, emit=srgb("#FF5A2A"), emit_strength=0.25)
LINE = mat("line", srgb("#7E7369"), rough=0.9, spec=0.0)
OUTLINE = mat("outline", srgb("#231C18"), rough=1.0, emit=srgb("#231C18"), emit_strength=1.0)
OUTLINE.use_backface_culling = True

def outline(obj, thickness=0.022):
    """inverted-hull ink outline (sticker look, like the 2D app style)"""
    # curve-filled meshes can come out with inward normals → the hull would grow inwards
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.materials.append(OUTLINE)
    s = obj.modifiers.new("outline", "SOLIDIFY")
    s.thickness = thickness
    s.offset = 1
    s.use_flip_normals = True
    s.use_rim = False
    s.material_offset = len(obj.data.materials) - 1

def to_mesh(obj):
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.view_layer.objects.active

def shape2d(name, pts, extrude, bevel, material, loc, parent=None, res=3):
    """closed 2D outline in the XZ plane (pts as (x, z)), extruded towards the camera (-Y)"""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = res
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, (x, z) in zip(sp.points, pts):
        p.co = (x, z, 0, 1)
    sp.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(ob)
    ob.rotation_euler = (math.radians(90), 0, 0)
    ob.location = loc
    ob = to_mesh(ob)
    ob.data.materials.clear()
    ob.data.materials.append(material)
    if parent:
        ob.parent = parent
    return ob

def arc(cx, cz, r, a0, a1, n):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

def blob(name, size, loc, material, parent, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = size
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(material)
    ob.parent = parent
    return ob

def rounded_bar(name, w, h, loc, material, parent):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = (w / 2, 0.012, h / 2)
    bpy.ops.object.transform_apply(scale=True)
    b = ob.modifiers.new("bevel", "BEVEL")
    b.width = h / 2 * 0.95
    b.segments = 4
    ob.data.materials.append(material)
    ob.parent = parent
    return ob

# ───────────────────────── rig root ─────────────────────────
root = bpy.data.objects.new("root", None)          # at the feet; squash/stretch + jump
scene.collection.objects.link(root)
root.rotation_euler = (0, 0, math.radians(-14))     # a touch of 3/4 view

# ───────────────────────── body: receipt paper ─────────────────────────
W, H, R = 1.2, 1.9, 0.14
x0, x1 = -W / 2, W / 2
pts = []
pts += arc(x0 + R, H - R, R, 180, 90, 6)
pts += arc(x1 - R, H - R, R, 90, 0, 6)
teeth = 6
zig = 0.1
pts.append((x1, zig))
for i in range(teeth * 2 + 1):                     # torn bottom edge
    x = x1 - (W * i / (teeth * 2))
    pts.append((x, 0.0 if i % 2 else zig))
pts.append((x0, zig))
body = shape2d("body", pts, extrude=0.075, bevel=0.035, material=PAPER, loc=(0, 0, 0), parent=root, res=4)
# ink outline: a slightly bigger copy of the body sitting just behind it (sticker backing).
# (an inverted hull needs backface culling, which EEVEE ignores in final renders)
backing = body.copy()
backing.data = body.data.copy()
scene.collection.objects.link(backing)
backing.data.materials.clear()
backing.data.materials.append(OUTLINE)
backing.parent = root
backing.scale = (1.045, 1.0, 1.03)
backing.location = (0, 0.045, -0.95 * 0.03)
FRONT = -0.115                                     # body front surface (y)

# printed lines + orange total line
rounded_bar("line1", 0.52, 0.055, (-0.06, FRONT - 0.008, 0.62), LINE, root)
rounded_bar("line1b", 0.14, 0.055, (0.3, FRONT - 0.008, 0.62), LINE, root)
rounded_bar("line2", 0.38, 0.055, (-0.13, FRONT - 0.008, 0.45), LINE, root)
rounded_bar("line2b", 0.2, 0.055, (0.27, FRONT - 0.008, 0.45), LINE, root)
rounded_bar("total", 0.78, 0.065, (0, FRONT - 0.008, 0.27), ORANGE, root)

# ───────────────────────── face ─────────────────────────
face = bpy.data.objects.new("face", None)          # eyes look up by nudging this
scene.collection.objects.link(face)
face.parent = root

eyes = []
for sx in (-1, 1):
    e = blob(f"eye{sx}", (0.088, 0.035, 0.118), (0.21 * sx, FRONT - 0.005, 1.27), GLOSS, face)
    g = blob(f"glint{sx}", (0.032, 0.012, 0.032), (0.21 * sx + 0.03, FRONT - 0.045, 1.315), WHITE, face, 12)
    g2 = blob(f"glint2{sx}", (0.012, 0.008, 0.012), (0.21 * sx - 0.025, FRONT - 0.04, 1.22), WHITE, face, 8)
    eyes.append((e, g, g2))
    blob(f"blush{sx}", (0.1, 0.02, 0.055), (0.36 * sx, FRONT - 0.002, 1.07), BLUSH, face)

# happy ^^ eyes for the cheer (hidden during the pull)
happy = []
for sx in (-1, 1):
    cu = bpy.data.curves.new(f"happy{sx}", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.024
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(2)
    cx = 0.21 * sx
    for p, (x, z) in zip(sp.bezier_points, [(cx - 0.09, 1.22), (cx, 1.33), (cx + 0.09, 1.22)]):
        p.co = (x, FRONT - 0.02, z)
        p.handle_left_type = p.handle_right_type = "AUTO"
    ob = bpy.data.objects.new(f"happy{sx}", cu)
    scene.collection.objects.link(ob)
    ob.data.materials.append(INK)
    ob.parent = face
    happy.append(ob)

# mouth: open grin (half disc) + tongue
mouth_pts = [(0.13 * math.cos(math.radians(a)), 1.0 + 0.13 * math.sin(math.radians(a))) for a in range(180, 361, 10)]
mouth = shape2d("mouth", mouth_pts, extrude=0.012, bevel=0.012, material=MOUTH, loc=(0, FRONT + 0.005, 0), parent=face)
tongue_pts = [(0.07 * math.cos(math.radians(a)), 0.91 + 0.04 * math.sin(math.radians(a))) for a in range(0, 361, 20)]
tongue = shape2d("tongue", tongue_pts, extrude=0.008, bevel=0.008, material=TONGUE, loc=(0, FRONT - 0.012, 0), parent=face)

# ───────────────────────── arms (curves hooked to hand empties) ─────────────────────────
hands, elbows, arm_objs = [], [], []
for sx in (-1, 1):
    shoulder = Vector((0.6 * sx, -0.07, 0.98))
    cu = bpy.data.curves.new(f"arm{sx}", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.075
    cu.bevel_resolution = 5
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(2)
    hand0 = Vector((0.08 * sx, -0.05, 2.5))
    elbow0 = Vector((0.85 * sx, -0.05, 1.75))
    for p, co in zip(sp.bezier_points, (shoulder, elbow0, hand0)):
        p.co = co
        p.handle_left_type = p.handle_right_type = "AUTO"
    arm = bpy.data.objects.new(f"arm{sx}", cu)
    scene.collection.objects.link(arm)
    arm.data.materials.append(INK)

    hand = bpy.data.objects.new(f"hand{sx}", None)
    hand.location = hand0
    scene.collection.objects.link(hand)
    elbow = bpy.data.objects.new(f"elbow{sx}", None)
    elbow.location = elbow0
    scene.collection.objects.link(elbow)
    bpy.context.view_layer.update()
    for idx, target in ((1, elbow), (2, hand)):
        hk = arm.modifiers.new(f"hook{idx}", "HOOK")
        hk.object = target
        hk.vertex_indices_set([idx * 3, idx * 3 + 1, idx * 3 + 2])
        hk.matrix_inverse = target.matrix_world.inverted()
    # shoulder rides on the body
    arm.parent = root
    hands.append(hand)
    elbows.append(elbow)
    arm_objs.append(arm)

    # mitten
    m = blob(f"mitt{sx}", (0.13, 0.12, 0.13), (0, 0, 0), INK, None, 16)
    m.parent = hand

# ───────────────────────── animation ─────────────────────────
def key(ob, path, frame, value):
    setattr(ob, path, value)
    ob.keyframe_insert(path, frame=frame)

def elbow_for(sx, hand, lift):
    """elbow bulges outward between shoulder and hand"""
    sh = Vector((0.6 * sx, -0.07, 0.98 + lift))
    mid = (sh + hand) / 2
    return mid + Vector((0.34 * sx, -0.1, -0.1))

UP_Z, DOWN_Z = 2.78, 2.12
def pull_pose(t):
    """t in [0,1) over the loop: two pulls, hands alternate (hand-over-hand)"""
    # left hand phase 0, right hand phase .5
    out = {}
    for i, sx in enumerate((-1, 1)):
        ph = (t + (0.5 if sx > 0 else 0)) % 1
        # reach up quickly (0→.35), pull down slowly (.35→1)
        if ph < 0.35:
            k = ph / 0.35
            z = DOWN_Z + (UP_Z - DOWN_Z) * (0.5 - 0.5 * math.cos(math.pi * k))
        else:
            k = (ph - 0.35) / 0.65
            z = UP_Z - (UP_Z - DOWN_Z) * (0.5 - 0.5 * math.cos(math.pi * k))
        out[sx] = Vector((0.055 * sx, -0.06, z))
    return out

n = PULL[1] - PULL[0] + 1
for f in range(PULL[0], PULL[1] + 2):
    t = (f - PULL[0]) / n
    pose = pull_pose(t)
    # body tugs twice per loop
    tug = 0.5 - 0.5 * math.cos(4 * math.pi * t)          # 0..1..0..1..0
    key(root, "scale", f, (1 + 0.035 * tug, 1, 1 - 0.045 * tug))
    key(root, "location", f, (0, 0, 0.02 * (1 - tug)))
    key(root, "rotation_euler", f, (math.radians(-4 - 4 * tug), math.radians(2.5 * math.sin(2 * math.pi * t)), math.radians(-14)))
    lift = 0.0
    for i, sx in enumerate((-1, 1)):
        key(hands[i], "location", f, pose[sx])
        key(elbows[i], "location", f, elbow_for(sx, pose[sx], lift))
    key(face, "location", f, (0, 0, 0.035))              # eyes look up
    for h in happy:
        key(h, "hide_render", f, True)
    for e, g, g2 in eyes:
        for o in (e, g, g2):
            key(o, "hide_render", f, False)

# blink around frames 20–24
for e, g, g2 in eyes:
    for f, s in ((19, 0.118), (21, 0.014), (23, 0.118)):
        e.scale = (0.088, 0.035, s)
        e.keyframe_insert("scale", frame=f)
    for f, hide in ((19, False), (20, True), (23, False)):
        for o in (g, g2):
            key(o, "hide_render", f, hide)

# cheer: release, crouch, jump, land, arms up
C0 = CHEER[0]
def ease(a, b, k):
    k = 0.5 - 0.5 * math.cos(math.pi * max(0, min(1, k)))
    return a + (b - a) * k

for f in range(C0, CHEER[1] + 1):
    k = (f - C0) / (CHEER[1] - C0)
    # crouch 0-.15, jump .15-.55, land .55-.7, settle
    if k < 0.15:
        jz, sq = 0, ease(0, 1, k / 0.15)
    elif k < 0.55:
        u = (k - 0.15) / 0.4
        jz, sq = 0.42 * math.sin(math.pi * u), ease(1, -0.6, u * 3) if u < 0.33 else ease(-0.6, 0, (u - 0.33) / 0.67)
    elif k < 0.7:
        jz, sq = 0, ease(0.8, 0, (k - 0.55) / 0.15)
    else:
        jz, sq = 0, 0
    key(root, "scale", f, (1 + 0.06 * sq, 1, 1 - 0.08 * sq))
    key(root, "location", f, (0, 0, jz))
    key(root, "rotation_euler", f, (math.radians(-2), 0, math.radians(-14 + 8 * math.sin(k * math.pi * 2))))
    up = ease(0, 1, (k - 0.1) / 0.3)
    for i, sx in enumerate((-1, 1)):
        hand = Vector((ease(0.3 * sx, 0.95 * sx, up), -0.08, ease(2.3, 2.55, up) + jz + 0.08 * math.sin(k * 6 * math.pi) * up))
        key(hands[i], "location", f, hand)
        key(elbows[i], "location", f, elbow_for(sx, hand, jz) + Vector((0.1 * sx, 0, -0.1 * up)))
    key(face, "location", f, (0, 0, 0.0))
    for h in happy:
        key(h, "hide_render", f, False)
    for e, g, g2 in eyes:
        for o in (e, g, g2):
            key(o, "hide_render", f, True)

for ob in bpy.data.objects:
    if ob.animation_data and ob.animation_data.action:
        try:
            for fc in ob.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"
        except AttributeError:   # layered actions (Blender 4.4+)
            for layer in ob.animation_data.action.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for fc in bag.fcurves:
                            for kp in fc.keyframe_points:
                                kp.interpolation = "LINEAR"

# ───────────────────────── camera + lights ─────────────────────────
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 70
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
cam.location = (0, -7.2, 0.95)
target = Vector((0, 0, 1.55))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

def light(name, kind, energy, loc, color, size=1.0, look=(0, 0, 1.2)):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = color
    if kind == "AREA":
        ld.size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lo)
    return lo

light("key", "AREA", 900, (-3.2, -4.5, 4.2), (1.0, 0.95, 0.88), 3.0)
light("fill", "AREA", 380, (3.5, -3.5, 1.0), (0.9, 0.93, 1.0), 4.0)
light("front", "AREA", 260, (0.0, -6.0, 1.4), (1.0, 0.97, 0.94), 5.0, (0, 0, 1.2))
light("rim", "AREA", 900, (0.4, 3.0, 4.6), (0.75, 0.88, 1.0), 2.0, (0, 0, 1.5))   # glow from the fibres above
light("top", "SPOT", 600, (0, -0.8, 5.5), (1.0, 0.92, 0.8), look=(0, 0, 2.4))

world = bpy.data.worlds.new("w")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.22, 0.2, 0.26, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
scene.world = world

# ───────────────────────── render ─────────────────────────
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x, scene.render.resolution_y = RES_X, RES_Y
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
try:
    scene.view_settings.view_transform = "Standard"
except TypeError:
    pass
ee = scene.eevee
for attr, val in (("taa_render_samples", 64), ("use_raytracing", False), ("use_fast_gi", False),
                  ("shadow_ray_count", 4), ("shadow_step_count", 16), ("shadow_resolution_scale", 1.0),
                  ("gi_glossy_clamp", 2.0)):
    try:
        setattr(ee, attr, val)
    except (AttributeError, TypeError):
        pass
scene.render.fps = 30

# ink outline (sticker look, like the 2D app) — Freestyle silhouettes
scene.render.use_freestyle = False
scene.render.line_thickness_mode = "ABSOLUTE"
scene.render.line_thickness = 4.0
vl = scene.view_layers[0]
vl.use_freestyle = True
ls = vl.freestyle_settings.linesets[0] if vl.freestyle_settings.linesets else vl.freestyle_settings.linesets.new("ink")
ls.select_by_visibility = True
ls.select_by_edge_types = True
ls.select_silhouette = True
ls.select_border = True
ls.select_crease = False
if ls.linestyle is None:
    ls.linestyle = bpy.data.linestyles.new("ink")
ls.linestyle.color = srgb("#231C18")
ls.linestyle.thickness = 4.0

def hand_px(frame):
    scene.frame_set(frame)
    out = []
    for h in hands:
        v = world_to_camera_view(scene, cam, h.matrix_world.translation)
        out.append([round(v.x * RES_X / 2, 1), round((1 - v.y) * RES_Y / 2, 1)])  # half size (packed)
    return out

def render(frames, prefix):
    meta = []
    for i, f in enumerate(frames):
        meta.append(hand_px(f))
        scene.render.filepath = os.path.join(OUT, "frames", f"{prefix}_{i:03d}.png")
        bpy.ops.render.render(write_still=True)
    return meta

if STILL:
    render([1, 10, CHEER[0] + 14], "still")
    print("STILL DONE")
else:
    pull = render(list(range(PULL[0], PULL[1] + 1)), "pull")
    cheer = render(list(range(CHEER[0], CHEER[1] + 1)), "cheer")
    with open(os.path.join(OUT, "meta.json"), "w") as fh:
        json.dump({"w": RES_X // 2, "h": RES_Y // 2, "fps": 30, "pull": pull, "cheer": cheer}, fh)
    print("ANIM DONE", len(pull), len(cheer))
