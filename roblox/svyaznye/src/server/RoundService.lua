-- Цикл игры: лобби с голосованием → выбор патруля → фора → раунд → итоги → лобби.
local CollectionService = game:GetService("CollectionService")
local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Avatar = require(script.Parent.Avatar)
local DataService = require(script.Parent.DataService)
local GadgetService = require(script.Parent.GadgetService)
local NpcService = require(script.Parent.NpcService)
local ShopService = require(script.Parent.ShopService)
local State = require(script.Parent.State)

local RoundService = {}

local CONDITIONS = { "Day", "Night", "Fog" }
local votes: { [Player]: string } = {}
local volunteers: { [Player]: boolean } = {}
local patrolDebt: { [Player]: number } = {}
local catchReady: { [Player]: number } = {}
local participants: { [Player]: string } = {}
local rng = Random.new()

------------------------------------------------------------------ помощники

local function serverNow()
	return workspace:GetServerTimeNow()
end

local function setPhase(phase: string, duration: number?)
	State.phase = phase
	State.set("Phase", phase)
	State.set("EndsAt", duration and (serverNow() + duration) or 0)
end

local function minPlayers()
	return RunService:IsStudio() and Config.STUDIO_MIN_PLAYERS or Config.MIN_PLAYERS
end

local function readyPlayers(): { Player }
	local out = {}
	for _, p in Players:GetPlayers() do
		if p:GetAttribute("Loaded") then
			table.insert(out, p)
		end
	end
	return out
end

local function pickSpawn(list: { CFrame }): CFrame
	return list[rng:NextInteger(1, #list)]
end

local function place(player: Player, cf: CFrame)
	local char = player.Character
	if char then
		char:PivotTo(cf + Vector3.new(rng:NextNumber(-1, 1), 0, rng:NextNumber(-1, 1)))
	end
end

local function publishVotes()
	local counts = { Day = 0, Night = 0, Fog = 0 }
	for _, c in pairs(votes) do
		counts[c] += 1
	end
	for _, c in CONDITIONS do
		State.set("Votes" .. c, counts[c])
	end
	return counts
end

------------------------------------------------------------------ освещение

local GLASS = Color3.fromRGB(45, 65, 85)

local function applyCondition(cond: string)
	local atmo = Lighting:FindFirstChildOfClass("Atmosphere") or Instance.new("Atmosphere", Lighting)
	local night = cond == "Night"
	local fog = cond == "Fog"
	if night then
		Lighting.ClockTime = 0.3
		Lighting.Brightness = 1
		Lighting.Ambient = Color3.fromRGB(35, 40, 65)
		Lighting.OutdoorAmbient = Color3.fromRGB(55, 60, 90)
		atmo.Density = 0.32
		atmo.Haze = 1
		atmo.Color = Color3.fromRGB(120, 130, 170)
	elseif fog then
		Lighting.ClockTime = 17.4
		Lighting.Brightness = 1.6
		Lighting.Ambient = Color3.fromRGB(90, 90, 100)
		Lighting.OutdoorAmbient = Color3.fromRGB(120, 120, 130)
		atmo.Density = 0.6
		atmo.Haze = 3
		atmo.Color = Color3.fromRGB(200, 200, 205)
	else
		Lighting.ClockTime = 14
		Lighting.Brightness = 2.5
		Lighting.Ambient = Color3.fromRGB(110, 110, 120)
		Lighting.OutdoorAmbient = Color3.fromRGB(140, 140, 150)
		atmo.Density = 0.25
		atmo.Haze = 0.5
		atmo.Color = Color3.fromRGB(199, 215, 230)
	end
	for _, head in CollectionService:GetTagged("StreetLamp") do
		local l = head:FindFirstChildOfClass("PointLight")
		if l then
			l.Enabled = night or fog
		end
		head.Material = (night or fog) and Enum.Material.Neon or Enum.Material.SmoothPlastic
	end
	for _, band in CollectionService:GetTagged("WindowBand") do
		if night and rng:NextNumber() < 0.45 then
			band.Material = Enum.Material.Neon
			band.Color = Color3.fromRGB(255, 205, 130):Lerp(Color3.fromRGB(180, 210, 255), rng:NextNumber() * 0.4)
		else
			band.Material = Enum.Material.Glass
			band.Color = GLASS
		end
	end
	State.set("Condition", cond)
end

------------------------------------------------------------------ явки и посылки

local activeSafehouses: { BasePart } = {}

local function rotateSafehouses()
	local map = State.map
	for _, door in map.safehouses do
		door:SetAttribute("Active", false)
	end
	local pool = {}
	for _, door in map.safehouses do
		if not table.find(activeSafehouses, door) then
			table.insert(pool, door)
		end
	end
	if #pool < Config.SAFEHOUSE_ACTIVE then
		pool = table.clone(map.safehouses)
	end
	activeSafehouses = {}
	for _ = 1, Config.SAFEHOUSE_ACTIVE do
		if #pool == 0 then
			break
		end
		local door = table.remove(pool, rng:NextInteger(1, #pool))
		door:SetAttribute("Active", true)
		table.insert(activeSafehouses, door)
	end
end

local function setCarrying(player: Player, value: boolean)
	player:SetAttribute("Carrying", value)
	Avatar.setCarrying(player.Character, value, player:GetAttribute("Disguised"))
end

local function canAct(player: Player)
	return State.role(player) == "Courier"
		and not player:GetAttribute("Jailed")
		and (State.phase == "Round" or State.phase == "HeadStart")
end

local function onPickup(prompt: ProximityPrompt, player: Player)
	local crate = prompt.Parent :: BasePart
	if not canAct(player) or player:GetAttribute("Carrying") or not crate:GetAttribute("Ready") then
		return
	end
	setCarrying(player, true)
	crate:SetAttribute("Ready", false)
	crate.Transparency = 0.7
	State.notify(player, "gotPackage", {}, "good")
	task.delay(15, function()
		crate:SetAttribute("Ready", true)
		crate.Transparency = 0
	end)
end

local function onDeliver(prompt: ProximityPrompt, player: Player)
	local door = prompt.Parent :: BasePart
	if not canAct(player) or not player:GetAttribute("Carrying") then
		return
	end
	if not door:GetAttribute("Active") then
		State.notify(player, "safehouseClosed", {}, "bad")
		return
	end
	setCarrying(player, false)
	local delivered = (State.get("Delivered") or 0) + 1
	State.set("Delivered", delivered)
	State.stat(player, "deliveries")
	State.notify(nil, "delivered", { player.DisplayName, delivered, State.get("Goal") }, "good")
end

local function jail(courier: Player, by: Player?)
	courier:SetAttribute("Jailed", true)
	if courier:GetAttribute("Carrying") then
		setCarrying(courier, false)
	end
	courier:SetAttribute("Disguised", false)
	place(courier, pickSpawn(State.map.jailSpots))
	if by then
		State.stat(by, "catches")
		State.notify(nil, "caught", { courier.DisplayName, by.DisplayName }, "bad")
	end
end

local function onRescue(_prompt: ProximityPrompt, player: Player)
	if not canAct(player) or State.phase ~= "Round" then
		return
	end
	local freed = 0
	for _, c in State.byRole("Courier") do
		if c:GetAttribute("Jailed") then
			c:SetAttribute("Jailed", false)
			place(c, State.map.jailExit)
			freed += 1
		end
	end
	if freed > 0 then
		State.stat(player, "rescues")
		State.notify(nil, "rescued", { player.DisplayName, freed }, "good")
	end
end

------------------------------------------------------------------ действия игроков

local function nearestTarget(from: Vector3)
	local best, bestDist, kind = nil, Config.CATCH_RANGE, nil
	for _, c in State.freeCouriers() do
		local hrp = State.hrp(c)
		if hrp then
			local d = (hrp.Position - from).Magnitude
			if d < bestDist then
				best, bestDist, kind = c, d, "courier"
			end
		end
	end
	local function scan(list)
		for _, m in list do
			local hrp = m:FindFirstChild("HumanoidRootPart")
			if hrp then
				local d = (hrp.Position - from).Magnitude
				if d < bestDist then
					best, bestDist, kind = m, d, m:GetAttribute("Decoy") and "decoy" or "npc"
				end
			end
		end
	end
	scan(NpcService.all())
	local temp = workspace:FindFirstChild("RoundTemp")
	if temp then
		scan(temp:GetChildren())
	end
	return best, kind
end

local function onCatch(player: Player)
	if State.role(player) ~= "Patrol" or State.phase ~= "Round" then
		return
	end
	if (player:GetAttribute("StunnedUntil") or 0) > serverNow() then
		return
	end
	if os.clock() < (catchReady[player] or 0) then
		return
	end
	catchReady[player] = os.clock() + Config.CATCH_COOLDOWN
	local hrp = State.hrp(player)
	if not hrp then
		return
	end
	local target, kind = nearestTarget(hrp.Position)
	if kind == "courier" then
		jail(target, player)
	elseif kind == "npc" or kind == "decoy" then
		GadgetService.stun(player, Config.NPC_MISTAKE_STUN)
		State.notify(player, kind == "decoy" and "decoyPopped" or "wrongPerson", {}, "bad")
		if kind == "decoy" then
			target:Destroy()
		end
	else
		State.notify(player, "nobodyNear", {}, "info")
	end
end

local function onHandoff(player: Player)
	if not canAct(player) or not player:GetAttribute("Carrying") then
		return
	end
	local hrp = State.hrp(player)
	if not hrp then
		return
	end
	local best, bestDist = nil, Config.HANDOFF_RANGE
	for _, c in State.freeCouriers() do
		if c ~= player and not c:GetAttribute("Carrying") then
			local chrp = State.hrp(c)
			if chrp then
				local d = (chrp.Position - hrp.Position).Magnitude
				if d < bestDist then
					best, bestDist = c, d
				end
			end
		end
	end
	if not best then
		State.notify(player, "nobodyToPass", {}, "info")
		return
	end
	setCarrying(player, false)
	setCarrying(best, true)
	State.stat(player, "handoffs")
	State.notify(player, "passedTo", { best.DisplayName }, "good")
	State.notify(best, "passedFrom", { player.DisplayName }, "good")
end

local function onAction(player: Player, action: any, value: any)
	if action == "vote" then
		if State.phase == "Intermission" or State.phase == "Waiting" then
			if table.find(CONDITIONS, value) then
				votes[player] = value
				publishVotes()
			end
		end
	elseif action == "volunteer" then
		volunteers[player] = value == true
		player:SetAttribute("Volunteer", volunteers[player])
	elseif action == "gadget" then
		GadgetService.use(player)
	elseif action == "catch" then
		onCatch(player)
	elseif action == "handoff" then
		onHandoff(player)
	end
end

------------------------------------------------------------------ появление персонажа

local function onCharacter(player: Player, char: Model)
	local role = State.role(player)
	task.defer(function()
		if not char.Parent then
			return
		end
		Avatar.prepare(player, char, role, DataService.get(player))
		local map = State.map
		if role == "Courier" then
			if player:GetAttribute("Jailed") then
				place(player, pickSpawn(map.jailSpots))
			else
				place(player, pickSpawn(map.courierSpawns))
			end
		elseif role == "Patrol" then
			if State.phase == "HeadStart" then
				place(player, pickSpawn(map.patrolHold))
			else
				place(player, map.patrolRespawn)
			end
		else
			place(player, pickSpawn(map.lobbySpawns))
		end
	end)
	local humanoid = char:WaitForChild("Humanoid", 5) :: Humanoid?
	if humanoid then
		humanoid.Died:Connect(function()
			if player:GetAttribute("Carrying") then
				player:SetAttribute("Carrying", false)
			end
			task.delay(3, function()
				if player.Parent and player.Character == char then
					Avatar.respawn(player, State.role(player))
				end
			end)
		end)
	end
end

------------------------------------------------------------------ раунд

local function choosePatrol(list: { Player }, count: number): { Player }
	local scored = {}
	for _, p in list do
		local score = (patrolDebt[p] or 0) + rng:NextNumber() * 0.5
		if volunteers[p] then
			score += 100
		end
		table.insert(scored, { p = p, s = score })
	end
	table.sort(scored, function(a, b)
		return a.s > b.s
	end)
	local out = {}
	for i = 1, math.min(count, #scored) do
		table.insert(out, scored[i].p)
	end
	return out
end

local function winningCondition(): string
	local counts = publishVotes()
	local best, bestN = {}, -1
	for _, c in CONDITIONS do
		if counts[c] > bestN then
			best, bestN = { c }, counts[c]
		elseif counts[c] == bestN then
			table.insert(best, c)
		end
	end
	return best[rng:NextInteger(1, #best)]
end

local function intermission()
	votes = {}
	publishVotes()
	State.set("Winner", "")
	while true do
		local ready = readyPlayers()
		if #ready >= minPlayers() then
			break
		end
		setPhase("Waiting")
		State.set("PlayersNeeded", minPlayers() - #ready)
		task.wait(1)
	end
	setPhase("Intermission", Config.INTERMISSION)
	local endsAt = serverNow() + Config.INTERMISSION
	while serverNow() < endsAt do
		if #readyPlayers() < minPlayers() then
			return false
		end
		task.wait(0.5)
	end
	return true
end

local function rewardAndSummarize(winner: string)
	local goal = State.get("Goal")
	local delivered = State.get("Delivered")
	local topCourier, topCourierN = nil, 0
	local topPatrol, topPatrolN = nil, 0
	for p, role in pairs(participants) do
		local s = State.roundStats[p] or {}
		if role == "Courier" and (s.deliveries or 0) > topCourierN then
			topCourier, topCourierN = p.DisplayName, s.deliveries
		elseif role == "Patrol" and (s.catches or 0) > topPatrolN then
			topPatrol, topPatrolN = p.DisplayName, s.catches
		end
	end
	for p, role in pairs(participants) do
		if p.Parent then
			local s = State.roundStats[p] or {}
			local R = Config.REWARD
			local lines = { { "participation", R.participation } }
			local won = (winner == "Couriers" and role == "Courier") or (winner == "Patrol" and role == "Patrol")
			if role == "Courier" then
				if (s.deliveries or 0) > 0 then
					table.insert(lines, { "deliveries", (s.deliveries or 0) * R.delivery })
				end
				if (s.handoffs or 0) > 0 then
					table.insert(lines, { "handoffs", (s.handoffs or 0) * R.handoff })
				end
				if (s.rescues or 0) > 0 then
					table.insert(lines, { "rescues", (s.rescues or 0) * R.rescue })
				end
				if won then
					table.insert(lines, { "win", R.win })
				end
			else
				if (s.catches or 0) > 0 then
					table.insert(lines, { "catches", (s.catches or 0) * R.catch })
				end
				if won then
					table.insert(lines, { "win", R.patrolWin })
				end
			end
			local total = 0
			for _, l in lines do
				total += l[2]
			end
			if ShopService.isVip(p) then
				table.insert(lines, { "vip", total })
				total *= 2
			end
			DataService.addCoins(p, total)
			DataService.addStat(p, "rounds")
			if won then
				DataService.addStat(p, "wins")
			end
			DataService.addStat(p, "deliveries", s.deliveries or 0)
			DataService.addStat(p, "catches", s.catches or 0)
			DataService.addStat(p, "rescues", s.rescues or 0)
			Remotes.RoundSummary:FireClient(p, {
				winner = winner,
				role = role,
				won = won,
				lines = lines,
				total = total,
				delivered = delivered,
				goal = goal,
				topCourier = topCourier,
				topCourierN = topCourierN,
				topPatrol = topPatrol,
				topPatrolN = topPatrolN,
			})
			task.spawn(DataService.save, p)
		end
	end
end

local function cleanup()
	NpcService.clear()
	GadgetService.clearTemp()
	for _, door in State.map.safehouses do
		door:SetAttribute("Active", false)
	end
	for _, crate in State.map.pickups do
		crate:SetAttribute("Ready", true)
		crate.Transparency = 0
	end
	local garageDoor = State.map.garageDoor
	garageDoor.CanCollide = true
	garageDoor.Transparency = 0
	State.roundStats = {}
	participants = {}
	State.set("Solo", false)
	for _, p in Players:GetPlayers() do
		GadgetService.resetPlayer(p)
		p:SetAttribute("StunnedUntil", 0)
		if State.role(p) ~= "Lobby" then
			State.setRole(p, "Lobby")
			Avatar.respawn(p, "Lobby")
		end
	end
	applyCondition("Day")
end

local function runRound()
	local list = readyPlayers()
	local cond = winningCondition()
	applyCondition(cond)
	local solo = #list < 2
	local patrolN = solo and 0 or Config.patrolCount(#list)
	local patrols = choosePatrol(list, patrolN)
	State.set("Solo", solo)
	for _, p in list do
		local role = table.find(patrols, p) and "Patrol" or "Courier"
		State.setRole(p, role)
		participants[p] = role
		patrolDebt[p] = role == "Patrol" and 0 or (patrolDebt[p] or 0) + 1
		GadgetService.resetPlayer(p)
	end
	local couriers = #list - #patrols
	State.set("Goal", Config.deliveryGoal(couriers))
	State.set("Delivered", 0)
	rotateSafehouses()

	setPhase("HeadStart", Config.HEAD_START)
	task.spawn(NpcService.start, State.map.waypoints)
	for _, p in list do
		task.spawn(Avatar.respawn, p, State.role(p))
	end
	State.notify(patrols, "youArePatrol", {}, "info")
	State.notify(State.byRole("Courier"), "youAreCourier", { State.get("Goal") }, "info")
	task.wait(Config.HEAD_START)

	State.map.garageDoor.CanCollide = false
	State.map.garageDoor.Transparency = 1
	setPhase("Round", Config.ROUND_TIME)
	State.notify(nil, "patrolReleased", {}, "bad")
	local endsAt = serverNow() + Config.ROUND_TIME
	local nextRotate = os.clock() + Config.SAFEHOUSE_ROTATE
	local winner
	while true do
		task.wait(0.25)
		if (State.get("Delivered") or 0) >= State.get("Goal") then
			winner = "Couriers"
			break
		end
		local couriersNow = State.byRole("Courier")
		if #couriersNow == 0 then
			winner = "Patrol"
			break
		end
		if not solo and #State.byRole("Patrol") == 0 then
			winner = "Couriers"
			break
		end
		if not solo and #State.freeCouriers() == 0 then
			winner = "Patrol"
			break
		end
		if serverNow() >= endsAt then
			winner = "Patrol"
			break
		end
		if os.clock() >= nextRotate then
			nextRotate = os.clock() + Config.SAFEHOUSE_ROTATE
			rotateSafehouses()
			State.notify(State.byRole("Courier"), "safehousesMoved", {}, "info")
		end
	end
	setPhase("Ended", Config.END_SCREEN_TIME)
	State.set("Winner", winner)
	rewardAndSummarize(winner)
	task.wait(Config.END_SCREEN_TIME)
	cleanup()
end

function RoundService.start(map)
	State.map = map
	setPhase("Waiting")
	State.set("Delivered", 0)
	State.set("Goal", 0)
	applyCondition("Day")

	for _, pp in CollectionService:GetTagged("PickupPrompt") do
		pp.Triggered:Connect(function(player)
			onPickup(pp, player)
		end)
	end
	for _, pp in CollectionService:GetTagged("SafehousePrompt") do
		pp.Triggered:Connect(function(player)
			onDeliver(pp, player)
		end)
	end
	map.jailRescuePrompt.Triggered:Connect(function(player)
		onRescue(map.jailRescuePrompt, player)
	end)

	Remotes.Action.OnServerEvent:Connect(onAction)

	local function hook(player: Player)
		State.setRole(player, "Lobby")
		player.CharacterAdded:Connect(function(char)
			onCharacter(player, char)
		end)
		if player.Character then
			onCharacter(player, player.Character)
		end
		if State.phase == "Round" or State.phase == "HeadStart" then
			State.notify(player, "roundInProgress", {}, "info")
		end
	end
	Players.PlayerAdded:Connect(hook)
	for _, p in Players:GetPlayers() do
		hook(p)
	end
	Players.PlayerRemoving:Connect(function(p)
		votes[p] = nil
		volunteers[p] = nil
		patrolDebt[p] = nil
		catchReady[p] = nil
		participants[p] = nil
		publishVotes()
	end)

	task.spawn(function()
		while true do
			local ok = intermission()
			if ok then
				local success, err = pcall(runRound)
				if not success then
					warn("[Round] ошибка раунда:", err)
					pcall(cleanup)
				end
			end
		end
	end)
end

return RoundService
