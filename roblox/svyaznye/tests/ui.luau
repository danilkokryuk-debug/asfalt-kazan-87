local roblox = require("@lune/roblox")
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local SRC = "src/"
local Instance = roblox.Instance

local handlers = {}
local function signal(name)
	return { Connect = function(_, f) if name then handlers[name] = handlers[name] or {}; table.insert(handlers[name], f) end return { Disconnect = function() end } end, Wait = function() end }
end
for _, cls in { "TextButton", "ImageButton" } do
	roblox.implementProperty(cls, "Activated", function() return signal() end)
end

roblox.implementProperty("BindableEvent", "Event", function() return signal() end)
roblox.implementMethod("BindableEvent", "Fire", function() end)
local game = Instance.new("DataModel")
local RS = game:GetService("ReplicatedStorage")
local gameState = Instance.new("Folder"); gameState.Name = "GameState"; gameState.Parent = RS
gameState:SetAttribute("Phase", "Intermission")

local playerGui = Instance.new("Folder"); playerGui.Name = "PlayerGui"
local player = {
	Name = "Tester", DisplayName = "Tester", UserId = 1,
	WaitForChild = function(_, n) if n == "PlayerGui" then return playerGui end end,
	GetAttribute = function(_, k) return ({ Role = "Lobby", Coins = 120, Level = 2 })[k] end,
	GetAttributeChangedSignal = function() return signal() end,
}

local remoteStub = setmetatable({}, { __index = function(t, k)
	local r = { OnClientEvent = signal(k), FireServer = function() end, InvokeServer = function()
		return { coins = 500, xp = 250, level = 2, owned = { Gadgets = { dash = true, searchlight = true }, Trails = { none = true }, Tags = { default = true } },
			equipped = { courierGadget = "dash", patrolGadget = "searchlight", trail = "none", tag = "default" },
			stats = { rounds = 3, wins = 1, deliveries = 4, catches = 0, rescues = 1 }, vip = false, products = { { id = 1, amount = 500 } }, vipPass = 0 }
	end }
	rawset(t, k, r); return r
end })

local services = {
	Players = { LocalPlayer = player, GetPlayers = function() return { player } end },
	LocalizationService = { RobloxLocaleId = "ru-ru" },
	TweenService = { Create = function() return { Play = function() end } end },
	RunService = { RenderStepped = signal("Render"), Heartbeat = signal("Heartbeat"), IsServer = function() return false end, IsStudio = function() return true end },
	ContextActionService = { BindAction = function() end },
	MarketplaceService = {},
	StarterGui = { SetCoreGuiEnabled = function() end },
	CollectionService = { GetTagged = function() return {} end },
}

-- пути для require: script.Parent.X и ReplicatedStorage.Shared.X
local function pathProxy(base)
	return setmetatable({ __path = base }, { __index = function(_, k)
		if k == "Parent" then return pathProxy(base) end
		return { __file = base .. k .. ".lua" }
	end })
end
local rsProxy = setmetatable({}, { __index = function(_, k)
	if k == "Shared" then return pathProxy(SRC .. "shared/") end
	if k == "WaitForChild" then return function(_, n) if n == "GameState" then return gameState end end end
	return RS[k]
end })
services.ReplicatedStorage = rsProxy

local cache = {}
local env
local function requireFile(tok)
	if cache[tok.__file] then return cache[tok.__file] end
	local src = fs.readFile(tok.__file)
	if tok.__file:find("Remotes.lua") then cache[tok.__file] = remoteStub return remoteStub end
	local scriptProxy = { Parent = pathProxy(tok.__file:match("^(.*/)")) }
	local fenv = { script = scriptProxy }
	for k, v in env do fenv[k] = v end
	local mod = luau.load(src, { debugName = tok.__file:match("[^/]+$"), environment = fenv })()
	cache[tok.__file] = mod
	return mod
end
env = {
	game = { GetService = function(_, n) return services[n] or game:GetService(n) end },
	workspace = { GetServerTimeNow = function() return os.clock() end },
	Instance = roblox.Instance, Vector3 = roblox.Vector3, Vector2 = roblox.Vector2, CFrame = roblox.CFrame,
	Color3 = roblox.Color3, Enum = roblox.Enum, UDim = roblox.UDim, UDim2 = roblox.UDim2,
	require = requireFile,
	TweenInfo = { new = function() return {} end },
	task = {
		spawn = function(f, ...) local co = coroutine.create(f); local ok, e = coroutine.resume(co, ...); if not ok then error(e) end end,
		delay = function() end,
		wait = function() coroutine.yield() end,
		defer = function() end,
	},
	io = io, typeof = typeof, pcall = pcall, print = print, warn = print, tostring = tostring, tonumber = tonumber,
	pairs = pairs, ipairs = ipairs, math = math, string = string, table = table, os = os, type = type,
	setmetatable = setmetatable, error = error, select = select,
}

local Main = { __file = SRC .. "client/Main.client.lua" }
requireFile(Main)
local Shop = cache[SRC .. "client/Shop.lua"]
for _, tab in { "Gadgets", "Trails", "Tags", "Coins", "Profile" } do
	Shop.open(tab)
end
local n = 0
for _, d in playerGui:GetDescendants() do n += 1 end
print("ui ok, instances:", n)
for _, g in playerGui:GetChildren() do print(" ", g.Name, #g:GetDescendants()) end

for _, f in handlers.Render or {} do f(0.016) end
for _, f in handlers.RoundSummary or {} do f({ winner = "Couriers", role = "Courier", won = true, lines = { { "participation", 10 }, { "deliveries", 50 }, { "win", 50 } }, total = 110, delivered = 8, goal = 8, topCourier = "Петя", topCourierN = 3, topPatrol = nil, topPatrolN = 0 }) end
for _, f in handlers.Notify or {} do f("delivered", { "Петя", 3, 8 }, "good") end
for _, f in handlers.GadgetUsed or {} do f("dash", os.clock() + 10) end
for _, f in handlers.Heartbeat or {} do f(0.3) end
for _, f in handlers.Render or {} do f(0.016) end
print("handlers ran", #(handlers.Render or {}), #(handlers.RoundSummary or {}), #(handlers.Heartbeat or {}))
local texts = {}
for _, d in playerGui:GetDescendants() do
	if (d:IsA("TextLabel") or d:IsA("TextButton")) and d.Text ~= "" and #d.Text < 70 then table.insert(texts, d.Text) end
end
print(table.concat(texts, " | "))
