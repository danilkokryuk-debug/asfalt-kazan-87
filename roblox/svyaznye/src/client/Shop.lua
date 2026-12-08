-- Окно магазина и профиля.
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Items = require(ReplicatedStorage.Shared.Items)
local ProfileStore = require(script.Parent.ProfileStore)
local Ui = require(script.Parent.Ui)

local L = Ui.L
local C = Ui.colors
local player = Players.LocalPlayer

local Shop = {}
local toast: (string, string?) -> () = function(_text: string, _kind: string?) end

local gui = Ui.screen("Shop", 5)
local win = Ui.new("Frame", {
	Parent = gui,
	AnchorPoint = Vector2.new(0.5, 0.5),
	Position = UDim2.fromScale(0.5, 0.5),
	Size = UDim2.new(0.9, 0, 0.8, 0),
	BackgroundColor3 = C.bg,
	Visible = false,
}, { Ui.corner(18), Ui.stroke(C.accent, 2) })
Ui.new("UISizeConstraint", { Parent = win, MaxSize = Vector2.new(620, 470) })

local tabsBar = Ui.new("Frame", {
	Parent = win,
	Position = UDim2.fromOffset(12, 12),
	Size = UDim2.new(1, -70, 0, 40),
	BackgroundTransparency = 1,
}, { Ui.list(Enum.FillDirection.Horizontal, 6, Enum.HorizontalAlignment.Left) })
Ui.button({
	Parent = win,
	AnchorPoint = Vector2.new(1, 0),
	Position = UDim2.new(1, -12, 0, 12),
	Size = UDim2.fromOffset(40, 40),
	Text = "✕",
	BackgroundColor3 = C.bad,
}, function()
	win.Visible = false
end)
local coinsLabel = Ui.label({
	Parent = win,
	Position = UDim2.new(0, 12, 0, 58),
	Size = UDim2.new(1, -24, 0, 24),
	TextColor3 = C.accent,
	TextXAlignment = Enum.TextXAlignment.Left,
	MaxText = 20,
})
local content = Ui.new("ScrollingFrame", {
	Parent = win,
	Position = UDim2.fromOffset(12, 88),
	Size = UDim2.new(1, -24, 1, -100),
	BackgroundTransparency = 1,
	ScrollBarThickness = 6,
	AutomaticCanvasSize = Enum.AutomaticSize.Y,
	CanvasSize = UDim2.new(),
	BorderSizePixel = 0,
}, {
	(function()
		local l = Ui.list(Enum.FillDirection.Vertical, 8)
		l.VerticalAlignment = Enum.VerticalAlignment.Top
		return l
	end)(),
})

local currentTab = "Gadgets"
local tabButtons = {}
local TABS = { "Gadgets", "Trails", "Tags", "Coins", "Profile" }

local function clear()
	for _, c in content:GetChildren() do
		if c:IsA("GuiObject") then
			c:Destroy()
		end
	end
end

local function row(order: number, height: number?)
	return Ui.new("Frame", {
		Parent = content,
		LayoutOrder = order,
		Size = UDim2.new(1, -8, 0, height or 64),
		BackgroundColor3 = C.panel,
	}, { Ui.corner(12) })
end

local function itemName(category: string, id: string): string
	if category == "Gadgets" then
		return L("gadget_" .. id)
	elseif category == "Trails" then
		return L("trail_" .. id)
	end
	return L("tag_" .. id)
end

local function isEquipped(p, category: string, id: string, item)
	if category == "Gadgets" then
		return (item.role == "Courier" and p.equipped.courierGadget == id)
			or (item.role == "Patrol" and p.equipped.patrolGadget == id)
	elseif category == "Trails" then
		return p.equipped.trail == id
	end
	return p.equipped.tag == id
end

local render

local function itemRow(p, category: string, id: string, item, order: number)
	local r = row(order)
	local swatch = item.color
	if swatch then
		Ui.new("Frame", {
			Parent = r,
			Position = UDim2.fromOffset(12, 16),
			Size = UDim2.fromOffset(32, 32),
			BackgroundColor3 = swatch,
		}, { Ui.corner(16) })
	end
	local x = swatch and 56 or 12
	Ui.label({
		Parent = r,
		Position = UDim2.fromOffset(x, 8),
		Size = UDim2.new(1, -x - 150, 0, 24),
		Text = itemName(category, id),
		TextXAlignment = Enum.TextXAlignment.Left,
		MaxText = 19,
	})
	local desc = ""
	if category == "Gadgets" then
		desc = L(item.role == "Courier" and "forCourier" or "forPatrol")
			.. " · "
			.. L("gadget_" .. id .. "_desc")
			.. " · "
			.. L("cooldown", { item.cooldown })
	end
	Ui.label({
		Parent = r,
		Position = UDim2.fromOffset(x, 34),
		Size = UDim2.new(1, -x - 150, 0, 20),
		Text = desc,
		TextColor3 = C.dim,
		Font = Enum.Font.Gotham,
		TextXAlignment = Enum.TextXAlignment.Left,
		MaxText = 13,
	})
	local owned = p.owned[category][id]
	local equipped = owned and isEquipped(p, category, id, item)
	local text, color
	if equipped then
		text, color = L("equipped"), C.panel2
	elseif owned then
		text, color = L("equip"), C.courier
	else
		text, color = L("buy", { item.price == 0 and L("free") or ("🪙" .. item.price) }), C.accent
	end
	Ui.button({
		Parent = r,
		AnchorPoint = Vector2.new(1, 0.5),
		Position = UDim2.new(1, -10, 0.5, 0),
		Size = UDim2.fromOffset(130, 42),
		Text = text,
		BackgroundColor3 = color,
		TextColor3 = C.bg,
		AutoButtonColor = not equipped,
		MaxText = 16,
	}, function()
		if equipped then
			return
		end
		local result = ProfileStore.request(owned and "equip" or "buy", category, id)
		if result.reason and result.reason ~= "equipped" then
			toast(L(result.reason), result.ok and "good" or "bad")
		end
		render()
	end)
end

local function renderItems(p, category: string)
	local order = 0
	if category == "Trails" then
		order += 1
		Ui.label({
			Parent = content,
			LayoutOrder = order,
			Size = UDim2.new(1, -8, 0, 22),
			Text = L("trailsNote"),
			TextColor3 = C.dim,
			Font = Enum.Font.Gotham,
			MaxText = 14,
		})
	end
	local list = Items.sorted(category)
	if category == "Gadgets" then
		table.sort(list, function(a, b)
			if a.item.role ~= b.item.role then
				return a.item.role == "Courier"
			end
			return a.item.order < b.item.order
		end)
	end
	for _, e in list do
		order += 1
		itemRow(p, category, e.id, e.item, order)
	end
end

local function renderCoins(p)
	local order = 0
	order += 1
	local r = row(order)
	local vipText = p.vip and L("vipOwned") or L("vipBuy")
	Ui.button({
		Parent = r,
		Position = UDim2.fromOffset(10, 10),
		Size = UDim2.new(1, -20, 1, -20),
		Text = "⭐ " .. vipText,
		BackgroundColor3 = p.vip and C.panel2 or C.accent,
		TextColor3 = C.bg,
	}, function()
		if p.vip then
			return
		end
		if p.vipPass and p.vipPass ~= 0 then
			MarketplaceService:PromptGamePassPurchase(player, p.vipPass)
		else
			toast(L("noProducts"), "info")
		end
	end)
	local any = false
	for _, prod in p.products or {} do
		any = true
		order += 1
		local rr = row(order)
		Ui.button({
			Parent = rr,
			Position = UDim2.fromOffset(10, 10),
			Size = UDim2.new(1, -20, 1, -20),
			Text = "🪙 " .. L("coinsPack", { prod.amount }),
			BackgroundColor3 = C.courier,
			TextColor3 = C.bg,
		}, function()
			MarketplaceService:PromptProductPurchase(player, prod.id)
		end)
	end
	if not any then
		order += 1
		Ui.label({
			Parent = content,
			LayoutOrder = order,
			Size = UDim2.new(1, -8, 0, 30),
			Text = L("noProducts"),
			TextColor3 = C.dim,
			MaxText = 15,
		})
	end
end

local function renderProfile(p)
	local r = row(1, 70)
	Ui.label({
		Parent = r,
		Position = UDim2.fromOffset(12, 6),
		Size = UDim2.new(1, -24, 0, 30),
		Text = player.DisplayName .. "  ·  " .. L("level", { p.level }),
		MaxText = 24,
	})
	Ui.label({
		Parent = r,
		Position = UDim2.fromOffset(12, 40),
		Size = UDim2.new(1, -24, 0, 22),
		Text = ("XP %d / %d"):format(p.xp % Config.XP_PER_LEVEL, Config.XP_PER_LEVEL),
		TextColor3 = C.dim,
		MaxText = 15,
	})
	local stats = {
		{ "statRounds", p.stats.rounds },
		{ "statWins", p.stats.wins },
		{ "statDeliveries", p.stats.deliveries },
		{ "statCatches", p.stats.catches },
		{ "statRescues", p.stats.rescues },
	}
	for i, s in stats do
		local sr = row(1 + i, 40)
		Ui.label({
			Parent = sr,
			Position = UDim2.fromOffset(14, 0),
			Size = UDim2.new(0.7, 0, 1, 0),
			Text = L(s[1]),
			TextXAlignment = Enum.TextXAlignment.Left,
			TextColor3 = C.dim,
			MaxText = 17,
		})
		Ui.label({
			Parent = sr,
			AnchorPoint = Vector2.new(1, 0),
			Position = UDim2.new(1, -14, 0, 0),
			Size = UDim2.new(0.3, 0, 1, 0),
			Text = tostring(s[2] or 0),
			TextXAlignment = Enum.TextXAlignment.Right,
			MaxText = 19,
		})
	end
	if p.noSave then
		Ui.label({
			Parent = content,
			LayoutOrder = 20,
			Size = UDim2.new(1, -8, 0, 24),
			Text = L("noSave"),
			TextColor3 = C.bad,
			MaxText = 14,
		})
	end
end

render = function()
	local p = ProfileStore.data
	clear()
	for tab, b in tabButtons do
		b.BackgroundColor3 = tab == currentTab and C.accent or C.panel2
		b.TextColor3 = tab == currentTab and C.bg or C.text
	end
	if not p then
		return
	end
	coinsLabel.Text = "🪙 " .. p.coins .. "   ·   " .. L("level", { p.level })
	if currentTab == "Coins" then
		renderCoins(p)
	elseif currentTab == "Profile" then
		renderProfile(p)
	else
		renderItems(p, currentTab)
	end
end

for i, tab in TABS do
	tabButtons[tab] = Ui.button({
		Parent = tabsBar,
		LayoutOrder = i,
		Size = UDim2.new(1 / #TABS, -6, 1, 0),
		Text = L("tab" .. tab),
		MaxText = 15,
	}, function()
		currentTab = tab
		render()
	end)
end

function Shop.open(tab: string?)
	currentTab = tab or currentTab
	win.Visible = true
	Ui.pop(win)
	task.spawn(function()
		ProfileStore.refresh()
		render()
	end)
	render()
end

function Shop.setToast(fn)
	toast = fn
end

ProfileStore.Changed:Connect(function()
	if win.Visible then
		render()
	end
end)
player:GetAttributeChangedSignal("Role"):Connect(function()
	if player:GetAttribute("Role") ~= "Lobby" then
		win.Visible = false
	end
end)

return Shop
