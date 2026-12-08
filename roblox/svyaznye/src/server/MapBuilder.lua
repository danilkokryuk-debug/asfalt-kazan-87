-- Генератор карты: современный город 5×5 кварталов, полицейский участок в центре,
-- автобусный парк курьеров в углу, парки, дворы-колодцы, машины, фонари и лобби.
-- Город строится из деталей при старте сервера, поэтому проект работает без .rbxl-файла.
-- Позже карту можно заменить своей: см. README, раздел «Своя карта».
local CollectionService = game:GetService("CollectionService")

local MapBuilder = {}

local N = 5 -- кварталов по стороне
local B = 120 -- размер квартала
local R = 28 -- ширина дороги
local W = N * B + (N + 1) * R
local X0 = -W / 2
local SIDEWALK = 8
local LOBBY_CENTER = Vector3.new(0, 0, -W / 2 - 150)

local rng = Random.new(87)

local PALETTE = {
	Color3.fromRGB(214, 210, 200),
	Color3.fromRGB(180, 186, 192),
	Color3.fromRGB(235, 232, 224),
	Color3.fromRGB(196, 160, 130),
	Color3.fromRGB(150, 160, 175),
	Color3.fromRGB(120, 130, 140),
	Color3.fromRGB(205, 185, 150),
	Color3.fromRGB(170, 105, 85),
	Color3.fromRGB(110, 150, 170),
}
local GLASS = Color3.fromRGB(45, 65, 85)
local AWNINGS = {
	Color3.fromRGB(220, 70, 60),
	Color3.fromRGB(40, 140, 200),
	Color3.fromRGB(250, 180, 40),
	Color3.fromRGB(60, 170, 100),
}

local root: Model

local function part(props): BasePart
	local p = Instance.new("Part")
	if props.Shape then
		p.Shape = props.Shape
	end
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props) do
		if k ~= "Parent" and k ~= "Shape" then
			(p :: any)[k] = v
		end
	end
	p.Parent = props.Parent or root
	return p
end

local function folder(name: string, parent: Instance?): Folder
	local f = Instance.new("Folder")
	f.Name = name
	f.Parent = parent or root
	return f
end

local function blockOrigin(i: number, j: number): (number, number)
	return X0 + R + i * (B + R), X0 + R + j * (B + R)
end

local function prompt(parent: BasePart, action: string, hold: number, tag: string): ProximityPrompt
	local pp = Instance.new("ProximityPrompt")
	pp.ActionText = action
	pp.HoldDuration = hold
	pp.MaxActivationDistance = 10
	pp.RequiresLineOfSight = false
	pp.KeyboardKeyCode = Enum.KeyCode.F
	pp.Parent = parent
	CollectionService:AddTag(pp, tag)
	return pp
end

local function sign(parent: BasePart, face: Enum.NormalId, text: string, color: Color3)
	local sg = Instance.new("SurfaceGui")
	sg.Face = face
	sg.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	sg.PixelsPerStud = 30
	sg.LightInfluence = 0.3
	sg.Parent = parent
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Text = text
	t.TextScaled = true
	t.Font = Enum.Font.GothamBlack
	t.TextColor3 = color
	t.Parent = sg
end

------------------------------------------------------------------ детали города

local function tree(parent: Instance, pos: Vector3, size: number)
	part({
		Parent = parent,
		Name = "Trunk",
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(size * 0.9, 1.4, 1.4),
		CFrame = CFrame.new(pos + Vector3.new(0, size * 0.45, 0)) * CFrame.Angles(0, 0, math.rad(90)),
		Color = Color3.fromRGB(105, 75, 50),
		Material = Enum.Material.Wood,
	})
	part({
		Parent = parent,
		Name = "Crown",
		Shape = Enum.PartType.Ball,
		Size = Vector3.one * size,
		Position = pos + Vector3.new(0, size * 1.05, 0),
		Color = Color3.fromRGB(60 + rng:NextInteger(0, 30), 130 + rng:NextInteger(0, 40), 60),
		Material = Enum.Material.Grass,
		CastShadow = true,
	})
end

local function car(parent: Instance, cf: CFrame)
	local colors = {
		Color3.fromRGB(230, 230, 230),
		Color3.fromRGB(30, 30, 35),
		Color3.fromRGB(180, 30, 40),
		Color3.fromRGB(40, 80, 160),
		Color3.fromRGB(140, 145, 150),
		Color3.fromRGB(230, 190, 40),
	}
	local m = Instance.new("Model")
	m.Name = "Car"
	m.Parent = parent
	local c = colors[rng:NextInteger(1, #colors)]
	part({
		Parent = m,
		Size = Vector3.new(6.4, 2.6, 13),
		CFrame = cf * CFrame.new(0, 2.1, 0),
		Color = c,
		Material = Enum.Material.SmoothPlastic,
	})
	part({
		Parent = m,
		Size = Vector3.new(5.8, 2.2, 6.5),
		CFrame = cf * CFrame.new(0, 4.5, 0.6),
		Color = GLASS,
		Material = Enum.Material.Glass,
		Reflectance = 0.2,
	})
	for _, o in { Vector3.new(-3, 1, -4), Vector3.new(3, 1, -4), Vector3.new(-3, 1, 4), Vector3.new(3, 1, 4) } do
		part({
			Parent = m,
			Shape = Enum.PartType.Cylinder,
			Size = Vector3.new(1, 2.2, 2.2),
			CFrame = cf * CFrame.new(o + Vector3.new(0, 0.1, 0)),
			Color = Color3.fromRGB(25, 25, 25),
		})
	end
end

local function lamp(parent: Instance, pos: Vector3)
	part({
		Parent = parent,
		Name = "Pole",
		Size = Vector3.new(0.6, 16, 0.6),
		Position = pos + Vector3.new(0, 8, 0),
		Color = Color3.fromRGB(60, 60, 65),
		Material = Enum.Material.Metal,
	})
	local head = part({
		Parent = parent,
		Name = "LampHead",
		Size = Vector3.new(2.4, 0.6, 2.4),
		Position = pos + Vector3.new(0, 16.2, 0),
		Color = Color3.fromRGB(255, 230, 180),
		Material = Enum.Material.SmoothPlastic,
	})
	local light = Instance.new("PointLight")
	light.Range = 45
	light.Brightness = 1.6
	light.Color = Color3.fromRGB(255, 215, 160)
	light.Shadows = false
	light.Enabled = false
	light.Parent = head
	CollectionService:AddTag(head, "StreetLamp")
end

local function building(parent: Instance, x: number, z: number, w: number, d: number, h: number)
	local m = Instance.new("Model")
	m.Name = "Building"
	m.Parent = parent
	local base = PALETTE[rng:NextInteger(1, #PALETTE)]
	local body = part({
		Parent = m,
		Name = "Body",
		Size = Vector3.new(w, h, d),
		Position = Vector3.new(x, 1 + h / 2, z),
		Color = base,
		Material = rng:NextNumber() < 0.5 and Enum.Material.Concrete or Enum.Material.SmoothPlastic,
	})
	-- Полосы окон опоясывают здание: одна деталь на этаж
	local y = 7
	while y < h - 3 do
		local band = part({
			Parent = m,
			Name = "Windows",
			Size = Vector3.new(w + 0.3, 3.2, d + 0.3),
			Position = Vector3.new(x, 1 + y, z),
			Color = GLASS,
			Material = Enum.Material.Glass,
			Reflectance = 0.15,
			CastShadow = false,
		})
		CollectionService:AddTag(band, "WindowBand")
		y += 9
	end
	part({
		Parent = m,
		Name = "Roof",
		Size = Vector3.new(w + 1, 1, d + 1),
		Position = Vector3.new(x, 1 + h + 0.5, z),
		Color = base:Lerp(Color3.new(0, 0, 0), 0.35),
	})
	-- Козырёк магазина на первом этаже
	if rng:NextNumber() < 0.45 then
		part({
			Parent = m,
			Name = "Awning",
			Size = Vector3.new(w + 4, 0.5, d + 4),
			Position = Vector3.new(x, 9, z),
			Color = AWNINGS[rng:NextInteger(1, #AWNINGS)],
			CastShadow = true,
		})
	end
	return m, body
end

------------------------------------------------------------------ кварталы

local data

local function addWaypointsForBlock(bx: number, bz: number)
	local e = 4 -- середина тротуара
	local pts = {
		Vector3.new(bx + e, 1, bz + e),
		Vector3.new(bx + B - e, 1, bz + e),
		Vector3.new(bx + e, 1, bz + B - e),
		Vector3.new(bx + B - e, 1, bz + B - e),
		Vector3.new(bx + B / 2, 1, bz + e),
		Vector3.new(bx + B / 2, 1, bz + B - e),
		Vector3.new(bx + e, 1, bz + B / 2),
		Vector3.new(bx + B - e, 1, bz + B / 2),
	}
	for _, p in pts do
		table.insert(data.waypoints, p)
	end
end

local function sidewalkBlock(parent: Instance, bx: number, bz: number, color: Color3?)
	part({
		Parent = parent,
		Name = "Sidewalk",
		Size = Vector3.new(B, 1, B),
		Position = Vector3.new(bx + B / 2, 0.5, bz + B / 2),
		Color = color or Color3.fromRGB(190, 190, 185),
		Material = Enum.Material.Pavement,
	})
end

local function cityBlock(parent: Instance, bx: number, bz: number, safehouseCandidates)
	sidewalkBlock(parent, bx, bz)
	local inner = B - SIDEWALK * 2
	local lot = inner / 2
	for a = 0, 1 do
		for b = 0, 1 do
			local w = rng:NextInteger(26, 40)
			local d = rng:NextInteger(26, 40)
			local h = rng:NextInteger(22, 80)
			if rng:NextNumber() < 0.12 then
				h = rng:NextInteger(110, 160)
			end
			local lx = bx + SIDEWALK + a * lot
			local lz = bz + SIDEWALK + b * lot
			local cx = (a == 0) and (lx + w / 2) or (lx + lot - w / 2)
			local cz = (b == 0) and (lz + d / 2) or (lz + lot - d / 2)
			local _, body = building(parent, cx, cz, w, d, h)
			-- дверь-кандидат в явку: на внешней стороне по оси X
			local sx = (a == 0) and -1 or 1
			table.insert(safehouseCandidates, {
				pos = Vector3.new(cx + sx * (w / 2 + 0.35), 5.5, cz),
				normal = Vector3.new(sx, 0, 0),
				body = body,
			})
		end
	end
	-- Двор-колодец: дерево, лавки, пара машин — есть где спрятаться
	local c = Vector3.new(bx + B / 2, 1, bz + B / 2)
	tree(parent, c + Vector3.new(rng:NextInteger(-6, 6), 0, rng:NextInteger(-6, 6)), rng:NextInteger(8, 12))
	if rng:NextNumber() < 0.6 then
		car(parent, CFrame.new(c + Vector3.new(10, 0, -8)) * CFrame.Angles(0, math.rad(rng:NextInteger(0, 180)), 0))
	end
	part({
		Parent = parent,
		Name = "Dumpster",
		Size = Vector3.new(6, 4, 3.5),
		Position = c + Vector3.new(-6, 3, 9),
		Color = Color3.fromRGB(50, 110, 70),
		Material = Enum.Material.Metal,
	})
	table.insert(data.courtyards, c)
	table.insert(data.waypoints, c + Vector3.new(0, 0, 14))
	table.insert(data.waypoints, c + Vector3.new(14, 0, 0))
	addWaypointsForBlock(bx, bz)
end

local function parkBlock(parent: Instance, bx: number, bz: number)
	sidewalkBlock(parent, bx, bz)
	part({
		Parent = parent,
		Name = "Grass",
		Size = Vector3.new(B - SIDEWALK * 2, 0.4, B - SIDEWALK * 2),
		Position = Vector3.new(bx + B / 2, 1.2, bz + B / 2),
		Color = Color3.fromRGB(85, 150, 70),
		Material = Enum.Material.Grass,
	})
	-- дорожки крестом
	part({
		Parent = parent,
		Size = Vector3.new(B - SIDEWALK * 2, 0.5, 6),
		Position = Vector3.new(bx + B / 2, 1.25, bz + B / 2),
		Color = Color3.fromRGB(200, 190, 170),
		Material = Enum.Material.Pavement,
	})
	part({
		Parent = parent,
		Size = Vector3.new(6, 0.5, B - SIDEWALK * 2),
		Position = Vector3.new(bx + B / 2, 1.25, bz + B / 2),
		Color = Color3.fromRGB(200, 190, 170),
		Material = Enum.Material.Pavement,
	})
	for _ = 1, 14 do
		local px = bx + rng:NextInteger(14, B - 14)
		local pz = bz + rng:NextInteger(14, B - 14)
		local dx, dz = math.abs(px - (bx + B / 2)), math.abs(pz - (bz + B / 2))
		local nearHedge = math.abs(dx - 24) < 12 and math.abs(dz - 24) < 12
		if dx > 8 and dz > 8 and not nearHedge then
			tree(parent, Vector3.new(px, 1.4, pz), rng:NextInteger(7, 13))
		end
	end
	-- живые изгороди в четвертях парка — лучшие укрытия, дорожки остаются свободными
	for _, q in { Vector2.new(1, 1), Vector2.new(-1, 1), Vector2.new(1, -1), Vector2.new(-1, -1) } do
		local horizontal = q.X * q.Y > 0
		part({
			Parent = parent,
			Name = "Hedge",
			Size = horizontal and Vector3.new(18, 5, 3) or Vector3.new(3, 5, 18),
			Position = Vector3.new(bx + B / 2 + q.X * 24, 3.5, bz + B / 2 + q.Y * 24),
			Color = Color3.fromRGB(50, 110, 50),
			Material = Enum.Material.Grass,
		})
	end
	-- фонтан
	part({
		Parent = parent,
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(2, 16, 16),
		CFrame = CFrame.new(bx + B / 2, 2.2, bz + B / 2) * CFrame.Angles(0, 0, math.rad(90)),
		Color = Color3.fromRGB(170, 170, 175),
		Material = Enum.Material.Marble,
	})
	part({
		Parent = parent,
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(0.4, 13, 13),
		CFrame = CFrame.new(bx + B / 2, 3.2, bz + B / 2) * CFrame.Angles(0, 0, math.rad(90)),
		Color = Color3.fromRGB(80, 160, 220),
		Material = Enum.Material.Glass,
		Transparency = 0.3,
	})
	table.insert(data.courtyards, Vector3.new(bx + B / 2 + 20, 1.4, bz + B / 2 + 20))
	-- точки на дорожках, в стороне от фонтана
	for _, r in { -44, -30, -16, 16, 30, 44 } do
		table.insert(data.waypoints, Vector3.new(bx + B / 2 + r, 1.4, bz + B / 2))
		table.insert(data.waypoints, Vector3.new(bx + B / 2, 1.4, bz + B / 2 + r))
	end
	addWaypointsForBlock(bx, bz)
end

local function stationBlock(parent: Instance, bx: number, bz: number)
	sidewalkBlock(parent, bx, bz, Color3.fromRGB(175, 178, 185))
	local cx, cz = bx + B / 2, bz + B / 2
	-- Здание участка на северной стороне
	local hq = part({
		Parent = parent,
		Name = "PoliceHQ",
		Size = Vector3.new(96, 34, 36),
		Position = Vector3.new(cx, 18, bz + 8 + 18),
		Color = Color3.fromRGB(230, 232, 238),
		Material = Enum.Material.SmoothPlastic,
	})
	part({
		Parent = parent,
		Size = Vector3.new(96.4, 4, 36.4),
		Position = Vector3.new(cx, 30, bz + 8 + 18),
		Color = Color3.fromRGB(30, 70, 160),
	})
	sign(hq, Enum.NormalId.Back, "POLICE", Color3.fromRGB(30, 70, 160))

	-- Камера (клетка) на западе площади
	local cell = Vector3.new(cx - 30, 1, cz + 22)
	local cellModel = Instance.new("Model")
	cellModel.Name = "Jail"
	cellModel.Parent = parent
	local function bar(size: Vector3, pos: Vector3)
		part({
			Parent = cellModel,
			Size = size,
			Position = pos,
			Color = Color3.fromRGB(120, 200, 255),
			Material = Enum.Material.ForceField,
			Transparency = 0.2,
		})
	end
	local S = 24
	bar(Vector3.new(S, 12, 1), cell + Vector3.new(0, 6, -S / 2))
	bar(Vector3.new(S, 12, 1), cell + Vector3.new(0, 6, S / 2))
	bar(Vector3.new(1, 12, S), cell + Vector3.new(-S / 2, 6, 0))
	bar(Vector3.new(1, 12, S), cell + Vector3.new(S / 2, 6, 0)) -- сторона с дверью
	part({
		Parent = cellModel,
		Size = Vector3.new(S, 1, S),
		Position = cell + Vector3.new(0, 12.5, 0),
		Color = Color3.fromRGB(60, 60, 70),
	})
	local door = part({
		Parent = cellModel,
		Name = "JailDoor",
		Size = Vector3.new(1.5, 9, 7),
		Position = cell + Vector3.new(S / 2 + 1, 4.5, 0),
		Color = Color3.fromRGB(255, 190, 40),
		Material = Enum.Material.Metal,
	})
	data.jailRescuePrompt = prompt(door, "", 2, "RescuePrompt")
	for k = 0, 7 do
		local a = k / 8 * math.pi * 2
		table.insert(data.jailSpots, CFrame.new(cell + Vector3.new(math.cos(a) * 6, 3, math.sin(a) * 6)))
	end
	data.jailExit = CFrame.new(cell + Vector3.new(S / 2 + 8, 3, 0))
	data.jailCenter = cell

	-- Гараж патруля на востоке площади: здесь патруль ждёт начала
	local g = Vector3.new(cx + 30, 1, cz + 22)
	local garage = Instance.new("Model")
	garage.Name = "PatrolGarage"
	garage.Parent = parent
	local function wall(size: Vector3, pos: Vector3)
		return part({
			Parent = garage,
			Size = size,
			Position = pos,
			Color = Color3.fromRGB(40, 60, 110),
			Material = Enum.Material.Metal,
		})
	end
	wall(Vector3.new(22, 12, 1), g + Vector3.new(0, 6, -11))
	wall(Vector3.new(1, 12, 22), g + Vector3.new(-11, 6, 0))
	wall(Vector3.new(1, 12, 22), g + Vector3.new(11, 6, 0))
	wall(Vector3.new(22, 1, 22), g + Vector3.new(0, 12.5, 0))
	local gdoor = wall(Vector3.new(22, 12, 1), g + Vector3.new(0, 6, 11))
	gdoor.Name = "GarageDoor"
	gdoor.Color = Color3.fromRGB(255, 255, 255)
	data.garageDoor = gdoor
	for k = 0, 3 do
		table.insert(data.patrolHold, CFrame.new(g + Vector3.new(-6 + k * 4, 3, 0)))
	end
	data.patrolRespawn = CFrame.new(cx, 4, cz + 40)

	-- Патрульные машины на площади
	car(parent, CFrame.new(cx + 6, 1, cz + 44) * CFrame.Angles(0, math.rad(90), 0))
	car(parent, CFrame.new(cx - 8, 1, cz + 48) * CFrame.Angles(0, math.rad(80), 0))
	addWaypointsForBlock(bx, bz)
end

local function depotBlock(parent: Instance, bx: number, bz: number)
	sidewalkBlock(parent, bx, bz, Color3.fromRGB(165, 165, 160))
	local cx, cz = bx + B / 2, bz + B / 2
	-- Навес автобусного парка
	for _, o in { Vector3.new(-30, 0, -30), Vector3.new(30, 0, -30), Vector3.new(-30, 0, 30), Vector3.new(30, 0, 30) } do
		part({
			Parent = parent,
			Size = Vector3.new(2, 18, 2),
			Position = Vector3.new(cx, 10, cz) + o,
			Color = Color3.fromRGB(90, 90, 95),
			Material = Enum.Material.Metal,
		})
	end
	local roof = part({
		Parent = parent,
		Name = "DepotRoof",
		Size = Vector3.new(66, 1.5, 66),
		Position = Vector3.new(cx, 19.5, cz),
		Color = Color3.fromRGB(250, 160, 40),
	})
	sign(roof, Enum.NormalId.Top, "DEPOT", Color3.fromRGB(40, 40, 40))
	-- автобусы
	for k = -1, 1 do
		local bus = Instance.new("Model")
		bus.Name = "Bus"
		bus.Parent = parent
		part({
			Parent = bus,
			Size = Vector3.new(8, 9, 30),
			Position = Vector3.new(cx + k * 18, 5.5, cz - 10),
			Color = Color3.fromRGB(40, 150, 90),
		})
		part({
			Parent = bus,
			Size = Vector3.new(8.3, 3, 26),
			Position = Vector3.new(cx + k * 18, 7, cz - 10),
			Color = GLASS,
			Material = Enum.Material.Glass,
		})
	end
	for k = 0, 11 do
		table.insert(data.courierSpawns, CFrame.new(cx - 22 + (k % 6) * 9, 4, cz + 22 + math.floor(k / 6) * 8))
	end
	addWaypointsForBlock(bx, bz)
end

------------------------------------------------------------------ лобби

local function buildLobby(parent: Instance)
	local c = LOBBY_CENTER
	part({
		Parent = parent,
		Name = "LobbyFloor",
		Size = Vector3.new(140, 2, 110),
		Position = c + Vector3.new(0, -1, 0),
		Color = Color3.fromRGB(235, 235, 240),
		Material = Enum.Material.SmoothPlastic,
	})
	-- Мост-смотровая к городу (без прохода: впереди стекло)
	for _, s in { -1, 1 } do
		part({
			Parent = parent,
			Size = Vector3.new(1, 6, 110),
			Position = c + Vector3.new(s * 70, 3, 0),
			Color = Color3.fromRGB(140, 200, 255),
			Material = Enum.Material.Glass,
			Transparency = 0.6,
		})
	end
	for _, s in { -1, 1 } do
		part({
			Parent = parent,
			Size = Vector3.new(140, 6, 1),
			Position = c + Vector3.new(0, 3, s * 55),
			Color = Color3.fromRGB(140, 200, 255),
			Material = Enum.Material.Glass,
			Transparency = 0.6,
		})
	end
	local board = part({
		Parent = parent,
		Name = "TitleBoard",
		Size = Vector3.new(60, 18, 1),
		Position = c + Vector3.new(0, 16, -50),
		Color = Color3.fromRGB(20, 22, 30),
	})
	sign(board, Enum.NormalId.Back, "СВЯЗНЫЕ · COURIERS", Color3.fromRGB(255, 200, 60))
	sign(board, Enum.NormalId.Front, "СВЯЗНЫЕ · COURIERS", Color3.fromRGB(255, 200, 60))
	for k = -2, 2 do
		tree(parent, c + Vector3.new(k * 26, 0, 40), 9)
	end
	for k = 0, 11 do
		table.insert(data.lobbySpawns, CFrame.new(c + Vector3.new(-25 + (k % 6) * 10, 4, -10 + math.floor(k / 6) * 10)))
	end
end

------------------------------------------------------------------ сборка

function MapBuilder.build()
	data = {
		lobbySpawns = {},
		courierSpawns = {},
		patrolHold = {},
		jailSpots = {},
		waypoints = {},
		courtyards = {},
		pickups = {},
		safehouses = {},
	}
	local old = workspace:FindFirstChild("City")
	if old then
		old:Destroy()
	end
	root = Instance.new("Model")
	root.Name = "City"
	root.Parent = workspace

	local streets = folder("Streets")
	part({
		Parent = streets,
		Name = "Asphalt",
		Size = Vector3.new(W, 2, W),
		Position = Vector3.new(0, -1, 0),
		Color = Color3.fromRGB(55, 57, 62),
		Material = Enum.Material.Asphalt,
	})
	-- разметка
	for k = 0, N do
		local p = X0 + R / 2 + k * (B + R)
		part({
			Parent = streets,
			Size = Vector3.new(0.6, 0.1, W - 4),
			Position = Vector3.new(p, 0.05, 0),
			Color = Color3.fromRGB(240, 240, 240),
			Material = Enum.Material.SmoothPlastic,
		})
		part({
			Parent = streets,
			Size = Vector3.new(W - 4, 0.1, 0.6),
			Position = Vector3.new(0, 0.05, p),
			Color = Color3.fromRGB(240, 240, 240),
			Material = Enum.Material.SmoothPlastic,
		})
	end
	-- невидимые стены по краю
	for _, s in { -1, 1 } do
		part({
			Parent = streets,
			Name = "Edge",
			Size = Vector3.new(2, 200, W),
			Position = Vector3.new(s * W / 2, 100, 0),
			Transparency = 1,
		})
		part({
			Parent = streets,
			Name = "Edge",
			Size = Vector3.new(W, 200, 2),
			Position = Vector3.new(0, 100, s * W / 2),
			Transparency = 1,
		})
	end

	local blocks = folder("Blocks")
	local lamps = folder("Lamps")
	local cars = folder("ParkedCars")
	local candidates = {}

	local mid = math.floor(N / 2)
	local parks = { ["1,3"] = true, ["3,1"] = true, ["4,4"] = true, ["0,3"] = true }
	for i = 0, N - 1 do
		for j = 0, N - 1 do
			local bx, bz = blockOrigin(i, j)
			local f = folder(("Block_%d_%d"):format(i, j), blocks)
			if i == mid and j == mid then
				stationBlock(f, bx, bz)
			elseif i == 0 and j == 0 then
				depotBlock(f, bx, bz)
			elseif parks[i .. "," .. j] then
				parkBlock(f, bx, bz)
			else
				cityBlock(f, bx, bz, candidates)
			end
			lamp(lamps, Vector3.new(bx + 2, 1, bz + 2))
			lamp(lamps, Vector3.new(bx + B - 2, 1, bz + B - 2))
		end
	end

	-- Машины у обочин
	for k = 0, N do
		local p = X0 + R / 2 + k * (B + R)
		for _ = 1, 4 do
			local along = X0 + rng:NextInteger(40, W - 40)
			local side = rng:NextNumber() < 0.5 and -1 or 1
			if rng:NextNumber() < 0.5 then
				car(cars, CFrame.new(p + side * 9, 0, along))
			else
				car(cars, CFrame.new(along, 0, p + side * 9) * CFrame.Angles(0, math.rad(90), 0))
			end
		end
	end

	-- Явки: 6 дверей на случайных зданиях
	local houses = folder("Safehouses")
	for k = 1, 6 do
		if #candidates == 0 then
			break
		end
		local c = table.remove(candidates, rng:NextInteger(1, #candidates))
		local cf = CFrame.lookAt(c.pos, c.pos + c.normal)
		local door = part({
			Parent = houses,
			Name = "Safehouse" .. k,
			Size = Vector3.new(6, 9, 0.7),
			CFrame = cf,
			Color = Color3.fromRGB(120, 80, 50),
			Material = Enum.Material.Wood,
		})
		door:SetAttribute("Active", false)
		prompt(door, "", 0.6, "SafehousePrompt")
		table.insert(data.safehouses, door)
	end

	-- Точки выдачи посылок во дворах
	local pickupFolder = folder("Pickups")
	local spots = table.clone(data.courtyards)
	for k = 1, 5 do
		if #spots == 0 then
			break
		end
		local c = table.remove(spots, rng:NextInteger(1, #spots))
		local crate = part({
			Parent = pickupFolder,
			Name = "Pickup" .. k,
			Size = Vector3.new(4, 3, 4),
			Position = c + Vector3.new(-10, 1.5, -10),
			Color = Color3.fromRGB(240, 150, 40),
			Material = Enum.Material.WoodPlanks,
		})
		crate:SetAttribute("Ready", true)
		prompt(crate, "", 0.4, "PickupPrompt")
		table.insert(data.pickups, crate)
	end

	buildLobby(folder("Lobby"))
	return data
end

MapBuilder.LOBBY_CENTER = LOBBY_CENTER
MapBuilder.CITY_SIZE = W

return MapBuilder
