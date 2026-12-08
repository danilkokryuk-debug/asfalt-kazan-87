-- Прохожие: гуляют по тротуарам и дворам, одеты как курьеры — в толпе можно спрятаться.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Avatar = require(script.Parent.Avatar)
local Config = require(ReplicatedStorage.Shared.Config)

local NpcService = {}

local WALK_ANIM = "rbxassetid://507777826" -- стандартная R15-ходьба
local folder: Folder
local alive = false
local rng = Random.new()

local function ensureFolder()
	if not folder or not folder.Parent then
		folder = Instance.new("Folder")
		folder.Name = "NPCs"
		folder.Parent = workspace
	end
	return folder
end

-- Создаёт гражданского; fakeCarrier — приманка курьера (выглядит как курьер с посылкой)
function NpcService.spawnCivilian(cf: CFrame, desc: HumanoidDescription?, fakeCarrier: boolean?): Model?
	local ok, model = pcall(function()
		return Players:CreateHumanoidModelFromDescription(desc or Avatar.civilianDescription(), Enum.HumanoidRigType.R15)
	end)
	if not ok or not model then
		warn("[NPC] не удалось создать прохожего:", model)
		return nil
	end
	model.Name = "Civilian"
	model:SetAttribute("NPC", true)
	local humanoid = model:FindFirstChildOfClass("Humanoid") :: Humanoid
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.WalkSpeed = rng:NextNumber(7, 11)
	local animate = model:FindFirstChild("Animate")
	if animate then
		animate:Destroy()
	end
	model:PivotTo(cf)
	model.Parent = ensureFolder()
	Avatar.addPackageBox(model)
	if fakeCarrier then
		model:SetAttribute("FakeCarrier", true)
		Avatar.setCarrying(model, true)
	end
	local hrp = model:FindFirstChild("HumanoidRootPart") :: BasePart
	pcall(function()
		hrp:SetNetworkOwner(nil)
	end)
	local animator = humanoid:FindFirstChildOfClass("Animator") or Instance.new("Animator", humanoid)
	local anim = Instance.new("Animation")
	anim.AnimationId = WALK_ANIM
	local track = (animator :: Animator):LoadAnimation(anim)
	track.Looped = true
	humanoid.Running:Connect(function(speed)
		if speed > 0.5 then
			if not track.IsPlaying then
				track:Play(0.2)
			end
			track:AdjustSpeed(speed / 12)
		elseif track.IsPlaying then
			track:Stop(0.2)
		end
	end)
	return model
end

function NpcService.wander(model: Model, waypoints: { Vector3 }, untilTime: number?)
	local humanoid = model:FindFirstChildOfClass("Humanoid") :: Humanoid?
	if not humanoid then
		return
	end
	task.spawn(function()
		while model.Parent and humanoid.Health > 0 and (alive or untilTime) do
			if untilTime and os.clock() > untilTime then
				break
			end
			local target = waypoints[rng:NextInteger(1, #waypoints)]
			local hrp = model:FindFirstChild("HumanoidRootPart") :: BasePart?
			if hrp and (target - hrp.Position).Magnitude > 160 then
				-- выбираем точки поближе, чтобы не пересекать весь город
				for _ = 1, 6 do
					local t = waypoints[rng:NextInteger(1, #waypoints)]
					if (t - hrp.Position).Magnitude < 160 then
						target = t
						break
					end
				end
			end
			humanoid:MoveTo(target + Vector3.new(rng:NextNumber(-2, 2), 0, rng:NextNumber(-2, 2)))
			local done = false
			local conn = humanoid.MoveToFinished:Connect(function()
				done = true
			end)
			local t0 = os.clock()
			while not done and os.clock() - t0 < 12 and model.Parent do
				task.wait(0.25)
			end
			conn:Disconnect()
			task.wait(rng:NextNumber(0, 2.5))
		end
	end)
end

function NpcService.start(waypoints: { Vector3 })
	NpcService.clear()
	alive = true
	for i = 1, Config.NPC_COUNT do
		local p = waypoints[rng:NextInteger(1, #waypoints)]
		local npc = NpcService.spawnCivilian(CFrame.new(p + Vector3.new(0, 3, 0)))
		if npc then
			NpcService.wander(npc, waypoints)
		end
		if i % 4 == 0 then
			task.wait()
		end
	end
end

function NpcService.clear()
	alive = false
	if folder then
		folder:ClearAllChildren()
	end
end

function NpcService.all(): { Model }
	return ensureFolder():GetChildren() :: any
end

return NpcService
