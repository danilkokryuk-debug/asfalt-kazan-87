-- Сетевые события. Сервер создаёт их, клиент ждёт.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local EVENTS = {
	"Action", -- клиент → сервер: ("vote", cond) ("volunteer", bool) ("gadget") ("catch") ("handoff")
	"Notify", -- сервер → клиент: (key, args, kind)
	"Reveal", -- сервер → патруль: ({models}, seconds) подсветить
	"RoundSummary", -- сервер → клиент: итоги раунда
	"GadgetUsed", -- сервер → клиент: (gadgetId, cooldownEndsAt)
}
local FUNCTIONS = {
	"Request", -- клиент → сервер: ("profile") ("buy", cat, id) ("equip", cat, id)
}

local Remotes = {}

local folder: Folder
if RunService:IsServer() then
	folder = ReplicatedStorage:FindFirstChild("Remotes") :: Folder
	if not folder then
		folder = Instance.new("Folder")
		folder.Name = "Remotes"
		folder.Parent = ReplicatedStorage
	end
	for _, name in EVENTS do
		if not folder:FindFirstChild(name) then
			local e = Instance.new("RemoteEvent")
			e.Name = name
			e.Parent = folder
		end
	end
	for _, name in FUNCTIONS do
		if not folder:FindFirstChild(name) then
			local f = Instance.new("RemoteFunction")
			f.Name = name
			f.Parent = folder
		end
	end
else
	folder = ReplicatedStorage:WaitForChild("Remotes") :: Folder
end

for _, name in EVENTS do
	Remotes[name] = folder:WaitForChild(name)
end
for _, name in FUNCTIONS do
	Remotes[name] = folder:WaitForChild(name)
end

return Remotes
