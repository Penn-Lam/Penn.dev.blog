# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1", "numpy", "pillow", "scipy"]
# ///
"""
[INPUT]: 无外部素材。依赖 uv（按上面的声明装好 Blender 的 bpy 模块）；命令行工具 slimdeer 0.3.1 以上
[OUTPUT]: public/assets/window-{default,sunny,dusk}.avif（每个场景一张：外壳、内框、遮光板拼在一起）、
          public/assets/window-clouds.avif（云海的明暗，灰度）、window-puffs.avif（低空的薄云，白色带透明度）
[POS]: 首页舷窗的贴图来源。窗的形状、塑料和胶条的材质、三个场景的光都在这里定；天空的颜色和云的运动在 scene-window.module.css。
       窗体用 Blender 的 Cycles 渲染：窗外是一张发光的天空，再加一束从左侧射进来的阳光和机舱里的顶光。
       轮廓的比例来自一张真实舷窗照片，用超椭圆拟合，左右对称。
       SHEET 里的位置和尺寸要和 scene-window.module.css 对上；SHADE_BOTTOM、PANE 要和 scene-window.js 的常量对上。
       用法：uv run scripts/scene-window/render.py [default|sunny|dusk|clouds …] [--samples 64]。不写就全部重出，四核约 3 分钟。
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""

import argparse
import math
import subprocess
import tempfile
import warnings
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, shift

warnings.filterwarnings("ignore", category=DeprecationWarning)

ASSETS = Path(__file__).resolve().parents[2] / "public/assets"

# All lengths are window units: the window is 120 wide and 172.61 high, y points down, 1 unit = 1 CSS px.
WIDTH, HEIGHT = 120, 172.61
PX = 3  # texture pixels per unit: sharp on 3x screens

# Contours: half width, y of the widest line, top, bottom, (x, y) exponents of the top half, of the bottom half
OUTER = (60.0, 76.9, 0.0, HEIGHT, (3.2, 3.45), (3.25, 4.2))
RIDGE = (49.2, 66.2, 16.6, 157.4, (4.6, 2.25), (3.5, 5.2))
STEP = (46.6, 66.2, 19.6, 154.2, (4.4, 2.3), (3.3, 5.0))
PANE = (41.4, 68.9, 28.2, 146.8, (2.0, 2.35), (2.0, 5.4))
SHADE_BOTTOM = 33.5  # lower edge of the open shade

# Layer rectangles in the window (x, y, w, h) and their place in the sheet
RECT = {"housing": (-14, -10, 148, 200), "reveal": (8, 14, 104, 146), "shade": (8, -110, 104, 150)}
SHEET = {"size": (254, 298), "housing": (0, 0), "reveal": (150, 0), "shade": (150, 148)}

# sky: colours the window casts into the frame, top to bottom (the palette in scene-window.module.css)
# sun: colour, strength, direction of travel; cast: colour of baked shadows
SCENES = {
    "default": {
        "plastic": (0.84, 0.812, 0.778), "shade": (0.70, 0.675, 0.635), "page": (0.8, 0.8, 0.8),
        "sky": ("#88c0fb", "#a9d4fc", "#dfeefa", "#c7d8ea", "#b6cae0"), "sky_power": 2.5,
        "sun": ((1, 0.84, 0.64), 9.0, (0.90, -0.22, 0.36)),
        "cabin": (0.44, 0.45, 0.47), "lamp": ((1, 0.98, 0.95), 0.80), "cast": (70, 62, 56),
    },
    "sunny": {
        "plastic": (0.85, 0.818, 0.772), "shade": (0.71, 0.68, 0.63), "page": (0.8, 0.8, 0.8),
        "sky": ("#5fabee", "#90c8f6", "#dff0fb", "#c8ddf0", "#b9d0e8"), "sky_power": 2.7,
        "sun": ((1, 0.87, 0.66), 13.0, (0.80, -0.48, 0.36)),
        "cabin": (0.44, 0.445, 0.455), "lamp": ((1, 0.97, 0.92), 0.85), "cast": (70, 60, 52),
    },
    "dusk": {
        "plastic": (0.80, 0.77, 0.78), "shade": (0.60, 0.56, 0.62), "page": (0.2, 0.25, 0.42),
        "sky": ("#5a78aa", "#8086ad", "#d28696", "#a07a9b", "#6a7099"), "sky_power": 4.2,
        "sun": ((1, 0.52, 0.38), 5.5, (0.93, -0.05, 0.36)),
        "cabin": (0.235, 0.23, 0.38), "lamp": ((0.76, 0.75, 1), 0.42), "cast": (24, 18, 56),
    },
}  # fmt: skip

N = 720  # points per contour


# ---------------------------------------------------------------- contours
def contour(shape):
    """N points, clockwise from the top centre, evenly spaced along each quarter."""
    a, y0, top, bottom, top_exp, bottom_exp = shape

    def quarter(b, exp, sign):
        s = np.linspace(0, math.pi / 2, 6000)
        x, y = a * np.sin(s) ** (2 / exp[0]), b * np.cos(s) ** (2 / exp[1])
        length = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
        u = np.linspace(0, length[-1], N // 4 + 1)
        return np.c_[np.interp(u, length, x), y0 + sign * np.interp(u, length, y)]

    t, b = quarter(y0 - top, top_exp, -1), quarter(bottom - y0, bottom_exp, 1)
    mirror = [-1, 1]
    return np.r_[t[:-1], b[::-1][:-1], b[:-1] * mirror, t[::-1][:-1] * mirror] + [WIDTH / 2, 0]


def inset(shape, d):
    """The contour moved by d units towards the glass."""
    p = contour(shape)
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    n = np.c_[-t[:, 1], t[:, 0]] / np.linalg.norm(t, axis=1, keepdims=True)
    n = gaussian_filter(n, (5, 0), mode="wrap")
    return p + d * n / np.linalg.norm(n, axis=1, keepdims=True)


def coverage(shape, rect, oversample=4):
    """Antialiased mask of a contour, rasterised in a layer rectangle."""
    a, y0, top, bottom, top_exp, bottom_exp = shape
    x, y, w, h = rect
    n = PX * oversample
    yy, xx = np.mgrid[0 : h * n, 0 : w * n]
    dx, dy = np.abs((xx + 0.5) / n + x - WIDTH / 2) / a, (yy + 0.5) / n + y - y0
    up = dx ** top_exp[0] + (np.abs(dy) / (y0 - top)) ** top_exp[1]
    down = dx ** bottom_exp[0] + (np.abs(dy) / (bottom - y0)) ** bottom_exp[1]
    return (np.where(dy < 0, up, down) < 1).reshape(h * PX, oversample, w * PX, oversample).mean((1, 3))


# ---------------------------------------------------------------- Blender helpers
def place(p, z):
    return np.c_[p[:, 0] - WIDTH / 2, HEIGHT / 2 - p[:, 1], np.full(len(p), z)]


def add_mesh(name, verts, faces, material, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts.tolist(), [], faces.tolist())
    if smooth:
        mesh.shade_smooth()
    mesh.materials.append(material)
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    return ob


def loft(name, rings, material, smooth=True):
    """Skin over (contour, z) rings listed from the outside in."""
    i = np.arange(N)
    j = (i + 1) % N
    faces = np.concatenate([np.c_[i + N, j + N, j, i] + k * N for k in range(len(rings) - 1)])
    return add_mesh(name, np.concatenate([place(p, z) for p, z in rings]), faces, material, smooth)


def material(name, color, roughness, grain=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    if grain:
        coords, noise, bump = (nodes.new(f"ShaderNode{k}") for k in ("TexCoord", "TexNoise", "Bump"))
        noise.inputs["Scale"].default_value = 2.2
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = 0.2
        links.new(coords.outputs["Object"], noise.inputs["Vector"])
        links.new(noise.outputs[0], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def light(kind, name, energy, color, at, **settings):
    lamp = bpy.data.lights.new(name, kind)
    lamp.energy, lamp.color = energy, color
    for key, value in settings.items():
        setattr(lamp, key, value)
    ob = bpy.data.objects.new(name, lamp)
    bpy.context.collection.objects.link(ob)
    ob.location = at
    ob.rotation_euler = (-Vector(at)).to_track_quat("-Z", "Y").to_euler()


def to_linear(srgb):
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


def to_srgb(x):
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.clip(x, 1e-9, None) ** (1 / 2.4) - 0.055)


def smoothstep(x, lo=0.0, hi=1.0):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- the window
def build(scene):
    """Model one window. Returns the objects seen by the camera in each layer, and those that hide the shade."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    plastic = material("plastic", scene["plastic"], 0.42, grain=0.05)
    arc = lambda a, b, n: np.radians(np.linspace(a, b, n))  # noqa: E731
    mix = lambda a, b, u: a * (1 - u) + b * u  # noqa: E731

    # Housing: one pillow-shaped cross-section from the wall over the crest to the lip, no flat, no crease
    crest, top, power = 0.52, 7.0, 2.5
    outer, ridge = contour(OUTER), contour(RIDGE)
    bulge = lambda u: (1 - u**power) ** (1 / power)  # noqa: E731
    rings = [(outer, 0.0)]
    for u in 1 - np.cos(np.linspace(0, math.pi / 2, 40)):
        rings.append((mix(outer, ridge, u * crest), 0.8 + (top - 0.8) * bulge(1 - u)))
    for u in np.sin(np.linspace(0, math.pi / 2, 40))[1:]:
        rings.append((mix(outer, ridge, crest + (1 - crest) * u), 1.6 + (top - 1.6) * bulge(u)))
    housing = loft("housing", [*rings, (inset(RIDGE, -0.2), 0.5), (inset(RIDGE, -2), 0.4)], plastic)

    # Reveal: a flange behind the shade, a small step, then a deep funnel down to the seal
    depth, flange, seal = 15.0, -4.6, 1.5
    step = contour(STEP)
    rings = [(inset(RIDGE, -2.2), -1.7), (ridge, -2.0)]
    rings += [(mix(ridge, step, u), -2.0 + (flange + 2.0) * u) for u in np.linspace(0, 1, 8)[1:]]
    rings += [(inset(STEP, 0.7 * math.sin(t)), flange - 1 + math.cos(t)) for t in arc(0, 85, 8)[1:]]
    for u in np.linspace(0, 1, 24)[1:]:
        rings.append((mix(inset(STEP, 0.75), inset(PANE, -seal), u), flange - 1.1 + (1.2 - depth - flange) * u**0.8))
    reveal = loft("reveal", rings, plastic)
    rubber = material("rubber", (0.028, 0.029, 0.032), 0.45)
    rings = [(inset(PANE, -seal * (1 + math.cos(t)) / 2), -depth + 1.2 * math.sin(t)) for t in arc(0, 180, 18)]
    gasket = loft("gasket", rings, rubber)
    rings = [(inset(PANE, -0.2), -depth - 0.2), (inset(PANE, 0.35), -depth - 1), (inset(PANE, 0.9), -depth - 6)]
    outer_frame = loft("outer frame", rings, material("outer frame", (0.1, 0.1, 0.11), 0.5))

    # Shade: a flat panel with a hem along its lower edge and a pull bar
    gx = np.linspace(-52, 52, 521)
    gy = np.r_[np.linspace(-110, SHADE_BOTTOM - 16, 60)[:-1], np.linspace(SHADE_BOTTOM - 16, SHADE_BOTTOM, 200)]
    xx, yy = np.meshgrid(gx, gy)
    up = SHADE_BOTTOM - yy
    z = -1.2 + 0.8 * smoothstep((3.4 - up) / 1.0)
    z -= 2.2 * (1 - np.sqrt(np.clip(1 - np.clip(1 - up / 1.1, 0, 1) ** 2, 0, 1)))
    bar, half = 1.7, 17
    away = np.hypot(np.clip(np.abs(xx) - (half - bar), 0, None), up - 8.2) - bar
    dome = np.sqrt(np.clip(1 - np.clip(1 + away / bar, 0, 1) ** 2, 0, 1))
    z += np.where(away < 0, 0.35 + 1.9 * dome, 0.35 * smoothstep(1 - away / 1.2))
    rows, cols = xx.shape
    k = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([k[1:, :-1], k[1:, 1:], k[:-1, 1:], k[:-1, :-1]], -1).reshape(-1, 4)
    verts = np.c_[xx.ravel(), HEIGHT / 2 - yy.ravel(), z.ravel()]
    shade = add_mesh("shade", verts, faces, material("shade", scene["shade"], 0.5, grain=0.04))

    # The page around the window: never seen, but it reflects light onto the edge of the housing
    far = outer - [WIDTH / 2, HEIGHT / 2]
    far = far / np.linalg.norm(far, axis=1, keepdims=True) * 600 + [WIDTH / 2, HEIGHT / 2]
    page = loft("page", [(far, 0.0), (inset(OUTER, 3), 0.0)], material("page", scene["page"], 0.9), False)

    # The sky: a glowing card behind the pane
    colors = to_linear(np.array([[int(c[i : i + 2], 16) / 255 for i in (1, 3, 5)] for c in scene["sky"]]))
    rows = np.linspace(0, 1, 118)
    card = np.stack([np.interp(rows, (0, 0.33, 0.49, 0.55, 1), c) for c in colors.T], 1)[::-1]
    image = bpy.data.images.new("sky", 1, 118, float_buffer=True)
    image.pixels[:] = np.c_[card, np.ones(118)].astype(np.float32).ravel()
    glow = bpy.data.materials.new("sky")
    glow.use_nodes = True
    nodes, links = glow.node_tree.nodes, glow.node_tree.links
    nodes.clear()
    output, emission, texture = (nodes.new(f"ShaderNode{k}") for k in ("OutputMaterial", "Emission", "TexImage"))
    texture.image, texture.extension = image, "EXTEND"
    emission.inputs["Strength"].default_value = scene["sky_power"]
    links.new(texture.outputs[0], emission.inputs[0])
    links.new(emission.outputs[0], output.inputs[0])
    w, h, cy = PANE[0] * 1.3, (PANE[3] - PANE[2]) * 0.65, HEIGHT / 2 - (PANE[2] + PANE[3]) / 2
    corners = np.array([(-w, cy - h), (w, cy - h), (w, cy + h), (-w, cy + h)])
    sky = add_mesh("sky", np.c_[corners, np.full(4, -depth - 7)], np.array([(0, 1, 2, 3)]), glow, False)
    sky.data.uv_layers.new().data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    sky.visible_camera = sky.visible_shadow = False

    color, power, travel = scene["sun"]
    light("SUN", "sun", power, color, tuple(-200 * d for d in travel), angle=math.radians(5))
    color, power = scene["lamp"]
    light("AREA", "lamp", power * 1.6e6, color, (-150, 340, 260), shape="RECTANGLE", size=320, size_y=140)
    world = bpy.context.scene.world = bpy.data.worlds.new("cabin")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (*scene["cabin"], 1)

    seen = {"housing": {housing}, "reveal": {reveal, gasket, outer_frame}, "shade": {shade}}
    return seen, {housing, page, reveal, gasket, outer_frame, sky}, {page}


def render(scene, samples, workdir):
    """Render every layer from the front, without perspective. Returns {layer: linear RGBA array}."""
    seen, around_shade, unseen = build(scene)
    bl = bpy.context.scene
    camera = bpy.data.cameras.new("camera")
    camera.type, camera.sensor_fit, camera.clip_end = "ORTHO", "VERTICAL", 1000
    bl.camera = bpy.data.objects.new("camera", camera)
    bpy.context.collection.objects.link(bl.camera)
    bl.render.engine, bl.render.film_transparent = "CYCLES", True
    bl.cycles.device, bl.cycles.samples, bl.cycles.use_denoising, bl.cycles.max_bounces = "CPU", samples, True, 6
    settings = bl.render.image_settings
    settings.file_format, settings.color_depth, settings.color_mode = "OPEN_EXR", "32", "RGBA"

    layers = {}
    for name, (x, y, w, h) in RECT.items():
        camera.ortho_scale = h
        bl.camera.location = (x + w / 2 - WIDTH / 2, HEIGHT / 2 - (y + h / 2), 400)
        bl.render.resolution_x, bl.render.resolution_y = w * PX, h * PX
        for ob in set().union(unseen, *seen.values()):
            ob.visible_camera = ob in seen[name]
        # The shade slides, so it is lit on its own; the housing layer brings the shadow of the lip
        for ob in around_shade:
            ob.hide_render = name == "shade"
        bl.render.filepath = str(workdir / f"{name}.exr")
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(bl.render.filepath)
        pixels = np.empty(len(image.pixels), np.float32)
        image.pixels.foreach_get(pixels)
        layers[name] = pixels.reshape(h * PX, w * PX, 4)[::-1]
    return layers


# ---------------------------------------------------------------- baked shadows and glass
def develop(layer):
    """Linear render -> display colour, with a soft shoulder so the sun patch does not clip."""
    a = np.clip(layer[..., 3], 0, 1)
    rgb = np.where(a[..., None] > 1e-3, layer[..., :3] / np.maximum(a[..., None], 1e-3), 0)
    knee = 0.66
    rgb = np.where(rgb < knee, rgb, knee + (1 - knee) * (1 - np.exp(-(rgb - knee) / (1 - knee))))
    return np.clip(to_srgb(rgb), 0, 1), a


def over(top, bottom):
    (c1, a1), (c2, a2) = top, bottom
    a = a1 + a2 * (1 - a1)
    return (c1 * a1[..., None] + c2 * (a2 * (1 - a1))[..., None]) / np.maximum(a, 1e-4)[..., None], a


def shadow(mask, dy, blur, dx=0.0):
    return gaussian_filter(shift(mask, (dy * PX, dx * PX), order=1, mode="nearest"), blur * PX)


def finish(layers, scene):
    """Add what the renderer leaves out: contact shadows, and the pane with its shaded edge and reflection."""
    flat = lambda color, a: (np.broadcast_to(np.array(color) / 255, (*a.shape, 3)), a)  # noqa: E731
    cast, white = scene["cast"], (255, 255, 255)
    tiles = {}

    color, a = develop(layers["housing"])
    solid, hole = coverage(OUTER, RECT["housing"]), coverage(RIDGE, RECT["housing"])
    solid = np.pad(solid, 40 * PX)  # room for the blur
    crop = np.s_[40 * PX : -40 * PX, 40 * PX : -40 * PX]
    drop = (0.30 * shadow(solid, 0.7, 0.9) + 0.20 * shadow(solid, 3, 3) + 0.09 * shadow(solid, 5, 4.5))[crop]
    # Shadows must reach zero before the tile ends, or the tile shows as a faint box on the page
    yy, xx = np.mgrid[0 : a.shape[0], 0 : a.shape[1]]
    rim = np.minimum.reduce([xx, yy, a.shape[1] - 1 - xx, a.shape[0] - 1 - yy]) / PX
    drop *= smoothstep(rim, 0.5, 7)
    lip = 0.60 * shadow(a, 1.5, 1.0, 0.5) + 0.34 * shadow(a, 4.6, 3.2, 1.0)
    tiles["housing"] = over((color, a), flat(cast, np.clip(lip * hole + drop * (1 - hole), 0, 1)))

    color, a = develop(layers["reveal"])
    edge = 0.55 * (0.55 * shadow(a, 0, 2.6) + 0.35 * shadow(a, 2.2, 1.6, 1.4))
    x, y, _, _ = RECT["reveal"]
    yy, xx = np.mgrid[0 : a.shape[0], 0 : a.shape[1]] / PX
    across = (xx + x - WIDTH / 2) * 0.90 + (yy + y - HEIGHT / 2) * 0.43
    sheen = 0.13 * np.exp(-(((across + 15) / 11) ** 2))
    tiles["reveal"] = over((color, a), over(flat(white, sheen), flat(cast, np.clip(edge, 0, 1))))

    color, a = develop(layers["shade"])
    below = 0.42 * shadow(a, 1.6, 1.3) + 0.22 * shadow(a, 3, 2.4)
    below *= smoothstep(np.arange(a.shape[0])[::-1, None] / PX, 0.3, 4.5)
    tiles["shade"] = over((color, a), flat(cast, np.clip(below, 0, 1)))
    return tiles


# ---------------------------------------------------------------- clouds
CLOUDS = (400, 240)  # one seamless tile, CSS px


def cloud_noise(seed, lo, hi, beta, squash):
    """Seamless noise with features between lo and hi cycles per tile, squashed in y (the far axis)."""
    w, h = CLOUDS
    fx, fy = np.meshgrid(np.fft.fftfreq(w) * w, np.fft.fftfreq(h) * w / squash)
    f = np.hypot(fx, fy)
    spectrum = np.where((f >= lo) & (f <= hi), 1 / np.maximum(f, 1e-6) ** beta, 0)
    grain = np.random.default_rng(seed).normal(size=(h, w))
    n = np.fft.ifft2(np.fft.fft2(grain) * spectrum).real
    return (n - n.mean()) / n.std()


def clouds():
    """Two tiles seen from above. CSS lays them on planes that recede to the horizon."""
    w, h = CLOUDS
    squash = 3.2
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    swirl = [cloud_noise(s, 2, 9, 1.4, squash) for s in (71, 72)]

    def curl(n, amount):
        at = [yy + amount / squash * swirl[0], xx + amount * swirl[1]]
        return map_coordinates(n, at, order=1, mode="grid-wrap")

    def spread(n, cut):
        lo, hi = np.percentile(n, [cut, 100 - cut])
        return np.clip((n - lo) / (hi - lo), 0, 1)

    # Rounded heaps standing in flat haze, lit from the left like the frame
    heaps = np.maximum(curl(cloud_noise(21, 3, 10, 1.25, squash), 24), -0.55)
    lit = 0.62 * heaps + 0.3 * (np.roll(heaps, -6, 1) - np.roll(heaps, 6, 1))
    deck = spread(gaussian_filter(lit, (2.4, 5.3), mode="wrap"), 0.5)

    veil = smoothstep(curl(cloud_noise(48, 2, 12, 1.6, squash), 12), 0.2, 2.2)
    veil = spread(gaussian_filter(veil, (2.4, 6.0), mode="wrap"), 0)
    white = np.full((h, w, 3), 255, "uint8")
    return {
        "window-clouds": Image.fromarray((deck * 255).astype("uint8")).convert("RGB"),
        "window-puffs": Image.fromarray(np.dstack([white, (veil * 255).astype("uint8")])),
    }


# ---------------------------------------------------------------- output
def save(image, name, workdir):
    source, asset = workdir / f"{name}.png", ASSETS / f"{name}.avif"
    image.save(source)
    # Below 86 the encoder leaves a faint ghost in the transparent corners of the sheets
    subprocess.run(["slimdeer", source, "-o", asset, "--target", "86"], check=True)
    print(asset.name, asset.stat().st_size, "bytes", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("targets", nargs="*", choices=[*SCENES, "clouds"])
    parser.add_argument("--samples", type=int, default=64)
    args = parser.parse_args()

    with tempfile.TemporaryDirectory() as tmp:
        workdir = Path(tmp)
        for name in args.targets or [*SCENES, "clouds"]:
            if name == "clouds":
                for texture, image in clouds().items():
                    save(image, texture, workdir)
                continue
            sheet = Image.new("RGBA", tuple(v * PX for v in SHEET["size"]))
            for layer, (color, a) in finish(render(SCENES[name], args.samples, workdir), SCENES[name]).items():
                tile = np.clip(np.dstack([color, a]), 0, 1) * 255 + 0.5
                sheet.paste(Image.fromarray(tile.astype("uint8")), tuple(v * PX for v in SHEET[layer]))
            save(sheet, f"window-{name}", workdir)


if __name__ == "__main__":
    main()
