# Низкополигональные модели угроз для карты. Нос смотрит по +X (Cesium поворачивает +X по скорости).
# Запуск: blender -b -P kyiv/tools/models.py   → kyiv/models/{shahed,cruise,ballistic}.glb
import bpy, os, math

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models')
os.makedirs(OUT, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, rgb, metal=0.3, rough=0.6):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    return m


def put(obj, m):
    obj.data.materials.append(m)
    return obj


def cyl_x(r, length, x, m, verts=12):  # цилиндр вдоль оси X
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=length, location=(x, 0, 0), rotation=(0, math.pi / 2, 0))
    return put(bpy.context.object, m)


def cone_x(r, length, x, m, verts=12):  # конус носом в +X
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=0, depth=length, location=(x, 0, 0), rotation=(0, math.pi / 2, 0))
    return put(bpy.context.object, m)


def plate(verts2d, thick, m, z=0.0, vertical=False):  # плоская деталь (крыло, киль) из контура
    me = bpy.data.meshes.new('plate')
    top = [(x, y, z + thick / 2) for x, y in verts2d]
    bot = [(x, y, z - thick / 2) for x, y in verts2d]
    if vertical:  # контур в плоскости XZ
        top = [(x, thick / 2, y + z) for x, y in verts2d]
        bot = [(x, -thick / 2, y + z) for x, y in verts2d]
    n = len(verts2d)
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    me.from_pydata(top + bot, [], faces)
    me.update()
    ob = bpy.data.objects.new('plate', me)
    bpy.context.collection.objects.link(ob)
    return put(ob, m)


def export(name):
    for o in bpy.data.objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = bpy.data.objects[0]
    bpy.ops.object.join()
    bpy.ops.object.shade_flat()
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', export_yup=True, use_selection=False)
    print('saved', name)


# Ударный дрон типа Shahed-136: треугольное крыло, короткий фюзеляж, кили на концах, винт сзади. ~3.5 м
reset()
body = mat('body', (0.32, 0.34, 0.33))
dark = mat('dark', (0.08, 0.08, 0.08))
cyl_x(0.22, 2.6, 0.2, body)
cone_x(0.22, 0.6, 1.8, body)
plate([(1.2, 0), (-1.3, 1.25), (-1.5, 1.25), (-1.5, -1.25), (-1.3, -1.25)], 0.08, body)
for s in (1, -1):
    plate([(-1.5, 0), (-1.1, 0), (-1.3, 0.45), (-1.5, 0.45)], 0.05, body, vertical=True)
    bpy.context.object.location.y = s * 1.22
cyl_x(0.55, 0.04, -1.15, dark, verts=16)  # диск винта
export('shahed')

# Крылатая ракета (Х-101/«Калибр»): длинный корпус, складные крылья посередине, хвостовое оперение. ~7 м
reset()
body = mat('body', (0.55, 0.57, 0.55))
dark = mat('dark', (0.15, 0.15, 0.15))
cyl_x(0.3, 6.0, 0, body)
cone_x(0.3, 0.9, 3.45, body)
plate([(0.6, 0), (-0.2, 1.4), (-0.5, 1.4), (-0.3, 0), (-0.5, -1.4), (-0.2, -1.4)], 0.05, body)
plate([(-2.4, 0), (-3.0, 0.6), (-3.0, -0.6)], 0.04, dark)
plate([(-2.4, 0), (-3.0, 0), (-3.0, 0.6)], 0.04, dark, vertical=True)
cyl_x(0.18, 0.4, -3.1, dark)
export('cruise')

# Баллистическая ракета (Искандер-М): толстый корпус, острый конус, малые стабилизаторы. ~7 м
reset()
body = mat('body', (0.78, 0.8, 0.76), metal=0.2)
dark = mat('dark', (0.2, 0.22, 0.2))
cyl_x(0.48, 5.4, 0, body, verts=16)
cone_x(0.48, 1.8, 3.6, body, verts=16)
for a in range(4):
    plate([(-2.2, 0), (-2.7, 0), (-2.7, 0.75), (-2.5, 0.75)], 0.04, dark, vertical=True)
    bpy.context.object.rotation_euler.x = a * math.pi / 2
cyl_x(0.35, 0.3, -2.85, dark, verts=16)
export('ballistic')
