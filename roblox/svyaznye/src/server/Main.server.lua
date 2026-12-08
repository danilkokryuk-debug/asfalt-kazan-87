-- Точка входа сервера «Связных».
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

require(ReplicatedStorage.Shared.Remotes) -- создаёт сетевые события до подключения клиентов

local Avatar = require(script.Parent.Avatar)
local DataService = require(script.Parent.DataService)
local GadgetService = require(script.Parent.GadgetService)
local MapBuilder = require(script.Parent.MapBuilder)
local RoundService = require(script.Parent.RoundService)
local ShopService = require(script.Parent.ShopService)

-- Персонажей создаём сами: роль определяет внешность и место появления
Players.CharacterAutoLoads = false
Players.RespawnTime = 3

Avatar.setupCollisionGroups()
local map = MapBuilder.build()

DataService.start()
ShopService.start()
GadgetService.start()
RoundService.start(map)

local function firstSpawn(player: Player)
	DataService.waitFor(player, 10)
	if player.Parent and not player.Character then
		Avatar.respawn(player, "Lobby")
	end
end
Players.PlayerAdded:Connect(firstSpawn)
for _, p in Players:GetPlayers() do
	task.spawn(firstSpawn, p)
end
