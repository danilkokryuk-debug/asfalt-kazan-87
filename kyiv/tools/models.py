# Низкополигональные модели воздушных угроз и ракет ПВО для карты.
# Нос смотрит по +X (Cesium поворачивает +X по скорости), размеры в метрах, Z вверх (экспорт в Y-up).
# Запуск: blender -b --factory-startup -P kyiv/tools/models.py
#   → kyiv/models/*.glb (12 файлов) и kyiv/models/preview.png (превью-лист)
import bpy, os, math

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models')
os.makedirs(OUT, exist_ok=True)
PI = math.pi
X4 = [PI / 4 + k * PI / 2 for k in range(4)]  # крестообразное оперение «Х»
P4 = [k * PI / 2 for k in range(4)]           # крестообразное оперение «+»


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, rgb, metal=0.1, rough=0.7):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)  # цвет для Workbench-превью
    if hasattr(m, 'use_nodes'):
        m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    return m


def mesh(verts, faces, m):
    me = bpy.data.meshes.new('part')
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new('part', me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob


def lathe(prof, m, n=12, sy=1.0, sz=1.0, y=0.0, z=0.0, phase=0.0):
    """Тело вращения вдоль X по профилю [(x, r), ...]; r=0 — острие."""
    verts, faces, rings = [], [], []
    for x, r in prof:
        if r < 1e-6:
            rings.append([len(verts)])
            verts.append((x, y, z))
            continue
        ring = []
        for i in range(n):
            a = phase + 2 * PI * i / n
            ring.append(len(verts))
            verts.append((x, y + r * sy * math.cos(a), z + r * sz * math.sin(a)))
        rings.append(ring)
    for A, B in zip(rings, rings[1:]):
        if len(A) == 1 and len(B) == 1:
            continue
        for i in range(n):
            j = (i + 1) % n
            if len(A) == 1:
                faces.append([A[0], B[j], B[i]])
            elif len(B) == 1:
                faces.append([A[i], A[j], B[0]])
            else:
                faces.append([A[i], A[j], B[j], B[i]])
    if len(rings[0]) > 1:
        faces.append(rings[0][::-1])
    if len(rings[-1]) > 1:
        faces.append(rings[-1])
    return mesh(verts, faces, m)


def fin(outline, m, t=0.03, ang=0.0, y0=0.0, z0=0.0):
    """Плоская деталь (крыло, киль, лопасть): контур [(x, s)], s — расстояние от оси в направлении ang
    (0 = вправо +Y, PI/2 = вверх +Z), t — толщина."""
    dy, dz = math.cos(ang), math.sin(ang)
    ny, nz = -dz, dy
    k = len(outline)
    verts = [(x, y0 + s * dy + h * ny, z0 + s * dz + h * nz) for h in (t / 2, -t / 2) for x, s in outline]
    faces = [list(range(k)), list(range(2 * k - 1, k - 1, -1))] + \
            [[i, (i + 1) % k, k + (i + 1) % k, k + i] for i in range(k)]
    return mesh(verts, faces, m)


def ogive(x_tip, length, r, steps=6, blunt=0.0):
    """Профиль оживального носа: от острия x_tip назад на length до радиуса r."""
    pts = [(x_tip, 0.0)]
    for i in range(1, steps + 1):
        d = i / steps
        pts.append((x_tip - d * length, r * (blunt + (1 - blunt) * (1 - (1 - d) ** 2))))
    return pts


def join_all(skip=()):
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in skip]
    for o in bpy.context.scene.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_flat()
    return ob


def export(name):
    ob = join_all()
    # Cesium считает «вперёд» ось +Z glTF (= -Y в Blender при export_yup): поворачиваем нос с +X на -Y
    ob.rotation_euler = (0, 0, -math.pi / 2)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, use_selection=False)
    kb = os.path.getsize(path) / 1024
    print('saved %-12s %5d tris %6.1f KB' % (name, tris, kb))
    assert tris <= 3000 and kb <= 150, name


# ---------- барражирующие боеприпасы ----------

def delta_wing(m, span=2.5, root_x=0.95, tip_x=-1.25, te_x=-1.55, t=0.07, rounded=True):
    """Треугольное крыло «Шахеда»: скруглённая передняя кромка от носа к законцовке."""
    h = span / 2
    if rounded:  # передняя кромка выпукло изгибается у корня
        le = [(root_x, 0.12), (root_x - 0.35, 0.3), (root_x - 0.85, 0.52), (root_x - 1.4, 0.78),
              (tip_x + 0.25, h - 0.08), (tip_x, h)]
    else:
        le = [(root_x, 0.1), (tip_x, h)]
    outline = le + [(te_x, h), (te_x + 0.05, 0.1)]
    for a in (0, PI):
        fin(outline, m, t=t, ang=a)
    return h


def winglets(m, h, x0, x1, up=0.38, down=0.22):
    """Вертикальные законцовки-кили на концах крыла (вверх и вниз)."""
    for s in (1, -1):
        fin([(x0, 0), (x0 - 0.2, up), (x1, up), (x1, -down), (x0 - 0.15, -down)], m, t=0.04, ang=PI / 2, y0=s * h)


def shahed():
    body = mat('body', (0.22, 0.23, 0.23), rough=0.85)
    dark = mat('dark', (0.06, 0.06, 0.06), rough=0.6)
    # длинный узкий фюзеляж, тупой нос, сзади сужение к мотору
    lathe([(1.75, 0.0), (1.72, 0.1), (1.62, 0.17), (1.4, 0.2), (-1.3, 0.2), (-1.55, 0.16), (-1.68, 0.12)],
          body, n=10, sz=0.9)
    h = delta_wing(body)
    winglets(body, h, -1.1, -1.55)
    # толкающий винт: кок и две лопасти
    lathe([(-1.68, 0.09), (-1.78, 0.07), (-1.86, 0.0)], dark, n=8)
    for a in (PI / 2, -PI / 2):
        fin([(-1.74, 0.04), (-1.8, 0.04), (-1.8, 0.38), (-1.76, 0.38)], dark, t=0.07, ang=a + 0.2)


def geran3():
    body = mat('body', (0.1, 0.1, 0.11), rough=0.8)
    hot = mat('nozzle', (0.03, 0.03, 0.03), metal=0.6, rough=0.4)
    lathe([(1.75, 0.0), (1.7, 0.1), (1.55, 0.18), (1.3, 0.21), (-1.4, 0.21), (-1.6, 0.16)], body, n=10, sz=0.9)
    h = delta_wing(body)
    winglets(body, h, -1.1, -1.55)
    # реактивная гондола сверху сзади на пилоне
    lathe([(-0.35, 0.13), (-0.45, 0.17), (-1.5, 0.17), (-1.85, 0.12)], body, n=10, z=0.42)
    lathe([(-0.34, 0.1), (-0.36, 0.0)], hot, n=10, z=0.42)  # тёмный воздухозаборник
    lathe([(-1.85, 0.12), (-1.9, 0.0)], hot, n=10, z=0.42)  # сопло
    fin([(-0.6, 0.15), (-1.4, 0.15), (-1.45, 0.3), (-0.75, 0.3)], body, t=0.05, ang=PI / 2)


def gerbera():
    foam = mat('foam', (0.78, 0.74, 0.62), rough=0.95)
    dark = mat('dark', (0.15, 0.15, 0.15))
    # коробчатый фанерный фюзеляж, прямые кромки крыла — дешёвая копия шахеда, меньше
    lathe([(1.2, 0.0), (1.15, 0.1), (1.0, 0.15), (-1.1, 0.15), (-1.2, 0.1)], foam, n=4, phase=PI / 4, sz=0.85)
    h = delta_wing(foam, span=2.0, root_x=0.6, tip_x=-0.85, te_x=-1.1, t=0.05, rounded=False)
    winglets(foam, h, -0.75, -1.1, up=0.28, down=0.15)
    lathe([(-1.2, 0.06), (-1.28, 0.0)], dark, n=6)
    for a in (PI / 2, -PI / 2):
        fin([(-1.22, 0.03), (-1.26, 0.03), (-1.26, 0.28), (-1.23, 0.28)], dark, t=0.05, ang=a + 0.2)


# ---------- крылатые ракеты ----------

def kh101():
    body = mat('body', (0.27, 0.28, 0.3), rough=0.75)
    dark = mat('dark', (0.1, 0.1, 0.11), metal=0.4, rough=0.5)
    # гранёный «стелс»-корпус: шестигранник, приплюснутый, клиновидный нос
    lathe([(3.72, 0.0), (3.45, 0.14), (3.05, 0.3), (2.6, 0.38), (-3.2, 0.38), (-3.6, 0.3)],
          body, n=6, sz=0.72, phase=0.0)
    # раскладные крылья посередине, снизу, слабая стреловидность
    for a in (0, PI):
        fin([(0.55, 0.2), (0.0, 1.55), (-0.25, 1.55), (0.05, 0.2)], body, t=0.04, ang=a, z0=-0.12)
    # хвостовое оперение: два горизонтальных и вертикальный киль
    for a in (0, PI):
        fin([(-2.75, 0.2), (-3.3, 0.85), (-3.5, 0.85), (-3.5, 0.2)], body, t=0.03, ang=a)
    fin([(-2.8, 0.15), (-3.35, 0.75), (-3.55, 0.75), (-3.55, 0.15)], body, t=0.03, ang=PI / 2)
    # турбовентиляторный двигатель под хвостом на пилоне
    lathe([(-2.65, 0.14), (-2.75, 0.18), (-3.45, 0.18), (-3.7, 0.12)], dark, n=10, z=-0.5)
    fin([(-2.8, 0.15), (-3.4, 0.15), (-3.4, 0.38), (-2.9, 0.38)], body, t=0.04, ang=-PI / 2)


def kalibr():
    body = mat('body', (0.5, 0.54, 0.5), rough=0.6)
    dark = mat('dark', (0.12, 0.12, 0.12), metal=0.4, rough=0.5)
    r = 0.267
    lathe(ogive(3.1, 0.9, r) + [(-3.0, r), (-3.1, 0.2)], body, n=14)
    for a in (0, PI):  # короткие раскладные крылья
        fin([(0.35, 0.2), (0.15, 1.3), (-0.12, 1.3), (-0.05, 0.2)], body, t=0.035, ang=a)
    for a in X4:  # крестообразное хвостовое оперение
        fin([(-2.6, 0.2), (-2.95, 0.62), (-3.1, 0.62), (-3.1, 0.2)], body, t=0.03, ang=a)
    lathe([(-1.6, 0.0), (-1.75, 0.1), (-2.7, 0.1), (-2.75, 0.0)], dark, n=6, z=-0.27)  # подфюзеляжный воздухозаборник
    lathe([(-3.1, 0.15), (-3.15, 0.0)], dark, n=10)


# ---------- баллистика ----------

def tail_fins(m, x0, r, span, chord, angs=X4, t=0.04):
    for a in angs:
        fin([(x0, r - 0.02), (x0 - chord, r - 0.02), (x0 - chord - 0.05, r + span), (x0 - chord * 0.55, r + span)],
            m, t=t, ang=a)


def iskander():
    body = mat('body', (0.55, 0.6, 0.5), rough=0.7)
    band = mat('band', (0.3, 0.33, 0.28), rough=0.7)
    dark = mat('dark', (0.12, 0.12, 0.12), metal=0.4, rough=0.5)
    r = 0.46
    lathe(ogive(3.65, 2.1, r, steps=8) + [(-3.6, r)], body, n=16)
    lathe([(0.6, r + 0.01), (0.45, r + 0.01)], band, n=16)  # стык отсеков
    tail_fins(dark, -3.05, r, 0.38, 0.45)
    lathe([(-3.6, 0.36), (-3.68, 0.3)], dark, n=12)


def kinzhal():
    body = mat('body', (0.17, 0.18, 0.19), rough=0.7)
    cap = mat('cap', (0.34, 0.35, 0.36), rough=0.6)
    r = 0.5
    lathe(ogive(3.6, 2.1, r, steps=8) + [(-2.95, r)], body, n=16)
    tail_fins(body, -2.4, r, 0.35, 0.45)
    # хвостовой обтекатель-конус (защищает сопло при подвеске под МиГ-31)
    lathe([(-2.95, r), (-3.2, 0.42), (-3.5, 0.26), (-3.62, 0.12)], cap, n=16)


def kn23():
    body = mat('body', (0.42, 0.45, 0.38), rough=0.75)
    dark = mat('dark', (0.12, 0.12, 0.12), metal=0.4, rough=0.5)
    r = 0.55
    lathe(ogive(3.3, 1.8, r, steps=8, blunt=0.05) + [(-3.1, r), (-3.4, 0.6)], body, n=16)  # юбка расширяется
    tail_fins(dark, -2.85, 0.58, 0.32, 0.45)
    lathe([(-3.4, 0.4), (-3.45, 0.32)], dark, n=12)


def s300():
    body = mat('body', (0.78, 0.79, 0.74), rough=0.55)
    nose = mat('nose', (0.6, 0.62, 0.58), rough=0.5)
    dark = mat('dark', (0.15, 0.15, 0.15), metal=0.4, rough=0.5)
    r = 0.26
    lathe(ogive(3.75, 1.2, r), nose, n=12)
    lathe([(2.55, r), (-3.75, r)], body, n=12)
    tail_fins(body, -2.85, r, 0.5, 0.7, angs=X4, t=0.03)  # крестообразные рули
    lathe([(-3.75, 0.18), (-3.8, 0.0)], dark, n=10)


def interceptor():
    body = mat('body', (0.92, 0.92, 0.9), rough=0.5)
    nose = mat('nose', (0.72, 0.73, 0.72), rough=0.4)
    dark = mat('dark', (0.15, 0.15, 0.15), metal=0.4, rough=0.5)
    r = 0.2
    lathe(ogive(2.6, 0.8, r), nose, n=12)
    lathe([(1.8, r), (-2.6, r)], body, n=12)
    for a in X4:  # длинные низкие крылья посередине
        fin([(0.4, r - 0.01), (-0.9, r - 0.01), (-0.95, r + 0.18), (-0.1, r + 0.18)], body, t=0.025, ang=a)
    tail_fins(body, -2.05, r, 0.35, 0.5, angs=X4, t=0.03)
    lathe([(-2.6, 0.13), (-2.65, 0.0)], dark, n=10)


MODELS = [  # имя файла, построитель, подпись в превью
    ('shahed', shahed, 'Shahed-136'), ('geran3', geran3, 'Geran-3'), ('gerbera', gerbera, 'Gerbera'),
    ('kh101', kh101, 'Kh-101'), ('kalibr', kalibr, 'Kalibr'), ('s300', s300, 'S-300'),
    ('iskander', iskander, 'Iskander-M'), ('kinzhal', kinzhal, 'Kinzhal'), ('kn23', kn23, 'KN-23'),
    ('interceptor', interceptor, 'Interceptor'),
]
ALIASES = [('cruise', kalibr), ('ballistic', iskander)]  # старые имена файлов


def preview():
    reset()
    sc = bpy.context.scene
    ink = mat('ink', (0.05, 0.05, 0.06))
    for i, (name, build, label) in enumerate(MODELS):
        before = set(sc.objects)
        build()
        ob = join_all(skip=before)
        col, row = i % 3, i // 3
        ob.location = (col * 9.5, -row * 6.0, 0)
        bpy.ops.object.text_add(location=(col * 9.5 - 3.5, -row * 6.0 - 1.8, -1.2), rotation=(math.radians(62), 0, 0))
        txt = bpy.context.object
        txt.data.body = label
        txt.data.size = 0.7
        txt.data.materials.append(ink)
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'MATERIAL'
    sc.display.shading.show_cavity = True
    sc.display.shading.show_object_outline = True
    sc.world = bpy.data.worlds.new('w')
    sc.world.color = (0.62, 0.68, 0.74)
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = 31
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    co.location = (9.5, -9.0 - 40, 21)
    co.rotation_euler = (math.radians(62), 0, 0)
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = 1800, 1400
    sc.render.filepath = os.path.join(OUT, 'preview.png')
    bpy.ops.render.render(write_still=True)
    print('saved preview.png')


for name, build, _ in MODELS:
    reset()
    build()
    export(name)
for name, build in ALIASES:
    reset()
    build()
    export(name)
preview()
