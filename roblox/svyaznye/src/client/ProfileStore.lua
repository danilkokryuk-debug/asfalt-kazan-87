-- Кэш профиля игрока на клиенте (монеты, покупки, экипировка).
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Remotes = require(ReplicatedStorage.Shared.Remotes)

local ProfileStore = {}

local changed = Instance.new("BindableEvent")
ProfileStore.Changed = changed.Event
ProfileStore.data = nil :: any

function ProfileStore.set(data)
	if data then
		ProfileStore.data = data
		changed:Fire(data)
	end
end

function ProfileStore.refresh()
	local ok, data = pcall(function()
		return Remotes.Request:InvokeServer("profile")
	end)
	if ok then
		ProfileStore.set(data)
	end
	return ProfileStore.data
end

-- action: "buy" | "equip"
function ProfileStore.request(action: string, category: string, id: string)
	local ok, result = pcall(function()
		return Remotes.Request:InvokeServer(action, category, id)
	end)
	if ok and result then
		ProfileStore.set(result.profile)
		return result
	end
	return { ok = false, reason = "error" }
end

return ProfileStore
