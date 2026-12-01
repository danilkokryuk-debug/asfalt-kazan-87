# Низкополигональные модели воздушных угроз и ракет ПВО для карты.
# Нос смотрит по +X (Cesium поворачивает +X по скорости), размеры в метрах, Z вверх (экспорт в Y-up).
# Запуск: blender -b --factory-startup -P kyiv/tools/models.py
#   → kyiv/models/*.glb (27 файлов), превью-листы kyiv/models/preview.png и preview_ground.png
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


# ---------- наземная техника (низ колёс на z=0, перед по +X) ----------

def block(m, x0, x1, w, z0, z1, y=0.0, top=None):
    """Брусок от x0 до x1 шириной w; top=(tx0, tx1, tw) — сужение верхней грани (скосы, кабины)."""
    tx0, tx1, tw = top or (x0, x1, w)
    verts = [(x0, y - w / 2, z0), (x1, y - w / 2, z0), (x1, y + w / 2, z0), (x0, y + w / 2, z0),
             (tx0, y - tw / 2, z1), (tx1, y - tw / 2, z1), (tx1, y + tw / 2, z1), (tx0, y + tw / 2, z1)]
    faces = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
    return mesh(verts, faces, m)


def wheel(m, x, y, r, w, n=10, z=None):
    """Колесо — цилиндр вдоль Y, по умолчанию касается земли."""
    z = r if z is None else z
    verts = [(x + r * math.cos(2 * PI * i / n), y + h, z + r * math.sin(2 * PI * i / n))
             for h in (-w / 2, w / 2) for i in range(n)]
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + \
            [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    return mesh(verts, faces, m)


def tilt(ob, ang, px, pz):
    """Поворот детали вокруг оси Y через точку (px, pz): ang>0 — передний конец вверх."""
    from mathutils import Matrix
    T = Matrix.Translation((px, 0, pz))
    ob.data.transform(T @ Matrix.Rotation(-ang, 4, 'Y') @ T.inverted())
    return ob


def axles(m, xs, track, r, w=0.3):
    for x in xs:
        for s in (1, -1):
            wheel(m, x, s * track / 2, r, w)


def truck(body, glass, tyre, length=8.0, w=2.5, xs=(2.6, -1.2, -2.6)):
    """Армейский трёхосный грузовик: кабина спереди, рама сзади. Возвращает высоту рамы."""
    axles(tyre, xs, w - 0.3, 0.55, 0.4)
    block(body, -length / 2, length / 2 - 0.3, w * 0.8, 0.75, 1.15)  # рама
    cx = length / 2
    block(body, cx - 2.2, cx, w, 0.9, 2.0, top=(cx - 2.2, cx - 0.4, w))  # капот-кабина
    block(glass, cx - 2.1, cx - 0.3, w + 0.02, 2.0, 2.5, top=(cx - 2.1, cx - 0.6, w - 0.1))
    block(body, cx - 2.15, cx - 0.55, w - 0.1, 2.5, 2.9, top=(cx - 2.15, cx - 0.7, w - 0.15))
    return 1.15


def ad_technical():
    body = mat('body', (0.36, 0.37, 0.27), rough=0.8)
    glass = mat('glass', (0.1, 0.12, 0.14), metal=0.3, rough=0.2)
    tyre = mat('tyre', (0.06, 0.06, 0.06), rough=0.9)
    gun = mat('gun', (0.08, 0.08, 0.08), metal=0.6, rough=0.4)
    axles(tyre, (1.6, -1.5), 1.6, 0.38, 0.28)
    block(body, -2.65, 2.65, 1.85, 0.4, 1.0)  # шасси
    block(body, 1.1, 2.65, 1.85, 1.0, 1.15, top=(1.1, 2.55, 1.8))  # капот
    block(glass, -0.6, 1.1, 1.75, 1.0, 1.85, top=(-0.5, 0.6, 1.6))  # кабина
    block(body, -0.55, 0.65, 1.62, 1.85, 1.92)  # крыша
    for s in (1, -1):  # борта кузова
        block(body, -2.65, -0.65, 0.06, 1.0, 1.45, y=s * 0.9)
    block(body, -2.68, -2.62, 1.85, 1.0, 1.45)
    # крупнокалиберный пулемёт на тумбе в кузове
    block(gun, -1.75, -1.55, 0.2, 1.0, 2.0)
    block(gun, -1.95, -1.2, 0.25, 2.0, 2.25)  # ствольная коробка
    tilt(lathe([(-1.2, 0.05), (0.4, 0.04), (0.45, 0.06), (0.5, 0.0)], gun, n=6, z=2.12), 0.12, -1.2, 2.12)
    block(gun, -1.35, -1.3, 0.7, 2.0, 2.55)  # щиток


def ad_spaag():
    body = mat('body', (0.3, 0.34, 0.22), rough=0.8)
    track = mat('track', (0.08, 0.08, 0.07), rough=0.9)
    gun = mat('gun', (0.1, 0.1, 0.1), metal=0.6, rough=0.4)
    for s in (1, -1):  # гусеницы с катками
        block(track, -3.4, 3.4, 0.55, 0.05, 0.95, y=s * 1.45, top=(-3.6, 3.6, 0.55))
        for x in (-2.6, -1.3, 0.0, 1.3, 2.6):
            wheel(track, x, s * 1.75, 0.35, 0.08, n=8, z=0.4)
    block(body, -3.5, 3.3, 3.0, 0.55, 1.6, top=(-3.4, 2.4, 3.0))  # корпус со скошенным лбом
    block(body, -1.6, 1.2, 2.2, 1.6, 2.55, top=(-1.4, 0.9, 2.0))  # башня
    for s in (1, -1):  # две пушки по бокам башни
        block(body, -0.9, 0.8, 0.4, 1.75, 2.45, y=s * 1.25)
        lathe([(0.8, 0.09), (3.7, 0.06), (3.9, 0.08)], gun, n=6, y=s * 1.25, z=2.1)
    lathe([(1.3, 0.28), (0.9, 0.28)], gun, n=10, z=2.2)  # радар сопровождения спереди
    block(gun, -1.4, -1.25, 0.12, 2.55, 3.1)  # мачта обзорного радара
    tilt(block(body, -1.4, -1.32, 1.6, 2.95, 3.45), -0.25, -1.36, 3.2)


def ad_launcher():
    body = mat('body', (0.33, 0.36, 0.25), rough=0.8)
    glass = mat('glass', (0.1, 0.12, 0.14), metal=0.3, rough=0.2)
    tyre = mat('tyre', (0.06, 0.06, 0.06), rough=0.9)
    tube = mat('tube', (0.4, 0.42, 0.32), rough=0.75)
    dark = mat('dark', (0.12, 0.12, 0.12))
    h = truck(body, glass, tyre, length=9.0)
    block(body, -3.8, -3.2, 0.5, h, h + 0.9)  # опора пакета
    for row in range(2):  # 4 транспортно-пусковых контейнера, подняты на ~40°
        for s in (1, -1):
            z0 = h + 0.75 + row * 0.62
            tilt(block(tube, -4.3, 1.4, 0.58, z0, z0 + 0.58, y=s * 0.31), math.radians(40), -3.6, h + 0.9)
            tilt(block(dark, 1.4, 1.43, 0.5, z0 + 0.04, z0 + 0.54, y=s * 0.31), math.radians(40), -3.6, h + 0.9)


def ad_radar():
    body = mat('body', (0.33, 0.36, 0.25), rough=0.8)
    glass = mat('glass', (0.1, 0.12, 0.14), metal=0.3, rough=0.2)
    tyre = mat('tyre', (0.06, 0.06, 0.06), rough=0.9)
    face = mat('face', (0.62, 0.64, 0.58), rough=0.6)
    h = truck(body, glass, tyre, length=8.5)
    block(body, -4.0, 1.6, 2.3, h, h + 1.3)  # аппаратный кузов
    block(body, -1.3, -0.9, 0.4, h + 1.3, h + 1.9)  # поворотное основание
    tilt(block(face, -1.25, -0.95, 3.6, h + 1.8, h + 4.0), -0.35, -1.1, h + 1.9)  # плоская антенна


def ad_searchlight():
    body = mat('body', (0.33, 0.36, 0.25), rough=0.8)
    tyre = mat('tyre', (0.06, 0.06, 0.06), rough=0.9)
    lamp = mat('lamp', (0.2, 0.21, 0.2), metal=0.5, rough=0.4)
    lens = mat('lens', (1.0, 0.95, 0.7), rough=0.1)
    axles(tyre, (0.0,), 1.55, 0.35, 0.22)
    block(body, -1.4, 1.2, 1.4, 0.4, 0.55)  # платформа прицепа
    block(body, 1.2, 2.3, 0.1, 0.4, 0.5)  # дышло
    block(body, -1.35, -0.1, 1.2, 0.55, 1.4)  # генератор
    block(lamp, 0.35, 0.55, 0.15, 0.55, 1.5)  # стойка
    lathe([(0.0, 0.42), (0.9, 0.45), (0.95, 0.38)], lamp, n=12, z=1.9)  # барабан прожектора
    lathe([(0.95, 0.38), (0.97, 0.0)], lens, n=12, z=1.9)


def soldier(body, helmet, gun, y, kneel=False):
    hz = -0.45 if kneel else 0.0
    block(body, -0.12, 0.12, 0.32, 0.0, 0.85 + hz, y=y)  # ноги
    block(body, -0.14, 0.14, 0.46, 0.85 + hz, 1.45 + hz, y=y, top=(-0.12, 0.12, 0.4))  # торс
    lathe([(0.12, 0.0), (0.1, 0.09), (-0.1, 0.09), (-0.12, 0.0)], helmet, n=6, y=y, z=1.6 + hz)  # голова в каске
    tilt(lathe([(-0.9, 0.05), (0.75, 0.05)], gun, n=6, y=y + 0.18, z=1.5 + hz), 0.45, 0.0, 1.5 + hz)  # труба ПЗРК


def ad_manpads():
    body = mat('body', (0.35, 0.37, 0.26), rough=0.9)
    helmet = mat('helmet', (0.28, 0.3, 0.22), rough=0.8)
    gun = mat('gun', (0.2, 0.25, 0.18), rough=0.6)
    soldier(body, helmet, gun, 0.5)
    soldier(body, helmet, gun, -0.5, kneel=True)


def coach(body, glass, stripe, length, w, h, z0=0.35, nose=0.25):
    """Кузов автобуса/вагона: скошенные торцы, ленточное остекление, полоса."""
    L = length / 2
    block(body, -L, L, w, z0, h, top=(-L + nose * 0.4, L - nose, w - 0.1))
    zg0, zg1 = z0 + (h - z0) * 0.38, z0 + (h - z0) * 0.82
    block(glass, -L + 0.4, L - 0.05, w + 0.02, zg0, zg1, top=(-L + 0.45, L - nose * 0.95, w - 0.06))
    block(stripe, -L + 0.02, L - 0.02, w + 0.03, z0 + (h - z0) * 0.25, z0 + (h - z0) * 0.33)


def car(rgb=(0.72, 0.73, 0.75), L=2.2):
    body = mat('body', rgb, metal=0.5, rough=0.35)
    glass = mat('glass', (0.08, 0.1, 0.12), metal=0.3, rough=0.15)
    tyre = mat('tyre', (0.05, 0.05, 0.05), rough=0.9)
    axles(tyre, (L - 0.85, -L + 0.85), 1.5, 0.32, 0.22)
    block(body, -L, L, 1.78, 0.28, 0.85, top=(-L + 0.05, L - 0.1, 1.74))
    block(glass, -1.5, 0.9, 1.7, 0.85, 1.35, top=(-1.2, 0.3, 1.45))
    block(body, -1.15, 0.25, 1.46, 1.35, 1.42)
    return body


def lightbar(x, w, z):
    """Мигалка на крыше: синяя и красная половины (свечение рисует traffic.js)."""
    block(mat('blue', (0.1, 0.25, 0.9), rough=0.2), x - 0.2, x + 0.2, w / 2, z, z + 0.12, y=w / 4)
    block(mat('red', (0.9, 0.08, 0.06), rough=0.2), x - 0.2, x + 0.2, w / 2, z, z + 0.12, y=-w / 4)


def police():
    car(rgb=(0.93, 0.94, 0.95), L=2.35)  # белая, ~4,7 м
    stripe = mat('stripe', (0.1, 0.25, 0.75), rough=0.4)
    block(stripe, -2.3, 2.3, 1.8, 0.5, 0.65)  # синяя полоса по борту
    lightbar(-0.45, 1.1, 1.42)  # крыша мигалки 1,54 м


def ambulance():
    body = mat('body', (0.95, 0.95, 0.94), rough=0.4)
    glass = mat('glass', (0.08, 0.1, 0.12), metal=0.3, rough=0.15)
    tyre = mat('tyre', (0.05, 0.05, 0.05), rough=0.9)
    stripe = mat('stripe', (0.85, 0.1, 0.08), rough=0.45)
    yellow = mat('yellow', (0.98, 0.8, 0.08), rough=0.45)
    axles(tyre, (1.9, -1.9), 1.75, 0.38, 0.24)
    block(body, -3.0, 1.7, 2.05, 0.35, 2.7)  # фургон, ~6 м
    block(body, 1.7, 3.0, 2.0, 0.35, 1.25, top=(1.7, 2.9, 1.95))  # капот
    block(glass, 1.7, 2.4, 2.0, 1.25, 2.3, top=(1.7, 1.9, 1.95))  # лобовое
    block(glass, 0.6, 1.7, 2.07, 1.4, 2.2)  # боковые окна кабины
    block(stripe, -3.02, 1.72, 2.08, 1.0, 1.2)
    block(yellow, -3.02, 1.72, 2.08, 0.8, 1.0)
    lightbar(1.2, 1.3, 2.7)  # крыша мигалки 2,82 м


def firetruck():
    red = mat('body', (0.8, 0.07, 0.05), rough=0.45)
    glass = mat('glass', (0.08, 0.1, 0.12), metal=0.3, rough=0.15)
    tyre = mat('tyre', (0.05, 0.05, 0.05), rough=0.9)
    steel = mat('steel', (0.75, 0.76, 0.78), metal=0.8, rough=0.3)
    h = truck(red, glass, tyre, length=8.0, xs=(2.6, -1.4, -2.7))
    block(red, -4.0, 1.7, 2.45, h, 3.0)  # кузов с отсеками
    block(steel, -4.02, 1.7, 2.47, 1.3, 1.45)  # отбойная полоса
    for s in (0.45, -0.45):  # лестница на крыше: два тетиву + ступени
        block(steel, -4.3, 2.6, 0.07, 3.05, 3.2, y=s)
    for i in range(9):
        x = -4.0 + i * 0.75
        block(steel, x - 0.03, x + 0.03, 0.9, 3.08, 3.17)
    lightbar(3.0, 1.6, 2.9)  # над кабиной, крыша мигалки 3,02 м; верх лестницы 3,2 м


def bus():
    body = mat('body', (0.92, 0.72, 0.12), rough=0.5)
    glass = mat('glass', (0.08, 0.1, 0.12), metal=0.3, rough=0.15)
    tyre = mat('tyre', (0.05, 0.05, 0.05), rough=0.9)
    stripe = mat('stripe', (0.15, 0.3, 0.6), rough=0.5)
    axles(tyre, (3.8, -2.2), 2.1, 0.5, 0.3)
    coach(body, glass, stripe, 12.0, 2.55, 3.0)
    block(body, -4.5, -2.5, 1.6, 3.0, 3.3)  # кожух на крыше


def trolleybus():
    body = mat('body', (0.98, 0.78, 0.05), rough=0.45)  # жёлтый, как киевские троллейбусы
    glass = mat('glass', (0.08, 0.1, 0.12), metal=0.3, rough=0.15)
    tyre = mat('tyre', (0.05, 0.05, 0.05), rough=0.9)
    stripe = mat('stripe', (0.2, 0.2, 0.22), rough=0.5)
    pole = mat('pole', (0.12, 0.12, 0.12), metal=0.5, rough=0.4)
    axles(tyre, (3.8, -2.2), 2.1, 0.5, 0.3)
    coach(body, glass, stripe, 12.0, 2.55, 3.1)
    block(body, 0.0, 3.5, 1.8, 3.1, 3.4)  # кожух электрооборудования
    for s in (0.3, -0.3):  # две токоприёмные штанги назад-вверх к проводам
        tilt(block(pole, -6.0, 0.0, 0.06, 3.42, 3.48, y=s), -0.36, 0.0, 3.45)


def tram():
    body = mat('body', (0.78, 0.16, 0.14), rough=0.5)
    glass = mat('glass', (0.08, 0.1, 0.12), metal=0.3, rough=0.15)
    stripe = mat('stripe', (0.93, 0.88, 0.75), rough=0.5)
    dark = mat('dark', (0.1, 0.1, 0.1), metal=0.4, rough=0.6)
    for x in (4.2, -4.2):  # тележки
        block(dark, x - 1.1, x + 1.1, 2.2, 0.15, 0.75)
    coach(body, glass, stripe, 15.0, 2.5, 3.1, z0=0.75, nose=0.9)
    # ромбовидный пантограф
    tilt(block(dark, -0.8, 0.4, 0.08, 3.12, 3.18), 0.55, -0.8, 3.15)   # нижнее плечо вперёд-вверх
    tilt(block(dark, -0.6, 0.22, 0.08, 3.75, 3.81), -0.55, 0.22, 3.78)  # верхнее плечо назад-вверх
    block(dark, -0.58, -0.38, 1.6, 4.2, 4.26)  # полоз


def metro_car():
    body = mat('body', (0.4, 0.66, 0.88), rough=0.45)  # голубой, как киевские вагоны
    glass = mat('glass', (0.08, 0.1, 0.12), metal=0.3, rough=0.15)
    stripe = mat('stripe', (0.98, 0.8, 0.08), rough=0.45)  # жёлтые полосы
    dark = mat('dark', (0.1, 0.1, 0.1), metal=0.4, rough=0.6)
    for x in (6.3, -6.3):  # тележки
        block(dark, x - 1.3, x + 1.3, 2.3, 0.15, 0.9)
    coach(body, glass, stripe, 19.2, 2.7, 3.65, z0=0.9, nose=0.3)
    block(stripe, -9.58, 9.58, 2.74, 3.05, 3.15)  # вторая жёлтая полоса над окнами
    for x in (-6.0, -2.0, 2.0, 6.0):  # двери
        block(dark, x - 0.6, x + 0.6, 2.76, 1.05, 2.95)


def marshrutka():
    body = mat('body', (0.98, 0.78, 0.05), rough=0.45)  # жёлтая маршрутка
    glass = mat('glass', (0.08, 0.1, 0.12), metal=0.3, rough=0.15)
    tyre = mat('tyre', (0.05, 0.05, 0.05), rough=0.9)
    stripe = mat('stripe', (0.2, 0.2, 0.22), rough=0.5)
    axles(tyre, (2.4, -2.0), 1.95, 0.42, 0.26)
    coach(body, glass, stripe, 6.6, 2.3, 2.8, z0=0.3, nose=0.5)
    block(body, 3.3, 3.85, 2.1, 0.3, 1.15, top=(3.3, 3.75, 2.0))  # короткий капот


MODELS = [  # имя файла, построитель, подпись в превью
    ('shahed', shahed, 'Shahed-136'), ('geran3', geran3, 'Geran-3'), ('gerbera', gerbera, 'Gerbera'),
    ('kh101', kh101, 'Kh-101'), ('kalibr', kalibr, 'Kalibr'), ('s300', s300, 'S-300'),
    ('iskander', iskander, 'Iskander-M'), ('kinzhal', kinzhal, 'Kinzhal'), ('kn23', kn23, 'KN-23'),
    ('interceptor', interceptor, 'Interceptor'),
]
GROUND = [
    ('ad_technical', ad_technical, 'AD technical'), ('ad_spaag', ad_spaag, 'SPAAG'),
    ('ad_launcher', ad_launcher, 'SAM launcher'), ('ad_radar', ad_radar, 'Radar'),
    ('ad_searchlight', ad_searchlight, 'Searchlight'), ('ad_manpads', ad_manpads, 'MANPADS'),
    ('car', car, 'Car'), ('bus', bus, 'Bus'), ('trolleybus', trolleybus, 'Trolleybus'),
    ('tram', tram, 'Tram'), ('metro_car', metro_car, 'Metro car'), ('marshrutka', marshrutka, 'Marshrutka'),
    ('firetruck', firetruck, 'Fire truck'), ('ambulance', ambulance, 'Ambulance'), ('police', police, 'Police'),
]
ALIASES = [('cruise', kalibr), ('ballistic', iskander)]  # старые имена файлов


def preview(models, fname, dx, dy):
    reset()
    sc = bpy.context.scene
    ink = mat('ink', (0.05, 0.05, 0.06))
    for i, (name, build, label) in enumerate(models):
        before = set(sc.objects)
        build()
        ob = join_all(skip=before)
        col, row = i % 3, i // 3
        ob.location = (col * dx, -row * dy, 0)
        bpy.ops.object.text_add(location=(col * dx - 0.37 * dx, -row * dy - 0.3 * dy, -1.2),
                                rotation=(math.radians(62), 0, 0))
        txt = bpy.context.object
        txt.data.body = label
        txt.data.size = 0.074 * dx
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
    cam.ortho_scale = 3.26 * dx
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    rows, D, a = (len(models) + 2) // 3, 60, math.radians(62)
    co.location = (dx, -dy * (rows - 1) / 2 - D * math.sin(a), D * math.cos(a))
    co.rotation_euler = (math.radians(62), 0, 0)
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = 1800, 1400
    sc.render.filepath = os.path.join(OUT, fname)
    bpy.ops.render.render(write_still=True)
    print('saved', fname)


for name, build, _ in MODELS + GROUND:
    reset()
    build()
    export(name)
for name, build in ALIASES:
    reset()
    build()
    export(name)
preview(MODELS, 'preview.png', 9.5, 6.0)
preview(GROUND, 'preview_ground.png', 21.0, 16.0)
