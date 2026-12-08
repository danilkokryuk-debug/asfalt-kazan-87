-- Экранный интерфейс: таймер и фаза, роль и прогресс, кнопки действий,
-- панель лобби (голосование, «хочу в патруль»), уведомления и итоги раунда.
local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local Items = require(ReplicatedStorage.Shared.Items)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local ProfileStore = require(script.Parent.ProfileStore)
local Ui = require(script.Parent.Ui)

local L = Ui.L
local C = Ui.colors
local player = Players.LocalPlayer
local gameState = ReplicatedStorage:WaitForChild("GameState")

local Hud = {}
Hud.openShop = nil :: ((tab: string?) -> ())?

local gui = Ui.screen("Hud", 1)

------------------------------------------------------------------ верх

local top = Ui.new("Frame", {
	Parent = gui,
	AnchorPoint = Vector2.new(0.5, 0),
	Position = UDim2.new(0.5, 0, 0, 8),
	Size = UDim2.fromOffset(360, 74),
	BackgroundColor3 = C.bg,
	BackgroundTransparency = 0.2,
}, { Ui.corner(14), Ui.stroke() })
local phaseLabel = Ui.label({
	Parent = top,
	Position = UDim2.fromOffset(10, 6),
	Size = UDim2.new(1, -20, 0, 30),
	MaxText = 26,
	Font = Enum.Font.GothamBlack,
})
local subLabel = Ui.label({
	Parent = top,
	Position = UDim2.fromOffset(10, 40),
	Size = UDim2.new(1, -20, 0, 24),
	MaxText = 18,
	TextColor3 = C.dim,
})

local coinsBox = Ui.new("Frame", {
	Parent = gui,
	AnchorPoint = Vector2.new(1, 0),
	Position = UDim2.new(1, -12, 0, 8),
	Size = UDim2.fromOffset(170, 56),
	BackgroundColor3 = C.bg,
	BackgroundTransparency = 0.2,
}, { Ui.corner(12), Ui.stroke() })
local coinsLabel = Ui.label({
	Parent = coinsBox,
	Position = UDim2.fromOffset(10, 4),
	Size = UDim2.new(1, -20, 0, 28),
	TextColor3 = C.accent,
	TextXAlignment = Enum.TextXAlignment.Right,
	MaxText = 24,
})
local levelLabel = Ui.label({
	Parent = coinsBox,
	Position = UDim2.fromOffset(10, 32),
	Size = UDim2.new(1, -20, 0, 18),
	TextColor3 = C.dim,
	TextXAlignment = Enum.TextXAlignment.Right,
	MaxText = 15,
})

-- Подсказка по центру (задержан, ошибка патруля, цель)
local hint = Ui.label({
	Parent = gui,
	AnchorPoint = Vector2.new(0.5, 0),
	Position = UDim2.new(0.5, 0, 0, 92),
	Size = UDim2.fromOffset(560, 30),
	MaxText = 20,
	TextStrokeTransparency = 0.3,
})

------------------------------------------------------------------ уведомления

local toasts = Ui.new("Frame", {
	Parent = gui,
	AnchorPoint = Vector2.new(0, 0),
	Position = UDim2.new(0, 12, 0, 140),
	Size = UDim2.fromOffset(330, 300),
	BackgroundTransparency = 1,
}, {
	(function()
		local l = Ui.list(Enum.FillDirection.Vertical, 6, Enum.HorizontalAlignment.Left)
		l.VerticalAlignment = Enum.VerticalAlignment.Top
		return l
	end)(),
})
local toastN = 0

function Hud.toast(text: string, kind: string?)
	toastN += 1
	local color = kind == "good" and C.good or kind == "bad" and C.bad or C.accent
	local f = Ui.new("Frame", {
		Parent = toasts,
		LayoutOrder = -toastN,
		Size = UDim2.fromOffset(330, 40),
		BackgroundColor3 = C.bg,
		BackgroundTransparency = 0.15,
	}, { Ui.corner(10) })
	Ui.new("Frame", {
		Parent = f,
		Size = UDim2.new(0, 5, 1, 0),
		BackgroundColor3 = color,
		BorderSizePixel = 0,
	}, { Ui.corner(3) })
	Ui.label({
		Parent = f,
		Position = UDim2.fromOffset(14, 4),
		Size = UDim2.new(1, -20, 1, -8),
		Text = text,
		TextXAlignment = Enum.TextXAlignment.Left,
		Font = Enum.Font.GothamMedium,
		MaxText = 16,
	})
	Ui.pop(f)
	local children = toasts:GetChildren()
	local frames = {}
	for _, c in children do
		if c:IsA("Frame") then
			table.insert(frames, c)
		end
	end
	if #frames > 6 then
		table.sort(frames, function(a, b)
			return a.LayoutOrder > b.LayoutOrder
		end)
		frames[1]:Destroy()
	end
	task.delay(5, function()
		if f.Parent then
			TweenService:Create(f, TweenInfo.new(0.4), { BackgroundTransparency = 1 }):Play()
			task.wait(0.4)
			f:Destroy()
		end
	end)
end

------------------------------------------------------------------ кнопки действий

local actions = Ui.new("Frame", {
	Parent = gui,
	AnchorPoint = Vector2.new(1, 1),
	Position = UDim2.new(1, -16, 1, -110),
	Size = UDim2.fromOffset(240, 110),
	BackgroundTransparency = 1,
	Visible = false,
}, { Ui.list(Enum.FillDirection.Horizontal, 12, Enum.HorizontalAlignment.Right) })

local function roundButton(name: string, color: Color3, onClick: () -> ())
	local b = Ui.button({
		Parent = actions,
		Name = name,
		Size = UDim2.fromOffset(104, 104),
		Text = "",
		BackgroundColor3 = color,
		TextColor3 = Color3.new(1, 1, 1),
		MaxText = 18,
		TextWrapped = true,
	}, onClick)
	b:FindFirstChildOfClass("UICorner").CornerRadius = UDim.new(1, 0)
	local cd = Ui.new("Frame", {
		Parent = b,
		Name = "Cooldown",
		AnchorPoint = Vector2.new(0, 1),
		Position = UDim2.fromScale(0, 1),
		Size = UDim2.fromScale(1, 0),
		BackgroundColor3 = Color3.new(0, 0, 0),
		BackgroundTransparency = 0.45,
		ZIndex = 2,
	}, { Ui.corner(52) })
	local cdText = Ui.label({
		Parent = b,
		Name = "CdText",
		Size = UDim2.fromScale(1, 1),
		ZIndex = 3,
		Text = "",
		MaxText = 28,
		Font = Enum.Font.GothamBlack,
	})
	return b, cd, cdText
end

local function doGadget()
	Remotes.Action:FireServer("gadget")
end
local function doAction()
	if player:GetAttribute("Role") == "Patrol" then
		Remotes.Action:FireServer("catch")
	else
		Remotes.Action:FireServer("handoff")
	end
end

local gadgetBtn, gadgetCd, gadgetCdText = roundButton("Gadget", Color3.fromRGB(150, 90, 220), doGadget)
local actionBtn = roundButton("Action", C.bad, doAction)
local gadgetReadyAt = 0
local gadgetTotal = 1

Remotes.GadgetUsed.OnClientEvent:Connect(function(_id, endsAt)
	gadgetReadyAt = endsAt
	gadgetTotal = math.max(1, endsAt - workspace:GetServerTimeNow())
end)

ContextActionService:BindAction("SvGadget", function(_, state)
	if state == Enum.UserInputState.Begin and actions.Visible then
		doGadget()
	end
	return Enum.ContextActionResult.Pass
end, false, Enum.KeyCode.Q, Enum.KeyCode.ButtonY)
ContextActionService:BindAction("SvAction", function(_, state)
	if state == Enum.UserInputState.Begin and actions.Visible then
		doAction()
	end
	return Enum.ContextActionResult.Pass
end, false, Enum.KeyCode.E, Enum.KeyCode.ButtonR2)

------------------------------------------------------------------ лобби

local lobby = Ui.new("Frame", {
	Parent = gui,
	AnchorPoint = Vector2.new(0.5, 1),
	Position = UDim2.new(0.5, 0, 1, -16),
	Size = UDim2.fromOffset(520, 150),
	BackgroundColor3 = C.bg,
	BackgroundTransparency = 0.15,
}, { Ui.corner(16), Ui.stroke(), Ui.padding(10) })
Ui.label({
	Parent = lobby,
	Size = UDim2.new(1, 0, 0, 24),
	Text = L("vote"),
	TextColor3 = C.dim,
	MaxText = 18,
})
local voteRow = Ui.new("Frame", {
	Parent = lobby,
	Position = UDim2.fromOffset(0, 30),
	Size = UDim2.new(1, 0, 0, 48),
	BackgroundTransparency = 1,
}, { Ui.list(Enum.FillDirection.Horizontal, 10) })
local voteButtons = {}
local myVote = nil
for i, cond in { "Day", "Night", "Fog" } do
	local b = Ui.button({
		Parent = voteRow,
		LayoutOrder = i,
		Size = UDim2.new(1 / 3, -7, 1, 0),
		Text = L("cond" .. cond),
	}, function()
		myVote = cond
		Remotes.Action:FireServer("vote", cond)
	end)
	voteButtons[cond] = b
end
local bottomRow = Ui.new("Frame", {
	Parent = lobby,
	Position = UDim2.fromOffset(0, 86),
	Size = UDim2.new(1, 0, 0, 44),
	BackgroundTransparency = 1,
}, { Ui.list(Enum.FillDirection.Horizontal, 10) })
local volunteer = false
local volunteerBtn
volunteerBtn = Ui.button({
	Parent = bottomRow,
	LayoutOrder = 1,
	Size = UDim2.new(0.44, 0, 1, 0),
	Text = L("volunteerOff"),
	BackgroundColor3 = Color3.fromRGB(35, 55, 100),
}, function()
	volunteer = not volunteer
	Remotes.Action:FireServer("volunteer", volunteer)
	volunteerBtn.Text = L(volunteer and "volunteerOn" or "volunteerOff")
	volunteerBtn.BackgroundColor3 = volunteer and C.patrol or Color3.fromRGB(35, 55, 100)
end)
Ui.button({
	Parent = bottomRow,
	LayoutOrder = 2,
	Size = UDim2.new(0.28, 0, 1, 0),
	Text = L("shop"),
	BackgroundColor3 = C.accent,
	TextColor3 = C.bg,
}, function()
	if Hud.openShop then
		Hud.openShop("Gadgets")
	end
end)
Ui.button({
	Parent = bottomRow,
	LayoutOrder = 3,
	Size = UDim2.new(0.28, -20, 1, 0),
	Text = L("profile"),
}, function()
	if Hud.openShop then
		Hud.openShop("Profile")
	end
end)

------------------------------------------------------------------ итоги

local summary = Ui.new("Frame", {
	Parent = gui,
	AnchorPoint = Vector2.new(0.5, 0.5),
	Position = UDim2.fromScale(0.5, 0.5),
	Size = UDim2.fromOffset(420, 380),
	BackgroundColor3 = C.bg,
	BackgroundTransparency = 0.05,
	Visible = false,
	ZIndex = 10,
}, { Ui.corner(18), Ui.stroke(C.accent, 2), Ui.padding(16) })
local summaryList = Ui.new("Frame", {
	Parent = summary,
	Size = UDim2.fromScale(1, 1),
	BackgroundTransparency = 1,
}, {
	(function()
		local l = Ui.list(Enum.FillDirection.Vertical, 4)
		l.VerticalAlignment = Enum.VerticalAlignment.Top
		return l
	end)(),
})

local function summaryLine(text: string, size: number, color: Color3?, order: number)
	Ui.label({
		Parent = summaryList,
		LayoutOrder = order,
		Size = UDim2.new(1, 0, 0, size),
		Text = text,
		TextColor3 = color or C.text,
		MaxText = size - 4,
		ZIndex = 11,
	})
end

Remotes.RoundSummary.OnClientEvent:Connect(function(s)
	for _, c in summaryList:GetChildren() do
		if c:IsA("TextLabel") then
			c:Destroy()
		end
	end
	local winColor = s.winner == "Couriers" and C.courier or C.patrol
	summaryLine(L(s.winner == "Couriers" and "winCouriers" or "winPatrol"), 44, winColor, 1)
	summaryLine(L(s.won and "youWon" or "youLost"), 26, s.won and C.good or C.dim, 2)
	summaryLine(L("deliveredOf", { s.delivered, s.goal }), 24, nil, 3)
	if s.topCourier then
		summaryLine(L("topCourier", { s.topCourier, s.topCourierN }), 22, C.courier, 4)
	end
	if s.topPatrol then
		summaryLine(L("topPatrol", { s.topPatrol, s.topPatrolN }), 22, C.patrol, 5)
	end
	for i, line in s.lines do
		summaryLine(L("line_" .. line[1]) .. ": +" .. line[2], 22, C.dim, 10 + i)
	end
	summaryLine(L("earned", { "+" .. s.total .. " 🪙" }), 34, C.accent, 50)
	summary.Visible = true
	Ui.pop(summary)
	task.delay(8, function()
		summary.Visible = false
	end)
end)

------------------------------------------------------------------ обновление

local function attr(name)
	return gameState:GetAttribute(name)
end

local function gadgetName(): string
	local p = ProfileStore.data
	if not p then
		return L("btnGadget")
	end
	local role = player:GetAttribute("Role")
	local id = role == "Patrol" and p.equipped.patrolGadget or p.equipped.courierGadget
	return Items.get("Gadgets", id) and L("gadget_" .. id) or L("btnGadget")
end

RunService.RenderStepped:Connect(function()
	local phase = attr("Phase") or "Waiting"
	local role = player:GetAttribute("Role") or "Lobby"
	local left = math.max(0, (attr("EndsAt") or 0) - workspace:GetServerTimeNow())

	if phase == "Waiting" then
		phaseLabel.Text = L("phaseWaiting", { attr("PlayersNeeded") or 1 })
	elseif phase == "Intermission" then
		phaseLabel.Text = L("phaseIntermission", { math.ceil(left) })
	elseif phase == "HeadStart" then
		phaseLabel.Text = L("phaseHeadStart", { math.ceil(left) })
	elseif phase == "Round" then
		phaseLabel.Text = Ui.formatTime(left)
	else
		phaseLabel.Text = L("phaseEnded")
	end
	phaseLabel.TextColor3 = (phase == "Round" and left < 30) and C.bad or C.text

	if role == "Lobby" then
		subLabel.Text = L("roleLobby")
		subLabel.TextColor3 = C.dim
	else
		local roleText = L(role == "Patrol" and "rolePatrol" or "roleCourier")
		subLabel.Text = roleText .. " · " .. L("progress", { attr("Delivered") or 0, attr("Goal") or 0 })
		subLabel.TextColor3 = role == "Patrol" and C.patrol or C.courier
	end

	coinsLabel.Text = "🪙 " .. tostring(player:GetAttribute("Coins") or 0)
	levelLabel.Text = L("level", { player:GetAttribute("Level") or 1 })
		.. (player:GetAttribute("VIP") and "  ·  VIP" or "")

	-- подсказка
	local stunned = (player:GetAttribute("StunnedUntil") or 0) > workspace:GetServerTimeNow()
	if player:GetAttribute("Jailed") then
		hint.Text = L("jailedHint")
		hint.TextColor3 = C.bad
	elseif stunned then
		hint.Text = L("stunnedHint")
		hint.TextColor3 = C.bad
	elseif phase == "HeadStart" and role ~= "Lobby" then
		hint.Text = L(role == "Patrol" and "patrolGoal" or "courierGoal")
		hint.TextColor3 = C.accent
	elseif attr("Solo") and role == "Courier" then
		hint.Text = L("solo")
		hint.TextColor3 = C.dim
	else
		hint.Text = ""
	end

	-- лобби
	-- зашедшие посреди раунда тоже видят лобби: магазин и профиль доступны всегда
	lobby.Visible = role == "Lobby" and phase ~= "Ended"
	if lobby.Visible then
		for cond, b in voteButtons do
			local n = attr("Votes" .. cond) or 0
			b.Text = L("cond" .. cond) .. "  ·  " .. n
			b.BackgroundColor3 = (myVote == cond) and C.accent or C.panel2
			b.TextColor3 = (myVote == cond) and C.bg or C.text
		end
	end
	if phase == "Ended" or phase == "Waiting" then
		myVote = nil
	end

	-- кнопки действий
	local inRound = (role == "Courier" or role == "Patrol") and (phase == "Round" or phase == "HeadStart")
	actions.Visible = inRound and not player:GetAttribute("Jailed")
	if actions.Visible then
		gadgetBtn.Text = gadgetName() .. "\n" .. L("keyHint", { "Q" })
		if role == "Patrol" then
			actionBtn.Text = L("btnCatch") .. "\n" .. L("keyHint", { "E" })
			actionBtn.BackgroundColor3 = C.bad
			actionBtn.Visible = true
		else
			actionBtn.Text = L("btnHandoff") .. "\n" .. L("keyHint", { "E" })
			actionBtn.BackgroundColor3 = C.courier
			actionBtn.Visible = player:GetAttribute("Carrying") == true
		end
		local cdLeft = gadgetReadyAt - workspace:GetServerTimeNow()
		if cdLeft > 0 then
			gadgetCd.Size = UDim2.fromScale(1, math.clamp(cdLeft / gadgetTotal, 0, 1))
			gadgetCdText.Text = tostring(math.ceil(cdLeft))
		else
			gadgetCd.Size = UDim2.fromScale(1, 0)
			gadgetCdText.Text = ""
		end
	end
end)

player:GetAttributeChangedSignal("Role"):Connect(function()
	gadgetReadyAt = 0
	if player:GetAttribute("Role") == "Lobby" then
		ProfileStore.refresh()
	end
end)

return Hud
