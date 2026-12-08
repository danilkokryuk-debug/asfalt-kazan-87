-- Мини-библиотека для интерфейса, собранного кодом.
local LocalizationService = game:GetService("LocalizationService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local Strings = require(ReplicatedStorage.Shared.Strings)

local Ui = {}

Ui.lang = Strings.pickLanguage(LocalizationService.RobloxLocaleId)

function Ui.L(key: string, args: { any }?): string
	return Strings.format(Ui.lang, key, args)
end

Ui.colors = {
	bg = Color3.fromRGB(18, 20, 28),
	panel = Color3.fromRGB(28, 31, 42),
	panel2 = Color3.fromRGB(40, 44, 58),
	text = Color3.fromRGB(240, 240, 245),
	dim = Color3.fromRGB(160, 165, 180),
	accent = Color3.fromRGB(255, 196, 60),
	courier = Color3.fromRGB(80, 220, 140),
	patrol = Color3.fromRGB(90, 150, 255),
	bad = Color3.fromRGB(255, 90, 90),
	good = Color3.fromRGB(90, 230, 130),
}

function Ui.new(class: string, props: { [string]: any }, children: { Instance }?): any
	local inst = Instance.new(class)
	for k, v in pairs(props) do
		if k ~= "Parent" then
			(inst :: any)[k] = v
		end
	end
	if children then
		for _, c in children do
			c.Parent = inst
		end
	end
	inst.Parent = props.Parent
	return inst
end

function Ui.corner(radius: number?): UICorner
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, radius or 10)
	return c
end

function Ui.stroke(color: Color3?, thickness: number?): UIStroke
	local s = Instance.new("UIStroke")
	s.Color = color or Color3.fromRGB(255, 255, 255)
	s.Transparency = 0.85
	s.Thickness = thickness or 1
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	return s
end

function Ui.padding(px: number): UIPadding
	local p = Instance.new("UIPadding")
	p.PaddingLeft = UDim.new(0, px)
	p.PaddingRight = UDim.new(0, px)
	p.PaddingTop = UDim.new(0, px)
	p.PaddingBottom = UDim.new(0, px)
	return p
end

function Ui.list(dir: Enum.FillDirection, gap: number, align: Enum.HorizontalAlignment?): UIListLayout
	local l = Instance.new("UIListLayout")
	l.FillDirection = dir
	l.Padding = UDim.new(0, gap)
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.HorizontalAlignment = align or Enum.HorizontalAlignment.Center
	l.VerticalAlignment = Enum.VerticalAlignment.Center
	return l
end

function Ui.label(props: { [string]: any }): TextLabel
	local defaults = {
		BackgroundTransparency = 1,
		TextColor3 = Ui.colors.text,
		Font = Enum.Font.GothamBold,
		TextScaled = true,
	}
	for k, v in pairs(props) do
		if k ~= "MaxText" then
			defaults[k] = v
		end
	end
	local l = Ui.new("TextLabel", defaults)
	local c = Instance.new("UITextSizeConstraint")
	c.MaxTextSize = props.MaxText or 22
	c.Parent = l
	return l
end

function Ui.button(props: { [string]: any }, onClick: (() -> ())?): TextButton
	local defaults = {
		BackgroundColor3 = Ui.colors.panel2,
		TextColor3 = Ui.colors.text,
		Font = Enum.Font.GothamBold,
		TextScaled = true,
		AutoButtonColor = true,
	}
	for k, v in pairs(props) do
		if k ~= "MaxText" then
			defaults[k] = v
		end
	end
	local b = Ui.new("TextButton", defaults, { Ui.corner(10), Ui.padding(6) })
	local c = Instance.new("UITextSizeConstraint")
	c.MaxTextSize = props.MaxText or 20
	c.Parent = b
	if onClick then
		b.Activated:Connect(onClick)
	end
	return b
end

function Ui.pop(gui: GuiObject)
	local scale = gui:FindFirstChildOfClass("UIScale") or Ui.new("UIScale", { Parent = gui })
	scale.Scale = 0.85
	TweenService:Create(scale, TweenInfo.new(0.25, Enum.EasingStyle.Back), { Scale = 1 }):Play()
end

function Ui.screen(name: string, order: number?): ScreenGui
	return Ui.new("ScreenGui", {
		Name = name,
		ResetOnSpawn = false,
		IgnoreGuiInset = false,
		DisplayOrder = order or 0,
		ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
		Parent = Players.LocalPlayer:WaitForChild("PlayerGui"),
	})
end

function Ui.formatTime(seconds: number): string
	seconds = math.max(0, math.floor(seconds))
	return string.format("%d:%02d", seconds // 60, seconds % 60)
end

return Ui
