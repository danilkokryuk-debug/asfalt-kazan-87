-- Общее состояние раунда на сервере. Роли и флаги дублируются атрибутами игрока,
-- чтобы клиент видел их без отдельных сообщений.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Remotes = require(ReplicatedStorage.Shared.Remotes)

local State = {
	phase = "Waiting",
	map = nil :: any,
	cooldowns = {} :: { [Player]: number },
	roundStats = {} :: { [Player]: { [string]: number } },
}

local gameState = ReplicatedStorage:FindFirstChild("GameState") :: Folder
if not gameState then
	gameState = Instance.new("Folder")
	gameState.Name = "GameState"
	gameState.Parent = ReplicatedStorage
end
State.gameState = gameState

function State.set(name: string, value: any)
	gameState:SetAttribute(name, value)
end

function State.get(name: string): any
	return gameState:GetAttribute(name)
end

function State.role(player: Player): string
	return player:GetAttribute("Role") or "Lobby"
end

function State.setRole(player: Player, role: string)
	player:SetAttribute("Role", role)
	player:SetAttribute("Carrying", false)
	player:SetAttribute("Jailed", false)
	player:SetAttribute("Disguised", false)
end

function State.byRole(role: string): { Player }
	local out = {}
	for _, p in Players:GetPlayers() do
		if State.role(p) == role then
			table.insert(out, p)
		end
	end
	return out
end

function State.freeCouriers(): { Player }
	local out = {}
	for _, p in State.byRole("Courier") do
		if not p:GetAttribute("Jailed") then
			table.insert(out, p)
		end
	end
	return out
end

function State.hrp(player: Player): BasePart?
	local c = player.Character
	return c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
end

function State.humanoid(player: Player): Humanoid?
	local c = player.Character
	return c and c:FindFirstChildOfClass("Humanoid")
end

function State.notify(target: Player | { Player } | nil, key: string, args: { any }?, kind: string?)
	if target == nil then
		Remotes.Notify:FireAllClients(key, args or {}, kind)
	elseif typeof(target) == "Instance" then
		Remotes.Notify:FireClient(target, key, args or {}, kind)
	else
		for _, p in target :: { Player } do
			Remotes.Notify:FireClient(p, key, args or {}, kind)
		end
	end
end

function State.reveal(models: { Model }, seconds: number)
	for _, p in State.byRole("Patrol") do
		Remotes.Reveal:FireClient(p, models, seconds)
	end
end

function State.stat(player: Player, name: string, n: number?)
	local s = State.roundStats[player]
	if not s then
		s = {}
		State.roundStats[player] = s
	end
	s[name] = (s[name] or 0) + (n or 1)
end

return State
