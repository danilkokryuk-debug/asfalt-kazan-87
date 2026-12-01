# Источники данных

## districts.geojson — границы 10 районов Киева

- Источник: © участники OpenStreetMap, https://www.openstreetmap.org/copyright
- Лицензия: Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/
  Производная база данных тоже под ODbL; в игре нужна видимая подпись «© OpenStreetMap contributors».
- Получено 2026-12-01 через OSM API (`/api/0.6/relation/<id>/full.json`), отношения:
  1754513 Голосіївський, 1754757 Дарницький, 1754820 Деснянський, 1754781 Дніпровський,
  1754928 Оболонський, 1755013 Печерський, 1754975 Подільський, 1754751 Святошинський,
  1754514 Солом’янський, 1755014 Шевченківський.
  ID отношений взяты из Wikidata (свойство P402).
- Обработка: кольца собраны из линий, упрощены (Дуглас — Пекер, ~5 м), координаты округлены до 5 знаков.
  `name` — официальное украинское название (тег `name`), `name_ru`/`name_en` — из тегов `name:ru`/`name:en`
  (три русских названия исправлены вручную — в OSM там стояли украинские).

## places.demo.json — тестовый объект

- Фото: «Крещатик, 36 (01) - Мэрия.jpg», автор Alexostrov, CC BY-SA 3.0,
  https://commons.wikimedia.org/wiki/File:Крещатик,_36_(01)_-_Мэрия.jpg

## Подложка

- Спутник без ключа: Esri World Imagery (Esri, Maxar, Earthstar Geographics, GIS User Community),
  https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9 — подпись выводится на карте.

- `metro.geojson` — станции метро из Wikidata (CC0), линии соединяют соседние станции по прямой.

- `roads.geojson` — дороги (motorway…tertiary и съезды) © участники OpenStreetMap, ODbL 1.0, через Overpass API 2026-12-01; собирает `tools/roads.js` (склейка, упрощение Дугласа — Пекера ~3 м, перекрёстки сохранены).
