local roblox = require("@lune/roblox")
local CFrame, Vector3 = roblox.CFrame, roblox.Vector3
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local SRC = "src/"

roblox.implementMethod("CollectionService", "AddTag", function(...) local a = {...}; a[#a-1]:AddTag(a[#a]) end)
roblox.implementMethod("CollectionService", "GetTagged", function(_, tag)
	local out = {}
	for _, d in roblox.Instance.new("Folder"):GetDescendants() do end
	return out
end)

local game = roblox.Instance.new("DataModel")
local workspace = game:GetService("Workspace")

-- простейший Random
local RandomStub = {}
function RandomStub.new(seed)
	local r = {}
	function r:NextInteger(a, b) return math.random(a, b) end
	function r:NextNumber(a, b) a = a or 0; b = b or 1; return a + math.random() * (b - a) end
	return r
end

local CS = { AddTag = function(_, inst, tag) inst:AddTag(tag) end }
local gameProxy = { GetService = function(_, name) if name == "CollectionService" then return CS end return game:GetService(name) end }
local env = setmetatable({
	game = gameProxy, workspace = workspace,
	Instance = roblox.Instance, Vector3 = roblox.Vector3, Vector2 = roblox.Vector2, CFrame = roblox.CFrame,
	Color3 = roblox.Color3, Enum = roblox.Enum, UDim = roblox.UDim, UDim2 = roblox.UDim2,
	ColorSequence = roblox.ColorSequence, NumberSequence = roblox.NumberSequence,
	Random = RandomStub,
}, { __index = _G })

local function load(path)
	local fn = luau.load(fs.readFile(SRC .. path), { debugName = path, environment = env })
	return fn()
end

local MapBuilder = load("server/MapBuilder.lua")
local data = MapBuilder.build()
local city = workspace:FindFirstChild("City")
local parts = 0
for _, d in city:GetDescendants() do if d:IsA("BasePart") then parts += 1 end end
print("parts", parts)
for k, v in data do
	if type(v) == "table" then print(k, #v) else print(k, v) end
end
-- явки и ящики не внутри зданий
print("lobby", MapBuilder.LOBBY_CENTER, "size", MapBuilder.CITY_SIZE)

local Strings = load("shared/Strings.lua")
print(Strings.format("ru", "delivered", { "Петя", 3, 8 }))
print(Strings.format("en", "caught", { "A", "B" }))
print(Strings.pickLanguage("ru-ru"), Strings.pickLanguage("en-us"), Strings.pickLanguage("uk-ua"))
local Config = load("shared/Config.lua")
print("goal 5 couriers", Config.deliveryGoal(5), "patrol 10", Config.patrolCount(10))

local solids = {}
for _, d in city:GetDescendants() do
	if d:IsA("BasePart") and d.CanCollide and d.Transparency < 1 and d.Size.Y > 3 and d.Name ~= "Asphalt" and d.Name ~= "Sidewalk" then
		table.insert(solids, d)
	end
end
local function cfOf(part)
	local ok, pos = pcall(function() return part.Position end)
	if ok and pos and pos.Magnitude > 0 then return CFrame.new(pos) end
	return part.CFrame
end
function inside(p, pad)
	p = p + Vector3.new(0, 2.5, 0)
	for _, s in solids do
		local rel = cfOf(s):PointToObjectSpace(p)
		local h = s.Size / 2
		if math.abs(rel.X) < h.X + pad and math.abs(rel.Y) < h.Y + pad and math.abs(rel.Z) < h.Z + pad then
			return s
		end
	end
	return nil
end
local bad = 0
for _, w in data.waypoints do
	local s = inside(w, 1.5)
	if s then bad += 1; print("waypoint in", s:GetFullName(), w) end
end
print("bad waypoints", bad, "of", #data.waypoints)
for _, c in data.pickups do
	local pos = cfOf(c).Position
	local hit
	for _, so in solids do
		if so ~= c then
			local rel = cfOf(so):PointToObjectSpace(pos)
			local h = so.Size / 2
			if math.abs(rel.X) < h.X + 2.5 and math.abs(rel.Y) < h.Y + 1.5 and math.abs(rel.Z) < h.Z + 2.5 then hit = so end
		end
	end
	print("pickup", c.Name, pos, hit and ("NEAR " .. hit:GetFullName()) or "ok")
end
for _, door in data.safehouses do
	local pos = door.CFrame.Position + door.CFrame.LookVector * 3
	local hit = inside(pos - Vector3.new(0, 4.5, 0), 0.5)
	print("safehouse front", door.Name, hit and ("BLOCKED " .. hit:GetFullName()) or "ok")
end
for _, cf in data.courierSpawns do
	local s = inside(cf.Position - Vector3.new(0,3,0), 1.5)
	if s then print("courier spawn blocked", s:GetFullName()) end
end
for _, cf in data.lobbySpawns do
	local s = inside(cf.Position - Vector3.new(0,3,0), 1.5)
	if s then print("lobby spawn blocked", s:GetFullName()) end
end
