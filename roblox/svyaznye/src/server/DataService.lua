-- Сохранение прогресса (DataStore): монеты, опыт, покупки, экипировка, статистика.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)

local DataService = {}

local store = nil
do
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore(Config.DATASTORE_NAME)
	end)
	if ok then
		store = result
	else
		warn("[Data] DataStore недоступен:", result)
	end
end

local profiles: { [Player]: any } = {}
local canSave: { [Player]: boolean } = {}
local loadedSignal = Instance.new("BindableEvent")

local function defaults()
	return {
		coins = 0,
		xp = 0,
		owned = {
			Gadgets = { dash = true, searchlight = true },
			Trails = { none = true },
			Tags = { default = true },
		},
		equipped = {
			courierGadget = "dash",
			patrolGadget = "searchlight",
			trail = "none",
			tag = "default",
		},
		stats = { rounds = 0, wins = 0, deliveries = 0, catches = 0, rescues = 0 },
		receipts = {},
	}
end

-- Дополняет сохранённые данные недостающими полями (после обновлений игры)
local function reconcile(data, template)
	for k, v in pairs(template) do
		if data[k] == nil then
			data[k] = v
		elseif type(v) == "table" and type(data[k]) == "table" then
			reconcile(data[k], v)
		end
	end
	return data
end

local function key(player: Player)
	return "p_" .. player.UserId
end

function DataService.level(xp: number): number
	return math.floor(xp / Config.XP_PER_LEVEL) + 1
end

local function publish(player: Player)
	local p = profiles[player]
	if not p then
		return
	end
	player:SetAttribute("Coins", p.coins)
	player:SetAttribute("XP", p.xp)
	player:SetAttribute("Level", DataService.level(p.xp))
end

function DataService.load(player: Player)
	local data = nil
	local ok = false
	if store then
		for attempt = 1, 3 do
			ok = pcall(function()
				data = store:GetAsync(key(player))
			end)
			if ok then
				break
			end
			task.wait(attempt)
		end
	end
	if not player.Parent then
		return
	end
	if type(data) ~= "table" then
		data = defaults()
	else
		data = reconcile(data, defaults())
	end
	profiles[player] = data
	-- Если загрузка не удалась, не перезаписываем сохранение пустыми данными
	canSave[player] = ok and store ~= nil
	if not canSave[player] then
		player:SetAttribute("NoSave", true)
	end
	publish(player)
	player:SetAttribute("Loaded", true)
	loadedSignal:Fire(player)
end

function DataService.get(player: Player)
	return profiles[player]
end

function DataService.waitFor(player: Player, timeout: number?)
	local started = os.clock()
	while player.Parent and not profiles[player] and os.clock() - started < (timeout or 15) do
		task.wait(0.1)
	end
	return profiles[player]
end

function DataService.save(player: Player)
	local p = profiles[player]
	if not p or not canSave[player] or not store then
		return true
	end
	local ok, err = false, nil
	for attempt = 1, 3 do
		ok, err = pcall(function()
			store:UpdateAsync(key(player), function()
				return p
			end)
		end)
		if ok then
			break
		end
		task.wait(attempt)
	end
	if not ok then
		warn("[Data] не удалось сохранить", player.Name, err)
	end
	return ok
end

function DataService.addCoins(player: Player, amount: number)
	local p = profiles[player]
	if not p then
		return
	end
	p.coins += amount
	if amount > 0 then
		p.xp += amount
	end
	publish(player)
end

function DataService.spend(player: Player, amount: number): boolean
	local p = profiles[player]
	if not p or p.coins < amount then
		return false
	end
	p.coins -= amount
	publish(player)
	return true
end

function DataService.addStat(player: Player, stat: string, n: number?)
	local p = profiles[player]
	if p then
		p.stats[stat] = (p.stats[stat] or 0) + (n or 1)
	end
end

function DataService.start()
	Players.PlayerAdded:Connect(function(player)
		DataService.load(player)
	end)
	for _, player in Players:GetPlayers() do
		task.spawn(DataService.load, player)
	end
	Players.PlayerRemoving:Connect(function(player)
		DataService.save(player)
		profiles[player] = nil
		canSave[player] = nil
	end)
	task.spawn(function()
		while true do
			task.wait(Config.AUTOSAVE_EVERY)
			for _, player in Players:GetPlayers() do
				task.spawn(DataService.save, player)
			end
		end
	end)
	game:BindToClose(function()
		if RunService:IsStudio() and not store then
			return
		end
		local pending = 0
		for _, player in Players:GetPlayers() do
			pending += 1
			task.spawn(function()
				DataService.save(player)
				pending -= 1
			end)
		end
		local t = os.clock()
		while pending > 0 and os.clock() - t < 25 do
			task.wait(0.2)
		end
	end)
end

DataService.Loaded = loadedSignal.Event

return DataService
