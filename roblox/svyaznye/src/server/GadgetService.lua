-- Гаджеты курьеров и патруля, а также скорость персонажей (рывок, замедление, оглушение).
local Debris = game:GetService("Debris")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local Config = require(ReplicatedStorage.Shared.Config)
local Items = require(ReplicatedStorage.Shared.Items)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Avatar = require(script.Parent.Avatar)
local DataService = require(script.Parent.DataService)
local NpcService = require(script.Parent.NpcService)
local State = require(script.Parent.State)

local GadgetService = {}

type Mods = { dashUntil: number, slowUntil: number, stunUntil: number }
local mods: { [Player]: Mods } = {}

local function now()
	return os.clock()
end

local function modsOf(player: Player): Mods
	local m = mods[player]
	if not m then
		m = { dashUntil = 0, slowUntil = 0, stunUntil = 0 }
		mods[player] = m
	end
	return m
end

function GadgetService.resetPlayer(player: Player)
	mods[player] = nil
	State.cooldowns[player] = nil
end

function GadgetService.stun(player: Player, seconds: number)
	modsOf(player).stunUntil = now() + seconds
	player:SetAttribute("StunnedUntil", workspace:GetServerTimeNow() + seconds)
end

function GadgetService.slow(player: Player, seconds: number)
	modsOf(player).slowUntil = now() + seconds
end

local function speedFor(player: Player): number
	local role = State.role(player)
	local m = modsOf(player)
	local t = now()
	if t < m.stunUntil then
		return 0
	end
	local s
	if role == "Patrol" then
		s = Config.PATROL_SPEED
	elseif role == "Courier" then
		s = player:GetAttribute("Carrying") and Config.COURIER_CARRY_SPEED or Config.COURIER_SPEED
	else
		s = Config.LOBBY_SPEED
	end
	if t < m.dashUntil then
		s += 12
	end
	if t < m.slowUntil then
		s *= 0.5
	end
	return s
end

local function tempFolder(): Folder
	local f = workspace:FindFirstChild("RoundTemp") :: Folder
	if not f then
		f = Instance.new("Folder")
		f.Name = "RoundTemp"
		f.Parent = workspace
	end
	return f
end

function GadgetService.clearTemp()
	tempFolder():ClearAllChildren()
end

------------------------------------------------------------------ эффекты

local effects = {}

function effects.dash(player: Player, item)
	modsOf(player).dashUntil = now() + item.duration
	return true
end

function effects.decoy(player: Player, item)
	local char = player.Character
	local hrp = State.hrp(player)
	local humanoid = State.humanoid(player)
	if not char or not hrp or not humanoid then
		return false
	end
	local desc
	pcall(function()
		desc = humanoid:GetAppliedDescription()
	end)
	local cf = hrp.CFrame * CFrame.new(0, 0, -3)
	local decoy = NpcService.spawnCivilian(cf, desc, true)
	if not decoy then
		return false
	end
	decoy.Name = "Decoy"
	decoy:SetAttribute("Decoy", true)
	decoy.Parent = tempFolder()
	local dh = decoy:FindFirstChildOfClass("Humanoid") :: Humanoid
	dh.WalkSpeed = Config.COURIER_SPEED
	NpcService.wander(decoy, State.map.waypoints, os.clock() + item.duration)
	Debris:AddItem(decoy, item.duration)
	return true
end

function effects.disguise(player: Player, item)
	player:SetAttribute("Disguised", true)
	Avatar.setCarrying(player.Character, player:GetAttribute("Carrying"), true)
	task.delay(item.duration, function()
		if player.Parent and player:GetAttribute("Disguised") then
			player:SetAttribute("Disguised", false)
			Avatar.setCarrying(player.Character, player:GetAttribute("Carrying"), false)
		end
	end)
	return true
end

function effects.searchlight(player: Player, item)
	local hrp = State.hrp(player)
	if not hrp then
		return false
	end
	local found = {}
	for _, c in State.freeCouriers() do
		local chrp = State.hrp(c)
		if chrp and not c:GetAttribute("Disguised") and (chrp.Position - hrp.Position).Magnitude <= item.radius then
			table.insert(found, c.Character)
		end
	end
	State.reveal(found, item.duration)
	-- Видимая всем вспышка: курьеры понимают, что их засветили
	local ball = Instance.new("Part")
	ball.Shape = Enum.PartType.Ball
	ball.Anchored = true
	ball.CanCollide = false
	ball.CanQuery = false
	ball.Material = Enum.Material.Neon
	ball.Color = Color3.fromRGB(255, 250, 200)
	ball.Transparency = 0.6
	ball.Size = Vector3.one * 4
	ball.Position = hrp.Position
	ball.Parent = tempFolder()
	TweenService:Create(ball, TweenInfo.new(0.8), { Size = Vector3.one * item.radius * 2, Transparency = 1 }):Play()
	Debris:AddItem(ball, 1)
	State.notify(player, "searchlightResult", { #found }, "info")
	return true
end

function effects.roadblock(player: Player, item)
	local hrp = State.hrp(player)
	if not hrp then
		return false
	end
	local look = hrp.CFrame.LookVector * Vector3.new(1, 0, 1)
	if look.Magnitude < 0.1 then
		look = Vector3.new(0, 0, -1)
	end
	look = look.Unit
	local pos = Vector3.new(hrp.Position.X, 1, hrp.Position.Z) + look * 8
	local cf = CFrame.lookAt(pos, pos + look)
	local m = Instance.new("Model")
	m.Name = "Roadblock"
	for k = -3, 3 do
		local seg = Instance.new("Part")
		seg.Anchored = true
		seg.Size = Vector3.new(2.6, 5, 1.2)
		seg.CFrame = cf * CFrame.new(k * 2.6, 2.5, 0)
		seg.Color = (k % 2 == 0) and Color3.fromRGB(230, 40, 40) or Color3.fromRGB(245, 245, 245)
		seg.Material = Enum.Material.SmoothPlastic
		seg.CollisionGroup = "Barrier"
		seg.Parent = m
	end
	m.Parent = tempFolder()
	Debris:AddItem(m, item.duration)
	return true
end

function effects.dog(player: Player, item)
	local hrp = State.hrp(player)
	if not hrp then
		return false
	end
	-- ищем ближайшего курьера (без маскировки)
	local target: Player? = nil
	local best = 140
	for _, c in State.freeCouriers() do
		local chrp = State.hrp(c)
		if chrp and not c:GetAttribute("Disguised") then
			local d = (chrp.Position - hrp.Position).Magnitude
			if d < best then
				best = d
				target = c
			end
		end
	end
	if not target then
		State.notify(player, "dogNoScent", {}, "info")
		return true
	end
	local dog = Instance.new("Model")
	dog.Name = "Dog"
	local body = Instance.new("Part")
	body.Anchored = true
	body.CanCollide = false
	body.Size = Vector3.new(1.6, 1.6, 3.4)
	body.Color = Color3.fromRGB(120, 80, 45)
	body.CFrame = CFrame.new(hrp.Position - Vector3.new(0, 1.5, 0))
	body.Parent = dog
	local head = Instance.new("Part")
	head.Anchored = true
	head.CanCollide = false
	head.Size = Vector3.new(1.2, 1.2, 1.4)
	head.Color = Color3.fromRGB(100, 65, 35)
	head.Parent = dog
	dog.PrimaryPart = body
	dog.Parent = tempFolder()
	local deadline = now() + item.duration
	local conn
	conn = RunService.Heartbeat:Connect(function(dt)
		local thrp = target and State.hrp(target)
		if not dog.Parent or now() > deadline or not thrp or target:GetAttribute("Jailed") then
			conn:Disconnect()
			dog:Destroy()
			return
		end
		local from = body.Position
		local to = Vector3.new(thrp.Position.X, 1.8, thrp.Position.Z)
		local dir = to - from
		if dir.Magnitude < 4 then
			conn:Disconnect()
			dog:Destroy()
			if not target:GetAttribute("Disguised") then
				GadgetService.slow(target, 3)
				State.reveal({ target.Character }, 4)
				State.notify(target, "dogGotYou", {}, "bad")
				State.notify(player, "dogFound", {}, "good")
			end
			return
		end
		local step = math.min(dir.Magnitude, 24 * dt)
		local cf = CFrame.lookAt(from + dir.Unit * step, to)
		body.CFrame = cf
		head.CFrame = cf * CFrame.new(0, 0.7, -2)
	end)
	State.notify(target, "dogOnYou", {}, "bad")
	return true
end

------------------------------------------------------------------ применение

function GadgetService.use(player: Player)
	local role = State.role(player)
	if role ~= "Courier" and role ~= "Patrol" then
		return
	end
	local phase = State.phase
	if phase ~= "Round" and not (phase == "HeadStart" and role == "Courier") then
		return
	end
	if player:GetAttribute("Jailed") or now() < modsOf(player).stunUntil then
		return
	end
	local profile = DataService.get(player)
	if not profile then
		return
	end
	local id = role == "Courier" and profile.equipped.courierGadget or profile.equipped.patrolGadget
	local item = Items.get("Gadgets", id)
	if not item or item.role ~= role or not profile.owned.Gadgets[id] then
		return
	end
	local ready = State.cooldowns[player] or 0
	if now() < ready then
		return
	end
	local ok = effects[id](player, item)
	if ok then
		State.cooldowns[player] = now() + item.cooldown
		Remotes.GadgetUsed:FireClient(player, id, workspace:GetServerTimeNow() + item.cooldown)
	end
end

function GadgetService.start()
	task.spawn(function()
		while true do
			for _, p in Players:GetPlayers() do
				local h = State.humanoid(p)
				if h and h.Health > 0 then
					local s = speedFor(p)
					if h.WalkSpeed ~= s then
						h.WalkSpeed = s
					end
				end
			end
			task.wait(0.1)
		end
	end)
	Players.PlayerRemoving:Connect(GadgetService.resetPlayer)
end

return GadgetService
