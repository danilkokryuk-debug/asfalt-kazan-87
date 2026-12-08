-- Магазин: покупка и экипировка за игровые монеты, покупки за Robux (монеты и VIP).
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Items = require(ReplicatedStorage.Shared.Items)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Avatar = require(script.Parent.Avatar)
local DataService = require(script.Parent.DataService)
local State = require(script.Parent.State)

local ShopService = {}

local CATEGORIES = { Gadgets = true, Trails = true, Tags = true }

function ShopService.isVip(player: Player): boolean
	return player:GetAttribute("VIP") == true
end

local function productList()
	local out = {}
	for id, amount in pairs(Config.PRODUCTS) do
		table.insert(out, { id = id, amount = amount })
	end
	table.sort(out, function(a, b)
		return a.amount < b.amount
	end)
	return out
end

local function snapshot(player: Player)
	local p = DataService.get(player)
	if not p then
		return nil
	end
	return {
		coins = p.coins,
		xp = p.xp,
		level = DataService.level(p.xp),
		owned = p.owned,
		equipped = p.equipped,
		stats = p.stats,
		vip = ShopService.isVip(player),
		products = productList(),
		vipPass = Config.GAMEPASS_VIP,
		noSave = player:GetAttribute("NoSave") == true,
	}
end

local function refreshLooks(player: Player)
	local char = player.Character
	local p = DataService.get(player)
	if not char or not p then
		return
	end
	Avatar.addTag(player, char, p.equipped.tag)
	if State.role(player) == "Lobby" then
		local hrp = char:FindFirstChild("HumanoidRootPart")
		if hrp then
			for _, d in hrp:GetChildren() do
				if d:IsA("Trail") or d:IsA("Attachment") then
					d:Destroy()
				end
			end
		end
		Avatar.addTrail(char, p.equipped.trail)
	end
end

local function equip(player: Player, category: string, id: string): boolean
	local p = DataService.get(player)
	local item = Items.get(category, id)
	if not p or not item or not p.owned[category][id] then
		return false
	end
	if category == "Gadgets" then
		-- менять гаджет можно только между раундами
		if State.role(player) ~= "Lobby" then
			return false
		end
		if item.role == "Courier" then
			p.equipped.courierGadget = id
		else
			p.equipped.patrolGadget = id
		end
	elseif category == "Trails" then
		p.equipped.trail = id
	else
		p.equipped.tag = id
	end
	refreshLooks(player)
	return true
end

local function buy(player: Player, category: string, id: string)
	local p = DataService.get(player)
	local item = Items.get(category, id)
	if not p or not item then
		return false, "error"
	end
	if p.owned[category][id] then
		return false, "owned"
	end
	if not DataService.spend(player, item.price) then
		return false, "noCoins"
	end
	p.owned[category][id] = true
	equip(player, category, id)
	task.spawn(DataService.save, player)
	return true, "bought"
end

local function onRequest(player: Player, action: string, category: any, id: any)
	if action == "profile" then
		return snapshot(player)
	end
	if type(category) ~= "string" or type(id) ~= "string" or not CATEGORIES[category] then
		return { ok = false, reason = "error" }
	end
	if action == "buy" then
		local ok, reason = buy(player, category, id)
		return { ok = ok, reason = reason, profile = snapshot(player) }
	elseif action == "equip" then
		local ok = equip(player, category, id)
		return { ok = ok, reason = ok and "equipped" or "cantEquip", profile = snapshot(player) }
	end
	return { ok = false, reason = "error" }
end

------------------------------------------------------------------ Robux

local function checkVip(player: Player)
	if Config.GAMEPASS_VIP == 0 then
		return
	end
	local ok, owns = pcall(function()
		return MarketplaceService:UserOwnsGamePassAsync(player.UserId, Config.GAMEPASS_VIP)
	end)
	if ok and owns then
		player:SetAttribute("VIP", true)
	end
end

local function processReceipt(info)
	local player = Players:GetPlayerByUserId(info.PlayerId)
	if not player then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	local profile = DataService.waitFor(player, 10)
	if not profile then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	local amount = Config.PRODUCTS[info.ProductId]
	if not amount then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	local rid = tostring(info.PurchaseId)
	if profile.receipts[rid] then
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
	profile.receipts[rid] = true
	-- храним только последние ~50 чеков
	local count = 0
	for _ in pairs(profile.receipts) do
		count += 1
	end
	if count > 50 then
		for k in pairs(profile.receipts) do
			if k ~= rid then
				profile.receipts[k] = nil
				break
			end
		end
	end
	DataService.addCoins(player, amount)
	if not DataService.save(player) then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	State.notify(player, "purchaseCoins", { amount }, "good")
	return Enum.ProductPurchaseDecision.PurchaseGranted
end

function ShopService.start()
	Remotes.Request.OnServerInvoke = onRequest
	MarketplaceService.ProcessReceipt = processReceipt
	MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player, passId, purchased)
		if purchased and passId == Config.GAMEPASS_VIP then
			player:SetAttribute("VIP", true)
			State.notify(player, "vipThanks", {}, "good")
		end
	end)
	Players.PlayerAdded:Connect(checkVip)
	for _, p in Players:GetPlayers() do
		task.spawn(checkVip, p)
	end
end

return ShopService
