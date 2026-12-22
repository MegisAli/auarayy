import { CITIES, describe } from "./data.js";
import { getWeather, searchPlaces, getForecast } from "./api.js";
import { loadFavorites, saveFavorites, isFavorite } from "./storage.js";
console.log("main.js подключен");

// ===== Настройки =====
// DEMO = true — запасной режим без интернета: ответы из папки demo

// ===== Данные: города Казахстана — готовы =====
// slug — короткое имя для адреса: #/city/almaty

// ===== Элементы =====
const view = document.querySelector("#view");
const nav = document.querySelector("#nav");

// ===== Помощники вывода — готово =====
// el('p', 'note', 'Текст') — новый элемент с классом и текстом
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function searchForm(value) {
  const form = el("form", "search");
  const input = el("input", "search-input");

  input.name = "q";
  input.placeholder = "Город, например Париж";
  input.autocomplete = "off";
  input.value = value;

  const btn = el("button", "btn", "Найти");
  const hints = el("ul", "hints");

  form.append(input, btn, hints);

  input.addEventListener("input", () => {
    clearTimeout(hintTimer);

    hintTimer = setTimeout(() => {
      showHints(input, hints);
    }, 400);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearTimeout(hintTimer);

    const query = input.value.trim();
    console.log(`поиск: ${query}`);

    location.hash = `#/search/${encodeURIComponent(query)}`;
  });

  return form;
}

// show('Заголовок', узел1, узел2…) — заменить экран целиком
function show(title, ...nodes) {
  view.innerHTML = "";
  view.append(el("h2", "view-title", title), ...nodes);
}

function message(text, kind) {
  return el("p", `message ${kind || ""}`, text);
}

// Кнопка «Повторить» — заново открывает текущий экран
function retryButton() {
  const btn = el("button", "btn", "Повторить");
  btn.addEventListener("click", () => router());
  return btn;
}

// Подсветить пункт меню: data-page у ссылки совпадает с экраном
function setActive(page) {
  let current = page;
  if (page === "city") {
    current = "cities"; // город — часть раздела «Города»
  }
  if (page === "place") {
    current = "search"; // место — часть раздела «Поиск»
  }
  for (const a of nav.querySelectorAll("a")) {
    a.classList.toggle("is-active", a.dataset.page === current);
  }
}

// ===== Маршрут из адреса: #/city/almaty → { page, param } =====
function parseHash() {
  const hash = location.hash.slice(2); // убрали '#/'
  const parts = hash.split("/");
  return {
    page: parts[0] || "home",
    param: parts[1] || "",
    params: parts.slice(1), // все части после экрана
  };
}

window.addEventListener("hashchange", () => {
  const route = parseHash();
  console.log(`адрес: ${location.hash}, экран: ${route.page}`);
});

// ===== Экраны: пока простые =====
function showHome() {
  show("Погода сейчас", message("Скоро здесь будет погода в Алматы"));
}

function showAbout() {
  show(
    "О проекте",
    message("Ауа райы — учебное SPA урока 52. " + "Данные о погоде — Open-Meteo.com."),
  );
}

function showNotFound() {
  show("Страница не найдена", message("Такого адреса нет.", "error"));
}

// ===== Роутер: адрес → экран =====
const ROUTES = {
  home: showHome,
  about: showAbout,
};

function router() {
  const route = parseHash();
  const screen = ROUTES[route.page];
  if (screen === undefined) {
    showNotFound(); // нет такого маршрута
  } else {
    screen(...route.params); // #/place/43.25/76.92/имя → 3 значения
  }
  setActive(route.page);
}

window.addEventListener("hashchange", router);

// ===== Список городов: ссылки на #/city/slug =====
function showCities() {
  const list = el("ul", "city-list");
  for (const city of CITIES) {
    const link = el("a", "city-link", city.name);
    link.href = `#/city/${city.slug}`;
    const li = el("li");
    li.append(link);
    list.append(li);
  }
  show("Города", list);
}

ROUTES.cities = showCities;

// ===== Запрос к Open-Meteo =====

// ===== Карточка погоды из ответа API =====
function weatherCard(data) {
  const now = data.current; // погода сейчас
  const units = data.current_units; // единицы измерения
  const card = el("div", "weather");
  const temp = Math.round(now.temperature_2m);
  card.append(
    el("p", "temp", `${temp}${units.temperature_2m}`),
    el("p", "sky", describe(now.weather_code)),
    el("p", "meta", `Ветер ${now.wind_speed_10m} ${units.wind_speed_10m}`),
    el("p", "meta", `Влажность ${now.relative_humidity_2m}%`),
    el("p", "time", `Обновлено: ${now.time.replace("T", " ")}`),
  );
  return card;
}

// ===== Экран города: загрузка → данные или ошибка =====
async function showCity(slug) {
  const city = CITIES.find((c) => c.slug === slug);
  if (city === undefined) {
    showNotFound(); // #/city/paris — такого города нет
    return;
  }
  const myHash = location.hash; // запомнили, на каком экране начали
  const top = tabs(`#/city/${city.slug}`, "now");
  show(city.name, top, message("Загружаем погоду…", "loading"));
  try {
    const data = await getWeather(city);
    if (location.hash !== myHash) {
      return; // пока ждали ответ, ушли на другой экран
    }
    show(city.name, top, weatherCard(data));
    console.log(`${city.name}: ${data.current.temperature_2m}°C`);
  } catch (error) {
    const text = `Не удалось загрузить погоду: ${error.message}`;
    show(city.name, top, message(text, "error"), retryButton());
  }
}

ROUTES.city = showCity;

// ===== Главная: последний открытый город =====
window.addEventListener("hashchange", () => {
  const route = parseHash();
  const known = CITIES.some((c) => c.slug === route.param);
  if (route.page === "city" && known) {
    localStorage.setItem("lastCity", route.param); // урок 38
  }
});

function showLastCity() {
  const slug = localStorage.getItem("lastCity") || "almaty";
  console.log(`главная: ${slug}`);
  showCity(slug);
}

ROUTES.home = showLastCity;

// ===== Общая практика: сравнить все города =====
async function showCompare() {
  const myHash = location.hash;
  show("Сравнить города", message("Загружаем 8 городов…", "loading"));
  try {
    // 8 запросов сразу, ждем все ответы
    const all = await Promise.all(CITIES.map((c) => getWeather(c)));
    if (location.hash !== myHash) {
      return;
    }
    const rows = CITIES.map((c, i) => ({ city: c, now: all[i].current }));
    rows.sort((a, b) => b.now.temperature_2m - a.now.temperature_2m);
    const table = el("table", "compare");
    for (const r of rows) {
      const tr = el("tr");
      tr.append(
        el("td", "", r.city.name),
        el("td", "num", `${Math.round(r.now.temperature_2m)}°C`),
        el("td", "", describe(r.now.weather_code)),
      );
      table.append(tr);
    }
    show("Сравнить города", table);
    console.log(`теплее всего: ${rows[0].city.name}`);
  } catch (error) {
    show("Сравнить города", message(`Не удалось: ${error.message}`, "error"), retryButton());
  }
}

ROUTES.compare = showCompare;

// ===== Поиск: форма → адрес #/search/запрос =====

// Ссылка на найденное место: координаты и имя — в адресе
function placeLink(p) {
  const text = `${p.name}, ${p.country ?? "страна не указана"}`;
  const link = el("a", "city-link", text);
  const name = encodeURIComponent(p.name);
  link.href = `#/place/${p.latitude}/${p.longitude}/${name}`;
  link.append(el("span", "place-meta", p.admin1 ?? "регион не указан"));
  return link;
}

// Экран поиска: загрузка → список, «ничего не найдено» или ошибка
async function showSearch(text) {
  const query = decodeURIComponent(text || "");
  const form = searchForm(query);
  if (query === "") {
    show("Поиск места", form, message("Введите название города и нажмите «Найти»."));
    return;
  }
  if (query.length < 2) {
    show("Поиск места", form, message("Нужно хотя бы 2 буквы.", "error"));
    return;
  }
  const myHash = location.hash;
  show("Поиск места", form, message(`Ищем «${query}»…`, "loading"));
  try {
    const data = await searchPlaces(query);
    if (location.hash !== myHash) {
      return;
    }
    const places = data.results ?? []; // не нашлось — results нет
    console.log(`найдено: ${places.length}`);
    if (places.length === 0) {
      show("Поиск места", form, message(`По запросу «${query}» ничего не найдено.`));
      return;
    }
    const list = el("ul", "city-list");
    const links = [];
    for (const p of places) {
      const li = el("li");
      const link = placeLink(p);
      links.push(link);
      li.append(link);
      list.append(li);
    }
    show("Поиск места", form, list);
    await addTemps(places, links); // второй шаг: погода в найденных
  } catch (error) {
    show(
      "Поиск места",
      form,
      message(`Не удалось найти: ${error.message}`, "error"),
      retryButton(),
    );
  }
}

ROUTES.search = showSearch;

// ===== Поиск места по названию: Geocoding API =====

// ===== Экран места: #/place/широта/долгота/имя =====
async function showPlace(lat, lon, name) {
  const place = {
    slug: "place", // для demo/place.json
    name: decodeURIComponent(name || "Место"),
    lat: Number(lat),
    lon: Number(lon),
  };
  if (Number.isNaN(place.lat) || Number.isNaN(place.lon)) {
    showNotFound(); // в адресе не числа
    return;
  }
  const myHash = location.hash;
  const top = tabs(`#/place/${lat}/${lon}/${name}`, "now");
  show(place.name, top, message("Загружаем погоду…", "loading"));
  try {
    const data = await getWeather(place);
    if (location.hash !== myHash) {
      return;
    }
    show(place.name, top, weatherCard(data));
    console.log(`${place.name}: ${data.current.temperature_2m}°C`);
  } catch (error) {
    const text = `Не удалось загрузить погоду: ${error.message}`;
    show(place.name, top, message(text, "error"), retryButton());
  }
}

ROUTES.place = showPlace;

// ===== Подсказки при вводе: запрос после паузы =====
let hintTimer = null;

async function showHints(input, box) {
  const query = input.value.trim();
  box.innerHTML = "";
  if (query.length < 3) {
    return; // по 1–2 буквам подсказок не просим
  }
  console.log(`подсказки: ${query}`);
  try {
    const data = await searchPlaces(query);
    if (input.value.trim() !== query) {
      return; // пока ждали, текст уже другой
    }
    for (const p of (data.results ?? []).slice(0, 3)) {
      const li = el("li");
      li.append(placeLink(p));
      box.append(li);
    }
  } catch (error) {
    console.log(`подсказки не загрузились: ${error.message}`);
  }
}

// ===== Общая практика: погода сразу во всех найденных местах =====
function placeCity(p) {
  return {
    slug: "place",
    name: p.name,
    lat: p.latitude,
    lon: p.longitude,
  };
}

async function addTemps(places, links) {
  const myHash = location.hash;
  // поиск уже закончился — теперь все прогнозы сразу
  const requests = places.map((p) => getWeather(placeCity(p)));
  const all = await Promise.all(requests);
  if (location.hash !== myHash) {
    return;
  }
  const temps = all.map((d) => Math.round(d.current.temperature_2m));
  links.forEach((link, i) => {
    link.prepend(el("span", "place-temp", `${temps[i]}°C`));
  });
  console.log(`температуры: ${temps.join(", ")}`);
}

// ===== Прогноз на 7 дней: параметр daily =====

// ===== Из столбцов — в строки: один объект на день =====
function toDays(data) {
  const d = data.daily;
  return d.time.map((date, i) => ({
    date: date,
    code: d.weather_code[i],
    max: d.temperature_2m_max[i],
    min: d.temperature_2m_min[i],
    rain: d.precipitation_probability_max[i],
  }));
}

// ===== Название дня: «Сегодня», «пт, 18 дек.» =====
function dayName(date, i) {
  if (i === 0) {
    return "Сегодня";
  }
  const d = new Date(`${date}T00:00`); // полночь по местному времени
  return d.toLocaleDateString("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

// ===== Строка дня: название, погода, min, полоска, max =====
function dayRow(day, i, low, high) {
  const row = el("li", "day");
  const bar = el("span", "bar");
  const fill = el("span", "bar-fill");
  const span = high - low || 1; // все дни одинаковые — не делим на 0
  fill.style.left = `${((day.min - low) / span) * 100}%`;
  fill.style.width = `${((day.max - day.min) / span) * 100}%`;
  bar.append(fill);
  row.append(
    el("span", "day-name", dayName(day.date, i)),
    el("span", "day-sky", describe(day.code)),
    el("span", "day-min", `${Math.round(day.min)}°`),
    bar,
    el("span", "day-max", `${Math.round(day.max)}°`),
  );
  return row;
}

function forecastList(days) {
  const low = Math.min(...days.map((d) => d.min));
  const high = Math.max(...days.map((d) => d.max));
  const list = el("ul", "week");
  days.forEach((day, i) => {
    list.append(dayRow(day, i, low, high));
  });
  console.log(`неделя: от ${low}° до ${high}°`);
  return list;
}

// ===== Вкладки «Сейчас» и «7 дней»: адрес …/week =====
function tabs(base, active) {
  const box = el("nav", "tabs");
  const now = el("a", "tab", "Сейчас");
  now.href = base;
  const week = el("a", "tab", "7 дней");
  week.href = `${base}/week`;
  if (active === "week") {
    week.classList.add("is-active");
  } else {
    now.classList.add("is-active");
  }
  box.append(now, week);
  return box;
}

async function showWeek(slug) {
  const city = CITIES.find((c) => c.slug === slug);
  if (city === undefined) {
    showNotFound();
    return;
  }
  const top = tabs(`#/city/${slug}`, "week");
  const myHash = location.hash;
  show(city.name, top, message("Загружаем прогноз…", "loading"));
  try {
    const data = await getForecast(city);
    if (location.hash !== myHash) {
      return;
    }
    show(city.name, top, forecastList(toDays(data)));
  } catch (error) {
    const text = `Не удалось загрузить прогноз: ${error.message}`;
    show(city.name, top, message(text, "error"), retryButton());
  }
}

// #/city/almaty — сейчас, #/city/almaty/week — 7 дней
function showCityTab(slug, view) {
  if (view === "week") {
    showWeek(slug);
  } else {
    showCity(slug);
  }
}

ROUTES.city = showCityTab;

// ===== Кэш ответов: один адрес — один запрос за 10 минут =====

// ===== Общая практика: 7 дней для найденного места =====
function warmestDay(days) {
  let best = 0;
  days.forEach((d, i) => {
    if (d.max > days[best].max) {
      best = i;
    }
  });
  const name = dayName(days[best].date, best);
  return `Теплее всего: ${name}, ${Math.round(days[best].max)}°`;
}

async function showPlaceWeek(lat, lon, name) {
  const place = {
    slug: "place",
    name: decodeURIComponent(name || "Место"),
    lat: Number(lat),
    lon: Number(lon),
  };
  if (Number.isNaN(place.lat) || Number.isNaN(place.lon)) {
    showNotFound();
    return;
  }
  const top = tabs(`#/place/${lat}/${lon}/${name}`, "week");
  const myHash = location.hash;
  show(place.name, top, message("Загружаем прогноз…", "loading"));
  try {
    const days = toDays(await getForecast(place));
    if (location.hash !== myHash) {
      return;
    }
    const best = message(warmestDay(days));
    show(place.name, top, forecastList(days), best);
    console.log(warmestDay(days));
  } catch (error) {
    const text = `Не удалось загрузить прогноз: ${error.message}`;
    show(place.name, top, message(text, "error"), retryButton());
  }
}

function showPlaceTab(lat, lon, name, view) {
  if (view === "week") {
    showPlaceWeek(lat, lon, name);
  } else {
    showPlace(lat, lon, name);
  }
}

ROUTES.place = showPlaceTab;

// ===== Запуск =====
router(); // первый экран — по адресу, с которым открыли страницу
