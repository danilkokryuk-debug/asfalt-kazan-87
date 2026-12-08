-- Что игрок видит в мире: маяки явок и посылок для курьеров, ники только своей команды,
-- подсветка курьеров для патруля (чутьё на рюкзак, прожектор, собака).
local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local L = Ui.L
local player = Players.LocalPlayer
local gameState = ReplicatedStorage:WaitForChild("GameState")

local World = {}

local function myRole()
	return player:GetAttribute("Role") or "Lobby"
end

local function myPos(): Vector3?
	local c = player.Character
	local hrp = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
	return hrp and hrp.Position
end

------------------------------------------------------------------ маяки

local beacons: { [Instance]: BillboardGui } = {}

local function beacon(target: BasePart, text: string, color: Color3): BillboardGui
	local b = beacons[target]
	if not b then
		b = Ui.new("BillboardGui", {
			Name = "Beacon",
			Adornee = target,
			Size = UDim2.fromOffset(140, 44),
			StudsOffset = Vector3.new(0, 7, 0),
			AlwaysOnTop = true,
			LightInfluence = 0,
			Parent = player:WaitForChild("PlayerGui"),
		})
		Ui.label({
			Parent = b,
			Name = "Text",
			Size = UDim2.fromScale(1, 1),
			TextStrokeTransparency = 0.2,
			MaxText = 18,
		})
		beacons[target] = b
	end
	local label = b:FindFirstChild("Text") :: TextLabel
	label.Text = text
	label.TextColor3 = color
	b.Enabled = true
	return b
end

local function hideBeacon(target: Instance)
	local b = beacons[target]
	if b then
		b.Enabled = false
	end
end

------------------------------------------------------------------ подсветка

local highlights: { [Instance]: { h: Highlight, untilT: number?, kind: string } } = {}

local function highlight(model: Model, color: Color3, kind: string, seconds: number?)
	local e = highlights[model]
	if not e then
		local h = Instance.new("Highlight")
		h.FillTransparency = 0.6
		h.OutlineTransparency = 0
		h.DepthMode = Enum.HighlightDepthMode.AlwaysOnTop
		h.Adornee = model
		h.Parent = player:WaitForChild("PlayerGui")
		e = { h = h, kind = kind }
		highlights[model] = e
	end
	-- «раскрытие» (прожектор, собака) важнее «чутья»
	if kind == "reveal" or e.kind ~= "reveal" then
		e.kind = kind
		e.h.FillColor = color
		e.h.OutlineColor = color
	end
	if seconds then
		e.untilT = math.max(e.untilT or 0, os.clock() + seconds)
	end
end

local function unhighlight(model: Instance, kind: string?)
	local e = highlights[model]
	if e and (not kind or e.kind == kind) then
		e.h:Destroy()
		highlights[model] = nil
	end
end

Remotes.Reveal.OnClientEvent:Connect(function(models, seconds)
	for _, m in models do
		if typeof(m) == "Instance" and m:IsA("Model") then
			highlight(m, Color3.fromRGB(255, 220, 60), "reveal", seconds)
		end
	end
end)

------------------------------------------------------------------ подсказки (ProximityPrompt)

local function setPrompt(pp: ProximityPrompt, visible: boolean, text: string)
	pp.ActionText = text
	pp.ObjectText = ""
	pp.MaxActivationDistance = visible and 10 or 0
end

------------------------------------------------------------------ ники

local function updateTags(role: string)
	for _, other in Players:GetPlayers() do
		local char = other.Character
		local head = char and char:FindFirstChild("Head")
		local tag = head and head:FindFirstChild("Tag") :: BillboardGui?
		if tag then
			local theirRole = other:GetAttribute("Role") or "Lobby"
			local show
			if other == player then
				show = false
			elseif role == "Lobby" then
				show = theirRole == "Lobby"
			else
				show = theirRole == role
			end
			tag.Enabled = show
		end
	end
end

------------------------------------------------------------------ цикл

local function tick()
	local role = myRole()
	local phase = gameState:GetAttribute("Phase")
	local inRound = phase == "Round" or phase == "HeadStart"
	local pos = myPos()
	local courier = role == "Courier" and inRound and not player:GetAttribute("Jailed")
	local carrying = player:GetAttribute("Carrying") == true

	updateTags(role)

	-- Посылки
	for _, pp in CollectionService:GetTagged("PickupPrompt") do
		local crate = pp.Parent :: BasePart
		local show = courier and not carrying and crate:GetAttribute("Ready") == true
		setPrompt(pp, show, L("promptPickup"))
		if show and pos then
			beacon(crate, "📦 " .. math.floor((crate.Position - pos).Magnitude) .. "m", Color3.fromRGB(255, 170, 60))
		else
			hideBeacon(crate)
		end
	end

	-- Явки
	for _, pp in CollectionService:GetTagged("SafehousePrompt") do
		local door = pp.Parent :: BasePart
		local active = door:GetAttribute("Active") == true
		setPrompt(pp, courier and carrying and active, L("promptDeliver"))
		if courier and active and pos then
			beacon(
				door,
				"🟢 " .. L("safehouse") .. " " .. math.floor((door.Position - pos).Magnitude) .. "m",
				Color3.fromRGB(90, 240, 140)
			)
		else
			hideBeacon(door)
		end
	end

	-- Камера: свои могут освободить задержанных
	local anyJailed = false
	for _, p in Players:GetPlayers() do
		if p:GetAttribute("Jailed") then
			anyJailed = true
			break
		end
	end
	for _, pp in CollectionService:GetTagged("RescuePrompt") do
		local door = pp.Parent :: BasePart
		local show = courier and anyJailed and phase == "Round"
		setPrompt(pp, show, L("promptRescue"))
		if show and pos then
			beacon(door, "🔓 " .. math.floor((door.Position - pos).Magnitude) .. "m", Color3.fromRGB(120, 200, 255))
		else
			hideBeacon(door)
		end
	end

	-- Чутьё патруля: курьер с рюкзаком рядом виден сквозь стены
	local now = os.clock()
	local sensed: { [Instance]: boolean } = {}
	if role == "Patrol" and inRound and pos then
		for _, other in Players:GetPlayers() do
			local char = other.Character
			local hrp = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
			if
				hrp
				and other:GetAttribute("Role") == "Courier"
				and other:GetAttribute("Carrying")
				and not other:GetAttribute("Disguised")
				and not other:GetAttribute("Jailed")
				and (hrp.Position - pos).Magnitude <= Config.PACKAGE_SENSE_RANGE
			then
				sensed[char] = true
			end
		end
		for _, f in { workspace:FindFirstChild("RoundTemp") } do
			for _, m in f and f:GetChildren() or {} do
				local hrp = m:FindFirstChild("HumanoidRootPart") :: BasePart?
				if
					m:GetAttribute("FakeCarrier")
					and hrp
					and (hrp.Position - pos).Magnitude <= Config.PACKAGE_SENSE_RANGE
				then
					sensed[m] = true
				end
			end
		end
	end
	for model in sensed do
		highlight(model :: Model, Color3.fromRGB(255, 80, 80), "sense")
	end
	for model, e in highlights do
		local expired = e.untilT ~= nil and now > e.untilT
		local gone = not model.Parent or not inRound or role ~= "Patrol"
		if gone or (e.kind == "sense" and not sensed[model]) or (e.kind == "reveal" and expired) then
			unhighlight(model)
		end
	end
end

function World.start()
	local acc = 0
	RunService.Heartbeat:Connect(function(dt)
		acc += dt
		if acc >= 0.2 then
			acc = 0
			tick()
		end
	end)
end

return World
