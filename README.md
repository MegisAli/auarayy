# Ауа райы — погода в городах Казахстана

Учебный проект Проекта 3 (SPA на чистом JavaScript с внешним API), уроки 52–58. Урок 52: SPA, маршруты после #, роутер, первый запрос к Open-Meteo, три состояния экрана, Promise.all. Урок 53: поиск любого места — форма, Geocoding API, подсказки. Урок 54: прогноз на 7 дней — вкладки, шкала недели, кэш ответов. Урок 55: избранное в localStorage, понятные ошибки сети, таймаут, мобильная версия. Урок 56: код разложен по ES-модулям в папке js. Урок 57: экран «Рядом» — геолокация, ближайший город, слежение.

## Как запустить

1. Откройте папку в VS Code.
2. index.html — правый клик → Open with Live Server. С урока 56 код — модули, с урока 57 — геолокация: двойной щелчок по файлу (file://) не сработает.
3. Консоль — F12 → Console. Запросы — вкладка Network.

## Данные

- Погода — Open-Meteo (https://open-meteo.com), бесплатно и без ключа, CC BY 4.0. Источник указан в подвале.
- Поиск места — Geocoding API Open-Meteo (https://geocoding-api.open-meteo.com/v1/search).
- Место пользователя — navigator.geolocation (только https или localhost), спрашиваем по кнопке на экране «Рядом».
- Нет интернета — поставьте в js/api.js `const DEMO = true;`: ответы возьмутся из папки demo (тот же формат JSON). Поиск в DEMO знает Алматы, Астану, Караганду и Париж.

## Файлы

| Файл | Что внутри | На уроке |
|---|---|---|
| index.html | шапка с меню (#/, #/cities, #/search, #/here, #/favorites, #/compare, #/about), main#view для экранов, подвал | не меняем |
| style.css | стили: переменные в :root, карточки, таблица, состояния загрузки и ошибки, избранное, экран «Рядом»; в конце — @media для телефона | урок 57: .here-note, .near |
| js/main.js | точка входа: роутер и экраны, с урока 57 — экран «Рядом» (showHere); вверху — import из остальных модулей | пишем |
| js/geo.js | геолокация: export getPosition, distanceKm, nearest, permissionState, watchPlace | урок 57 |
| js/data.js | города и коды погоды: export CITIES, describe | не меняем |
| js/api.js | DEMO, адреса Open-Meteo, кэш и таймаут: export getWeather, searchPlaces, getForecast | урок 56 |
| js/storage.js | избранное и последнее место в localStorage: export loadFavorites, saveFavorites, isFavorite, saveLastPlace, loadLastPlace | урок 56, 57 |
| js/ui.js | el, show, message, retryButton | урок 56 |
| js/days.js | прогноз по дням: export toDays, forecastList, warmestDay | урок 56 |
| demo/ | запасные ответы Open-Meteo: 8 городов, week-….json — прогноз на 7 дней, search.json — поиск, place.json — найденное место | не меняем |
| images/ | logo.svg — значок, hero.jpg — фон шапки | не меняем |

## Договоренности

- Экран — функция, которая рисует содержимое #view через show(заголовок, ...элементы).
- Маршрут — строка в ROUTES: ROUTES.cities = showCities. Нет маршрута — «Страница не найдена».
- Адрес экрана — после #: #/city/almaty → экран city, параметр almaty. #/search/текст — поиск, #/place/широта/долгота/имя — найденное место. В конце адреса /week — вкладка «7 дней».
- Текст в адресе — через encodeURIComponent, на экране — decodeURIComponent.
- У экрана с данными три состояния: message('Загружаем…', 'loading'), данные, message(текст, 'error') и retryButton().
- Избранное — массив в localStorage под ключом favorites: { hash, name, lat, lon }. Последнее место — ключ last-place: { lat, lon, time }.
- Ошибки сети и таймаут (5 секунд) превращаются в понятный текст в getJson.
- Новые разделы пишем выше строки // ===== Запуск ===== в js/main.js; общий код — в свой модуль с export.
- Пути в import — с ./ и .js: import { CITIES } from './data.js'.

## План Проекта 3

- Урок 52. SPA, маршруты, первый запрос.
- Урок 53. Поиск места.
- Урок 54. Прогноз на 7 дней.
- Урок 55. Избранное, ошибки сети, адаптив.
- Урок 56. ES-модули: проект по файлам.
- Урок 57. Геолокация: погода рядом со мной.
- Урок 58. GitHub Pages и README.
- Урок 59. Подготовка к защите.
- Урок 60 (пт 25.12). Защита своих проектов.
