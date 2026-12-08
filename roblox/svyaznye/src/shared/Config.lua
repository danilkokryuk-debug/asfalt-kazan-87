-- Общие настройки игры «Связные». Все числа баланса — здесь.
local Config = {}

-- Раунд
Config.MIN_PLAYERS = 3 -- меньше игроков — раунд не стартует (в Studio — см. STUDIO_MIN_PLAYERS)
Config.STUDIO_MIN_PLAYERS = 1 -- для проверки в одиночку в Studio
Config.INTERMISSION = 25 -- секунд в лобби (голосование)
Config.ROUND_TIME = 360 -- длина раунда, секунд
Config.HEAD_START = 15 -- столько секунд патруль стоит в участке в начале
Config.END_SCREEN_TIME = 8 -- показ итогов

-- Сколько патрульных при N игроках
function Config.patrolCount(playerCount: number): number
	if playerCount >= 9 then
		return 2
	end
	return 1
end

-- Сколько посылок нужно доставить курьерам
function Config.deliveryGoal(courierCount: number): number
	return math.max(3, math.ceil(courierCount * 1.5))
end

-- Скорости
Config.COURIER_SPEED = 16
Config.COURIER_CARRY_SPEED = 15 -- с посылкой чуть медленнее
Config.PATROL_SPEED = 17.5
Config.LOBBY_SPEED = 16

-- Поимка
Config.CATCH_RANGE = 7 -- радиус задержания (studs)
Config.CATCH_COOLDOWN = 1.5
Config.NPC_MISTAKE_STUN = 3 -- патрульный задержал прохожего — стоит столько секунд
Config.JAIL_RESCUE_TIME = 2 -- сколько держать кнопку, чтобы освободить своих
Config.HANDOFF_RANGE = 8 -- передача посылки из рук в руки

-- Подсветка: патруль видит курьера с посылкой сквозь стены, если ближе этого
Config.PACKAGE_SENSE_RANGE = 28

-- Город
Config.NPC_COUNT = 18
Config.PICKUP_COUNT = 5
Config.SAFEHOUSE_ACTIVE = 2 -- сколько явок открыто одновременно
Config.SAFEHOUSE_ROTATE = 60 -- явки меняются каждые N секунд

-- Награды (монеты)
Config.REWARD = {
	participation = 10,
	delivery = 25,
	handoff = 5,
	rescue = 15,
	catch = 20,
	win = 50,
	patrolWin = 60,
}
Config.XP_PER_LEVEL = 200 -- опыт = заработанные монеты за раунд

-- Монетизация. Впиши ID своих товаров из Creator Dashboard; 0 — товар отключён.
Config.GAMEPASS_VIP = 0 -- VIP: x2 монеты и золотой ник
Config.PRODUCTS = {
	-- [ID продукта] = монет
	-- [123456789] = 500,
}

-- Сохранения
Config.DATASTORE_NAME = "SvyaznyeData_v1"
Config.AUTOSAVE_EVERY = 120

return Config
