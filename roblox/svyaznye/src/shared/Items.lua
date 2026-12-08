-- Каталог магазина: гаджеты и косметика.
-- Гаджеты не дают «победы за деньги»: каждый — со своим откатом и слабостью,
-- стартовые гаджеты бесплатны, остальные покупаются только за игровые монеты.
local Items = {}

Items.Gadgets = {
	-- Курьеры
	dash = {
		role = "Courier",
		price = 0,
		cooldown = 18,
		duration = 2.5,
		order = 1,
	},
	decoy = {
		role = "Courier",
		price = 400,
		cooldown = 30,
		duration = 8,
		order = 2,
	},
	disguise = {
		role = "Courier",
		price = 700,
		cooldown = 40,
		duration = 10,
		order = 3,
	},
	-- Патруль
	searchlight = {
		role = "Patrol",
		price = 0,
		cooldown = 22,
		duration = 4,
		radius = 45,
		order = 1,
	},
	roadblock = {
		role = "Patrol",
		price = 450,
		cooldown = 25,
		duration = 25,
		order = 2,
	},
	dog = {
		role = "Patrol",
		price = 800,
		cooldown = 35,
		duration = 10,
		order = 3,
	},
}

Items.Trails = {
	none = { price = 0, order = 0 },
	white = { price = 150, color = Color3.fromRGB(240, 240, 240), order = 1 },
	mint = { price = 250, color = Color3.fromRGB(80, 230, 170), order = 2 },
	sunset = {
		price = 400,
		color = Color3.fromRGB(255, 120, 60),
		color2 = Color3.fromRGB(255, 60, 160),
		order = 3,
	},
	neon = {
		price = 650,
		color = Color3.fromRGB(60, 160, 255),
		color2 = Color3.fromRGB(170, 60, 255),
		order = 4,
	},
	gold = {
		price = 1200,
		color = Color3.fromRGB(255, 210, 60),
		color2 = Color3.fromRGB(255, 160, 20),
		order = 5,
	},
}

Items.Tags = { -- цвет ника над головой
	default = { price = 0, color = Color3.fromRGB(255, 255, 255), order = 0 },
	lime = { price = 200, color = Color3.fromRGB(170, 255, 80), order = 1 },
	sky = { price = 200, color = Color3.fromRGB(110, 200, 255), order = 2 },
	rose = { price = 300, color = Color3.fromRGB(255, 120, 170), order = 3 },
	gold = { price = 900, color = Color3.fromRGB(255, 205, 60), order = 4 },
}

-- category: "Gadgets" | "Trails" | "Tags"
function Items.get(category: string, id: string)
	local list = Items[category]
	return list and list[id]
end

function Items.sorted(category: string)
	local out = {}
	for id, item in pairs(Items[category]) do
		table.insert(out, { id = id, item = item })
	end
	table.sort(out, function(a, b)
		return a.item.order < b.item.order
	end)
	return out
end

return Items
