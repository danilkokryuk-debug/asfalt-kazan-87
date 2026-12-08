-- Внешность персонажей. В раунде курьеры и прохожие одеты одинаково («гражданские»),
-- чтобы курьер мог затеряться в толпе. Патруль — в синей форме.
local PhysicsService = game:GetService("PhysicsService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Items = require(ReplicatedStorage.Shared.Items)

local Avatar = {}

local SKIN = {
	Color3.fromRGB(255, 220, 190),
	Color3.fromRGB(234, 184, 146),
	Color3.fromRGB(198, 140, 100),
	Color3.fromRGB(140, 95, 65),
	Color3.fromRGB(95, 65, 45),
}
local SHIRTS = {
	Color3.fromRGB(200, 60, 60),
	Color3.fromRGB(60, 110, 200),
	Color3.fromRGB(240, 240, 240),
	Color3.fromRGB(40, 40, 45),
	Color3.fromRGB(90, 160, 90),
	Color3.fromRGB(230, 180, 50),
	Color3.fromRGB(150, 90, 170),
	Color3.fromRGB(240, 130, 60),
}
local PANTS = {
	Color3.fromRGB(40, 55, 90),
	Color3.fromRGB(30, 30, 30),
	Color3.fromRGB(110, 100, 85),
	Color3.fromRGB(80, 80, 85),
	Color3.fromRGB(60, 80, 120),
}
local rng = Random.new()

local function pick(list)
	return list[rng:NextInteger(1, #list)]
end

function Avatar.civilianDescription(): HumanoidDescription
	local d = Instance.new("HumanoidDescription")
	local skin, shirt, pants = pick(SKIN), pick(SHIRTS), pick(PANTS)
	d.HeadColor = skin
	d.TorsoColor = shirt
	d.LeftArmColor = rng:NextNumber() < 0.5 and shirt or skin
	d.RightArmColor = d.LeftArmColor
	d.LeftLegColor = pants
	d.RightLegColor = pants
	return d
end

function Avatar.patrolDescription(): HumanoidDescription
	local d = Instance.new("HumanoidDescription")
	local skin = pick(SKIN)
	local navy = Color3.fromRGB(25, 45, 100)
	d.HeadColor = skin
	d.TorsoColor = navy
	d.LeftArmColor = navy
	d.RightArmColor = navy
	d.LeftLegColor = Color3.fromRGB(20, 25, 40)
	d.RightLegColor = Color3.fromRGB(20, 25, 40)
	return d
end

function Avatar.setupCollisionGroups()
	for _, g in { "Patrol", "Barrier" } do
		pcall(function()
			PhysicsService:RegisterCollisionGroup(g)
		end)
	end
	PhysicsService:CollisionGroupSetCollidable("Barrier", "Patrol", false)
end

local function setGroup(model: Model, group: string)
	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") then
			d.CollisionGroup = group
		end
	end
end

local function torso(character: Model): BasePart?
	return (character:FindFirstChild("UpperTorso") or character:FindFirstChild("Torso")) :: BasePart?
end

local function weld(a: BasePart, b: BasePart)
	local w = Instance.new("WeldConstraint")
	w.Part0 = a
	w.Part1 = b
	w.Parent = b
end

-- Коробка-рюкзак: по ней патруль может опознать курьера с посылкой
function Avatar.addPackageBox(character: Model)
	local t = torso(character)
	if not t or character:FindFirstChild("PackageBox") then
		return
	end
	local box = Instance.new("Part")
	box.Name = "PackageBox"
	box.Size = Vector3.new(1.8, 1.8, 1.2)
	box.Color = Color3.fromRGB(190, 140, 80)
	box.Material = Enum.Material.Cardboard
	box.CanCollide = false
	box.Massless = true
	box.CFrame = t.CFrame * CFrame.new(0, 0.1, 1.15)
	box.Transparency = 1
	box.Parent = character
	weld(t, box)
end

function Avatar.setCarrying(character: Model?, carrying: boolean, hidden: boolean?)
	if not character then
		return
	end
	local box = character:FindFirstChild("PackageBox") :: BasePart?
	if box then
		box.Transparency = (carrying and not hidden) and 0 or 1
	end
end

local function addCap(character: Model)
	local head = character:FindFirstChild("Head") :: BasePart?
	if not head then
		return
	end
	local cap = Instance.new("Part")
	cap.Name = "PatrolCap"
	cap.Size = Vector3.new(1.4, 0.45, 1.5)
	cap.Color = Color3.fromRGB(25, 45, 100)
	cap.CanCollide = false
	cap.Massless = true
	cap.CFrame = head.CFrame * CFrame.new(0, 0.62, -0.1)
	cap.Parent = character
	weld(head, cap)
	local badge = Instance.new("Part")
	badge.Size = Vector3.new(0.3, 0.3, 0.05)
	badge.Color = Color3.fromRGB(255, 200, 50)
	badge.Material = Enum.Material.Neon
	badge.CanCollide = false
	badge.Massless = true
	badge.CFrame = cap.CFrame * CFrame.new(0, 0, -0.76)
	badge.Parent = character
	weld(cap, badge)
end

function Avatar.addTag(player: Player, character: Model, tagId: string)
	local head = character:WaitForChild("Head", 5) :: BasePart?
	if not head then
		return
	end
	local old = head:FindFirstChild("Tag")
	if old then
		old:Destroy()
	end
	local tag = Items.get("Tags", tagId) or Items.Tags.default
	local gui = Instance.new("BillboardGui")
	gui.Name = "Tag"
	gui.Size = UDim2.fromOffset(200, 26)
	gui.StudsOffset = Vector3.new(0, 2.4, 0)
	gui.MaxDistance = 90
	gui.Parent = head
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = player.DisplayName
	label.TextColor3 = tag.color
	label.TextStrokeTransparency = 0.4
	label.Font = Enum.Font.GothamBold
	label.TextScaled = true
	label.Parent = gui
	gui:SetAttribute("UserId", player.UserId)
end

function Avatar.addTrail(character: Model, trailId: string)
	local item = Items.get("Trails", trailId)
	local hrp = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not item or not item.color or not hrp then
		return
	end
	local a0 = Instance.new("Attachment")
	a0.Position = Vector3.new(0, 1, 0)
	a0.Parent = hrp
	local a1 = Instance.new("Attachment")
	a1.Position = Vector3.new(0, -1, 0)
	a1.Parent = hrp
	local t = Instance.new("Trail")
	t.Name = "CosmeticTrail"
	t.Attachment0 = a0
	t.Attachment1 = a1
	t.Lifetime = 0.6
	t.LightEmission = 0.6
	t.Color = ColorSequence.new(item.color, item.color2 or item.color)
	t.Transparency = NumberSequence.new(0.2, 1)
	t.Parent = hrp
end

-- Готовит персонажа после появления под конкретную роль
function Avatar.prepare(player: Player, character: Model, role: string, profile)
	local humanoid = character:WaitForChild("Humanoid", 5) :: Humanoid?
	if not humanoid then
		return
	end
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	local equipped = profile and profile.equipped or { tag = "default", trail = "none" }
	Avatar.addTag(player, character, equipped.tag)
	if role == "Lobby" then
		Avatar.addTrail(character, equipped.trail)
		setGroup(character, "Default")
	elseif role == "Courier" then
		Avatar.addPackageBox(character)
		setGroup(character, "Default")
	elseif role == "Patrol" then
		addCap(character)
		setGroup(character, "Patrol")
	end
end

function Avatar.respawn(player: Player, role: string)
	if not player.Parent then
		return
	end
	local ok, err = pcall(function()
		if role == "Courier" then
			player:LoadCharacterWithHumanoidDescription(Avatar.civilianDescription())
		elseif role == "Patrol" then
			player:LoadCharacterWithHumanoidDescription(Avatar.patrolDescription())
		else
			player:LoadCharacter()
		end
	end)
	if not ok then
		warn("[Avatar] respawn", player.Name, err)
		pcall(function()
			player:LoadCharacter()
		end)
	end
end

Avatar.SKIN = SKIN

return Avatar
