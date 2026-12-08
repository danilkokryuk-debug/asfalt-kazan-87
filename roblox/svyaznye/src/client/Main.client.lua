-- Точка входа клиента «Связных».
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterGui = game:GetService("StarterGui")

local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Hud = require(script.Parent.Hud)
local ProfileStore = require(script.Parent.ProfileStore)
local Shop = require(script.Parent.Shop)
local Ui = require(script.Parent.Ui)
local World = require(script.Parent.World)

local player = Players.LocalPlayer

-- Встроенный рюкзак Roblox не нужен
pcall(function()
	StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, false)
end)

Hud.openShop = Shop.open
Shop.setToast(Hud.toast)
World.start()

Remotes.Notify.OnClientEvent:Connect(function(key, args, kind)
	Hud.toast(Ui.L(key, args), kind)
end)

task.spawn(function()
	while not player:GetAttribute("Loaded") do
		task.wait(0.2)
	end
	ProfileStore.refresh()
	if player:GetAttribute("NoSave") then
		Hud.toast(Ui.L("noSave"), "bad")
	end
end)
