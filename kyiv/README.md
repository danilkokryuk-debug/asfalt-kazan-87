# Киев — прототип карты

3D-карта Киева на CesiumJS (с CDN, без сборки и npm).

## Запуск

```
python -m http.server 8790 --directory kyiv
```

Открыть http://localhost:8790/. С тестовым значком: http://localhost:8790/?places=data/places.demo.json

- Без ключей: спутник Esri + границы районов (плоско, без зданий).
- Ключи: скопировать `js/config.example.js` в `js/config.js` (он в `.gitignore`) и вписать
  - `googleMapsKey` — Google Photorealistic 3D Tiles (тогда подложка Esri не используется);
  - `cesiumIonToken` — без Google, но с объёмными зданиями OSM (Cesium OSM Buildings).

## Файлы

- `js/map.js` — камера, слои, районы, значки, панель объекта.
- `data/districts.geojson` — 10 районов из OpenStreetMap (ODbL), см. `data/SOURCES.md`.
- `data/places.json` — объекты (делает другая сессия); формат элемента
  `{id, name, desc, service, lat, lon, image:{thumb, page, license, author}}`, где `name`/`desc`
  (и при желании `service`) — `{"uk":..,"ru":..,"en":..}` или просто строка. Нет файла — пустой список.

## Языки (uk / ru / en)

- Строки интерфейса — `i18n/uk.json`, `ru.json`, `en.json` (одинаковые ключи); в разметке `data-i18n="ключ"`.
- `js/i18n.js`: `t(key)`, `L(obj)` (текущий язык → uk → первый доступный; строку отдаёт как есть),
  `i18n.setLang(l)`, `i18n.lang`, `await i18n.ready`.
- Язык по умолчанию из `navigator.language` (uk/ru, иначе en); выбор — в `localStorage['kyiv.lang']`,
  при смене шлётся событие `window` → `kyiv:lang`.
- `window.kyivViewer` — Cesium.Viewer для игрового слоя. Верхние ~56px экрана свободны под HUD.
  Значок — булавка с первой буквой службы, цвет по службе.

## Google Photorealistic 3D Tiles: что выяснили (на 2026-12-01)

**Покрытие Киева — не подтверждено, проверить можно только с ключом.**
В таблице покрытия Google Maps Platform у Украины стоит ⬤ в колонке «Map Tiles 2D / 3D»,
но «—» в колонке «Maps 3D (JavaScript, Android, iOS)» ([coverage](https://developers.google.com/maps/coverage#countryregion-coverage)).
Отметка в Map Tiles означает, что API в стране работает, но не гарантирует фотореалистичную 3D-сетку
над конкретным городом: Google пишет про «2500+ городов в 49 странах» и поимённого списка городов не публикует
([product page](https://mapsplatform.google.com/maps-products/map-tiles/), [3d-tiles.web.app](https://3d-tiles.web.app/)).
«—» в Maps 3D — тревожный знак: скорее всего, над Киевом будет рельеф со спутником, а не здания.
Как проверить: вписать ключ в `config.js`, открыть карту — если вместо домов плоская картинка, покрытия нет.

**Цена и квота** ([pricing](https://developers.google.com/maps/billing-and-pricing/pricing),
[usage and billing](https://developers.google.com/maps/documentation/tile/usage-and-billing)):
- SKU «Map Tiles API: Photorealistic 3D Tiles» (категория Enterprise): **1 000 бесплатных запросов в месяц**,
  дальше $6.00 за 1000 (до 100 тыс.), $5.10 (до 500 тыс.), $4.20 (до 1 млн), $3.30 (до 5 млн), $2.40 (свыше).
- Платный только **корневой запрос тайлсета** (≈ одна загрузка карты); он даёт сессию на **3 часа**,
  запросы самих тайлов внутри неё бесплатны и не ограничены.
- Лимиты: 10 000 корневых запросов в сутки на проект, 12 000 запросов тайлов в минуту.
- Итого: ~1000 запусков игры в месяц бесплатно; 10 000 запусков ≈ $54/мес. Нужен платёжный аккаунт Google Cloud.

**Условия и игры** ([Terms](https://cloud.google.com/maps-platform/terms),
[Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms),
[Map Tiles policies](https://developers.google.com/maps/documentation/tile/policies)):
- Прямого запрета игр нет: в действующих условиях игры не упоминаются. Отдельные «Gaming Services»
  (Maps SDK for Unity, Playable Locations) закрыты в 2021–2022 ([объявление](https://mapsplatform.google.com/resources/blog/the-real-world-as-your-playground-build/)) —
  сейчас игру делают на общих условиях.
- **Нельзя кэшировать/скачивать** тайлы, нельзя офлайн (3.2.3(a),(b); policies: «Offline uses» запрещены).
  Значит, Android-версия без интернета на Google-тайлах невозможна.
- **Нельзя смешивать с не-Google картой** на одном экране (3.2.3(e)) — поэтому при ключе Google мы выключаем Esri.
  Свои данные поверх (районы OSM, значки) класть можно, но подписи источников не должны перекрывать атрибуцию Google.
- **Нельзя делать контент из Google-данных**: обводить здания, извлекать 3D-модели (3.2.3(c));
  свои 3D-объекты поверх ставить можно, если они не сняты с Google-сетки.
- Обязательно: логотип Google и копирайты из метаданных тайлов на экране, не перекрывать их логотипом Cesium.
- Нельзя распространять приложение в «запрещённых территориях» (санкционные страны).

**Вывод.** Для прототипа и демо Google 3D годится, если над Киевом есть сетка (проверить ключом).
Для релиза риски: офлайн и мобильная версия, стоимость при росте игроков, зависимость от ключа в клиенте
(ключ виден всем — обязательно ограничить по HTTP-referrer в консоли Google).
Запасной путь — спутник Esri + свои здания из OSM (Cesium OSM Buildings через ion или собственные
3D Tiles из OSM) — уже работает без ключа.

**Esri World Imagery (запасная подложка)** — бесплатна для разработки, но условия Esri для публичного
и коммерческого использования требуют аккаунт ArcGIS (Location Platform) и ключ; перед релизом перейти на
ключ Esri или другую подложку ([условия](https://www.esri.com/en-us/legal/terms/full-master-agreement)).
