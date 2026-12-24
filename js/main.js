// main.js — точка входа: роутер и экраны
import { CITIES, describe } from "./data.js";
import { getWeather, searchPlaces, getForecast } from "./api.js";
import {
  loadFavorites,
  saveFavorites,
  isFavorite,
  saveLastPlace,
  loadLastPlace,
} from "./storage.js";
import { el, show, message, retryButton } from "./ui.js";
import { toDays, forecastList, warmestDay } from "./days.js";
import { getPosition, nearest, permissionState, watchPlace } from "./geo.js";

console.log("main.js подключен — это модуль");

const nav = document.querySelector("#nav");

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
  const TOUR = [
    ["Главная", "#/"],
    ["Города", "#/cities"],
    ["Алматы", "#/city/almaty"],
    ["Сравнение", "#/compare"],
    ["Поиск", "#/search"],
    ["Избранное", "#/favorites"],
    ["Где я", "#/here"],
  ];

  const list = el("ul", "city-list");

  for (const [name, hash] of TOUR) {
    const link = el("a", "city-link", name);
    link.href = location.origin + location.pathname + hash;

    const li = el("li");
    li.append(link);
    list.append(li);
  }

  show("О проекте", message("Ауа райы — учебное SPA. Данные о погоде — Open-Meteo.com."), list);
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
  const titles = {
    home: "Погода сейчас",
    about: "О проекте",
    cities: "Города",
    city: "Погода в городе",
    search: "Поиск",
    place: "Погода в месте",
    compare: "Сравнение городов",
    favorites: "Избранное",
    here: "Где я",
  };

  document.title = `${titles[route.page] || "Страница не найдена"} — Ауа райы`;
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
  const top = tabs(`#/city/${city.slug}`, "now", city);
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
    clearTimeout(hintTimer); // прошлый таймер больше не нужен
    hintTimer = setTimeout(() => {
      showHints(input, hints);
    }, 400); // спросим API, когда пауза в наборе 0,4 с
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault(); // без этого браузер перезагрузит страницу
    clearTimeout(hintTimer); // ищем сразу — подсказки уже не нужны
    const query = input.value.trim();
    console.log(`поиск: ${query}`);
    location.hash = `#/search/${encodeURIComponent(query)}`;
  });
  return form;
}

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
  const top = tabs(`#/place/${lat}/${lon}/${name}`, "now", place);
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

// ===== Вкладки «Сейчас» и «7 дней»: адрес …/week =====
function tabs(base, active, place) {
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
  if (place !== undefined) {
    box.append(favButton(base, place)); // ☆ справа от вкладок
  }
  return box;
}

async function showWeek(slug) {
  const city = CITIES.find((c) => c.slug === slug);
  if (city === undefined) {
    showNotFound();
    return;
  }
  const top = tabs(`#/city/${slug}`, "week", city);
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
  const top = tabs(`#/place/${lat}/${lon}/${name}`, "week", place);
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

function favButton(hash, place) {
  const btn = el("button", "fav-btn");
  function paint() {
    const on = isFavorite(hash);
    btn.textContent = on ? "★ В избранном" : "☆ В избранное";
    btn.setAttribute("aria-pressed", String(on));
  }
  btn.addEventListener("click", () => {
    let list = loadFavorites();
    if (isFavorite(hash)) {
      list = list.filter((f) => f.hash !== hash);
    } else {
      list.push({
        hash: hash,
        name: place.name,
        lat: place.lat,
        lon: place.lon,
      });
    }
    saveFavorites(list);
    paint();
  });
  paint();
  return btn;
}

// ===== Экран «Избранное»: #/favorites =====
function favCity(f) {
  return { slug: "place", name: f.name, lat: f.lat, lon: f.lon };
}

async function showFavorites(keepUndo) {
  if (keepUndo !== true) {
    lastRemoved = null; // открыли экран заново — отмены нет
  }
  const list = loadFavorites();
  const top = lastRemoved ? [undoBar()] : [];
  if (list.length === 0) {
    show("Избранное", ...top, message("Пока пусто. Откройте город или место и нажмите ☆."));
    return;
  }
  const myHash = location.hash;
  const ul = el("ul", "city-list fav-list");
  const links = list.map((f, i) => {
    const link = el("a", "city-link", f.name);
    link.href = f.hash;
    const li = el("li", "fav-row");
    li.append(link, removeButton(i));
    ul.append(li);
    return link;
  });
  show("Избранное", ...top, ul);
  // каждый запрос сам по себе: одна ошибка не роняет остальные
  const requests = list.map((f) => getWeather(favCity(f)));
  const results = await Promise.allSettled(requests);
  if (location.hash !== myHash) {
    return;
  }
  results.forEach((r, i) => {
    let text = "нет данных";
    if (r.status === "fulfilled") {
      text = `${Math.round(r.value.current.temperature_2m)}°C`;
    }
    links[i].prepend(el("span", "place-temp", text));
  });
  const ok = results.filter((r) => r.status === "fulfilled").length;
  console.log(`избранное: ${ok} из ${list.length} с погодой`);
}

ROUTES.favorites = showFavorites;

// ===== Нет интернета: полоса над экраном =====
const OFFLINE_TEXT = "Нет интернета — новые данные не загрузятся";

const offline = el("p", "offline", OFFLINE_TEXT);
offline.hidden = navigator.onLine;

document.body.prepend(offline);

window.addEventListener("offline", () => {
  offline.hidden = false;
  console.log("сеть: нет");
});

window.addEventListener("online", () => {
  offline.hidden = true;
  console.log("сеть: есть");
  router(); // перерисовать экран, теперь данные загрузятся
});

// ===== Общая практика: «Убрать» и «Вернуть» на экране избранного =====
let lastRemoved = null; // { item, index } — что убрали последним

function removeButton(index) {
  const btn = el("button", "btn btn-small", "Убрать");
  btn.addEventListener("click", () => {
    const list = loadFavorites();
    lastRemoved = { item: list[index], index: index };
    list.splice(index, 1); // убрали один элемент с этого места
    saveFavorites(list);
    showFavorites(true);
  });
  return btn;
}

function undoBar() {
  const bar = el("p", "message", `Убрали: ${lastRemoved.item.name}. `);
  const btn = el("button", "btn btn-small", "Вернуть");
  btn.addEventListener("click", () => {
    const list = loadFavorites();
    list.splice(lastRemoved.index, 0, lastRemoved.item); // на старое место
    console.log(`вернули: ${lastRemoved.item.name}`);
    lastRemoved = null;
    saveFavorites(list);
    showFavorites(true);
  });
  bar.append(btn);
  return bar;
}

// ===== Экран «Рядом»: #/here — погода там, где вы сейчас =====
const DENIED_TEXT =
  "Доступ к месту запрещен. Разрешите его: значок слева " +
  "от адреса → местоположение → «Разрешить» — и обновите страницу.";

async function showHere() {
  const state = await permissionState(); // спросим, только если нужно
  if (state === "granted") {
    locate(); // уже разрешили раньше — сразу определяем
    return;
  }
  const btn = el("button", "btn", "📍 Определить, где я");
  btn.addEventListener("click", () => locate());
  const text = state === "denied" ? DENIED_TEXT : "Нажмите кнопку — браузер спросит разрешение.";
  console.log(`разрешение: ${state}`);
  show("Рядом со мной", message(text), btn);
}

async function locate() {
  const myHash = location.hash;
  show("Рядом со мной", message("Определяем место…", "loading"));
  try {
    const pos = await getPosition();
    console.log(`вы здесь: ${pos.lat}, ${pos.lon} (±${pos.accuracy} м)`);
    saveLastPlace(pos); // пригодится, если в следующий раз не выйдет
    if (location.hash !== myHash) {
      return;
    }
    await showWeatherAt(pos, `Точность: ±${pos.accuracy} м`);
  } catch (error) {
    const nodes = [message(`Не получилось: ${error.message}`, "error"), retryButton()];
    const last = loadLastPlace();
    if (last !== null) {
      nodes.push(lastPlaceButton(last)); // запасной путь
    }
    show("Рядом со мной", ...nodes);
  }
}

// Погода в точке pos: { lat, lon }, под заголовком — пояснение
async function showWeatherAt(pos, note) {
  const place = { slug: "place", name: "Рядом с вами", lat: pos.lat, lon: pos.lon };
  const data = await getWeather(place);
  const near = nearest(pos, CITIES);
  const line = el(
    "a",
    "city-link near",
    `Ближайший город из списка: ${near.city.name} — ${near.km} км`,
  );
  line.href = `#/city/${near.city.slug}`;
  show("Рядом со мной", el("p", "here-note", note), weatherCard(data), line, followButton(line));
  console.log(`рядом: ${data.current.temperature_2m}°C`);
}

// ===== Следить за перемещением: расстояние обновляется само =====
let stopWatch = null; // функция «перестать следить» или null

function followButton(line) {
  const btn = el("button", "btn btn-small", "Следить");
  btn.addEventListener("click", () => {
    btn.disabled = true;
    btn.textContent = "Следим…";
    stopWatch = watchPlace(
      (pos) => {
        const n = nearest(pos, CITIES);
        line.textContent = `До города ${n.city.name}: ${n.km} км`;
        console.log(`переместились: ${pos.lat}, ${pos.lon} → ${n.km} км`);
      },
      (error) => {
        line.textContent = error.message;
      },
    );
  });
  return btn;
}

// Ушли с экрана — перестаем следить: GPS тратит батарею
window.addEventListener("hashchange", () => {
  if (stopWatch !== null) {
    stopWatch();
    stopWatch = null;
    console.log("слежение остановлено");
  }
});

// ===== Общая практика: последнее место — если геолокация не вышла =====
function lastPlaceButton(last) {
  const minutes = Math.round((Date.now() - last.time) / 60000);
  const btn = el("button", "btn btn-small", `Показать последнее место (${minutes} мин назад)`);
  btn.addEventListener("click", async () => {
    try {
      await showWeatherAt(last, `Последнее место — ${minutes} мин назад`);
    } catch (error) {
      show("Рядом со мной", message(error.message, "error"));
    }
  });
  return btn;
}

ROUTES.here = showHere;

// ===== Запуск =====
router(); // первый экран — по адресу, с которым открыли страницу
