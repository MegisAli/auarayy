console.log("script.js подключен");

// ===== Настройки =====
// DEMO = true — запасной режим без интернета: ответы из папки demo
const DEMO = false;
const API = "https://api.open-meteo.com/v1/forecast";

// ===== Данные: города Казахстана =====
// slug — короткое имя для адреса: #/city/almaty
const CITIES = [
  { slug: "almaty", name: "Алматы", lat: 43.25, lon: 76.92 },
  { slug: "astana", name: "Астана", lat: 51.17, lon: 71.43 },
  { slug: "shymkent", name: "Шымкент", lat: 42.32, lon: 69.59 },
  { slug: "karaganda", name: "Караганда", lat: 49.8, lon: 73.1 },
  { slug: "aktobe", name: "Актобе", lat: 50.28, lon: 57.17 },
  { slug: "aktau", name: "Актау", lat: 43.65, lon: 51.17 },
  { slug: "oskemen", name: "Усть-Каменогорск", lat: 49.95, lon: 82.61 },
  { slug: "turkestan", name: "Туркестан", lat: 43.3, lon: 68.25 },
];

// ===== Коды погоды WMO → описание и значок =====
const WEATHER = {
  0: ["Ясно", "☀️"],
  1: ["Почти ясно", "🌤️"],
  2: ["Переменная облачность", "⛅"],
  3: ["Пасмурно", "☁️"],
  45: ["Туман", "🌫️"],
  48: ["Изморозь", "🌫️"],
  51: ["Морось", "🌦️"],
  53: ["Морось", "🌦️"],
  55: ["Сильная морось", "🌦️"],
  61: ["Небольшой дождь", "🌧️"],
  63: ["Дождь", "🌧️"],
  65: ["Сильный дождь", "🌧️"],
  71: ["Небольшой снег", "🌨️"],
  73: ["Снег", "🌨️"],
  75: ["Сильный снег", "❄️"],
  80: ["Ливень", "🌦️"],
  85: ["Снегопад", "🌨️"],
  95: ["Гроза", "⛈️"],
};

function describe(code) {
  const w = WEATHER[code];

  if (w === undefined) {
    return `код погоды ${code}`;
  }

  return `${w[1]} ${w[0]}`;
}

// ===== Элементы =====
const view = document.querySelector("#view");
const nav = document.querySelector("#nav");

// ===== Помощники вывода =====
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

// show('Заголовок', узел1, узел2…) — заменить экран целиком
function show(title, ...nodes) {
  view.innerHTML = "";
  view.append(el("h2", "view-title", title), ...nodes);
}

function message(text, kind) {
  return el("p", `message ${kind || ""}`, text);
}

function showNotFound() {
  show("Страница не найдена", message("Такого маршрута нет", "error"));
}

// Кнопка «Повторить»
function retryButton() {
  const btn = el("button", "btn", "Повторить");

  btn.addEventListener("click", () => router());

  return btn;
}

// Подсветить пункт меню
function setActive(page) {
  let current = page;

  if (page === "city") {
    current = "cities";
  }

  if (!nav) return;

  for (const a of nav.querySelectorAll("a")) {
    a.classList.toggle("is-active", a.dataset.page === current);
  }
}

// ===== Маршрут из адреса =====
// #/city/almaty → { page: "city", param: "almaty" }
function parseHash() {
  const hash = location.hash.slice(2);
  const parts = hash.split("/");

  return {
    page: parts[0] || "home",
    param: parts[1] || "",
    params: parts.slice(1),
  };
}

// ===== Экраны и роутер =====
const ROUTES = {
  home: () => {
    view.textContent = "Главная";
  },

  about: () => {
    view.textContent = "О нас";
  },
};

function router() {
  const route = parseHash();
  const screen = ROUTES[route.page];

  if (screen === undefined) {
    showNotFound();
  } else {
    screen(...route.params);
  }

  setActive(route.page);
}

// Отслеживаем изменение адреса
window.addEventListener("hashchange", () => {
  const route = parseHash();

  console.log(`адрес: ${location.hash}, экран: ${route.page}`);
});

// ===== Список городов =====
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
const FIELDS = ["temperature_2m", "relative_humidity_2m", "weather_code", "wind_speed_10m"];

function buildUrl(city) {
  const params = new URLSearchParams({
    latitude: city.lat,
    longitude: city.lon,
    current: FIELDS.join(","),
    timezone: "auto",
  });

  return `${API}?${params.toString()}`;
}

async function getWeather(city) {
  let url = buildUrl(city);

  if (DEMO) {
    url = `demo/${city.slug}.json`;
  }

  console.log(`запрос: ${url}`);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`сервер ответил ${response.status}`);
  }

  return response.json();
}

// ===== Карточка погоды =====
function weatherCard(data) {
  const current = data.current;

  const card = el("div", "weather-card");

  card.append(
    el("p", "temperature", `🌡️ Температура: ${current.temperature_2m} °C`),
    el("p", "humidity", `💧 Влажность: ${current.relative_humidity_2m}%`),
    el("p", "weather", describe(current.weather_code)),
    el("p", "wind", `💨 Ветер: ${current.wind_speed_10m} км/ч`),
  );

  return card;
}

// ===== Страница отдельного города =====
async function showCity(slug) {
  // Ищем город по его slug
  const city = CITIES.find((c) => c.slug === slug);

  if (city === undefined) {
    showNotFound();
    return;
  }

  // Запоминаем адрес, с которого начали загрузку
  const myHash = location.hash;

  show(city.name, message("Загружаем погоду…", "loading"));

  try {
    const data = await getWeather(city);

    // Проверяем, не перешёл ли пользователь на другую страницу
    if (location.hash !== myHash) {
      return;
    }

    show(city.name, weatherCard(data));
  } catch (error) {
    if (location.hash !== myHash) {
      return;
    }

    const text = `Не удалось загрузить погоду: ${error.message}`;

    show(city.name, message(text, "error"), retryButton());
  }
}

// Регистрируем маршрут
ROUTES.city = showCity;

// ===== Главная: последний открытый город =====
window.addEventListener("hashchange", () => {
  const route = parseHash();

  const known = CITIES.some((c) => c.slug === route.param);

  if (route.page === "city" && known) {
    localStorage.setItem("lastCity", route.param);
  }
});

function showLastCity() {
  const slug = localStorage.getItem("lastCity") || "almaty";

  console.log(`главная: ${slug}`);

  showCity(slug);
}

ROUTES.home = showLastCity;

// ===== Поиск: форма → адрес #/search/запрос =====
function searchForm(value) {
  const form = el("form", "search");
  const input = el("input", "search-input");
  const hints = el("ul", "hints");

  input.name = "q";
  input.placeholder = "Город, например Париж";
  input.autocomplete = "off";
  input.value = value;

  const btn = el("button", "btn", "Найти");
  btn.type = "submit";

  form.append(input, btn, hints);

  // Подсказки при вводе
  input.addEventListener("input", () => {
    clearTimeout(hintTimer);

    hintTimer = setTimeout(() => {
      showHints(input, hints);
    }, 400);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    clearTimeout(hintTimer);
    hints.innerHTML = "";

    const query = input.value.trim();

    console.log(`поиск: ${query}`);

    location.hash = `#/search/${encodeURIComponent(query)}`;
  });

  return form;
}

// ===== Поиск места =====
const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";

async function searchPlaces(name) {
  const params = new URLSearchParams({
    name: name,
    count: 5,
    language: "ru",
    format: "json",
  });

  let url = `${GEO_API}?${params.toString()}`;

  if (DEMO) {
    url = "demo/search.json";
  }

  console.log(`запрос: ${url}`);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`сервер ответил ${response.status}`);
  }

  const data = await response.json();

  if (DEMO) {
    return data[name.toLowerCase()] || {};
  }

  return data;
}

// ===== Сортировка мест по населению =====
function sortByPopulation(places) {
  places.sort((a, b) => (b.population ?? 0) - (a.population ?? 0));

  for (const p of places) {
    const people = p.population?.toLocaleString("ru-RU") ?? "нет данных";

    p.admin1 = `${p.admin1 ?? "регион не указан"} · население ${people}`;
  }

  console.log(`порядок: ${places.map((p) => p.country).join(", ")}`);
}

// ===== Ссылка на найденное место =====
function placeLink(p) {
  const text = `${p.name}, ${p.country ?? "страна не указана"}`;

  const link = el("a", "city-link", text);
  const name = encodeURIComponent(p.name);

  link.href = `#/place/${p.latitude}/${p.longitude}/${name}`;

  link.append(el("span", "place-meta", p.admin1 ?? "регион не указан"));

  return link;
}

// ===== Поиск места =====
async function showSearch(text) {
  const query = decodeURIComponent(text || "").trim();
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

    const places = data.results ?? [];

    sortByPopulation(places);

    console.log(`найдено: ${places.length}`);

    console.log(`найдено: ${places.length}`);

    if (places.length === 0) {
      show("Поиск места", form, message(`По запросу «${query}» ничего не найдено.`));
    } else {
      const list = el("ul", "city-list");
      const links = [];

      for (const p of places) {
        const item = el("li");
        const link = placeLink(p);

        links.push(link);

        item.append(link);
        list.append(item);
      }

      show("Поиск места", form, list);
      await addTemps(places, links);
    }
  } catch (error) {
    if (location.hash !== myHash) {
      return;
    }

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
    slug: "place",
    name: decodeURIComponent(name || "Место"),
    lat: Number(lat),
    lon: Number(lon),
  };

  if (Number.isNaN(place.lat) || Number.isNaN(place.lon)) {
    showNotFound();
    return;
  }

  const myHash = location.hash;

  show(place.name, message("Загружаем погоду…", "loading"));

  try {
    const data = await getWeather(place);

    if (location.hash !== myHash) {
      return;
    }

    show(place.name, weatherCard(data));
  } catch (error) {
    if (location.hash !== myHash) {
      return;
    }

    const text = `Не удалось загрузить погоду: ${error.message}`;

    show(place.name, message(text, "error"), retryButton());
  }
}

ROUTES.place = showPlace;

// ===== Подсказки при вводе =====
let hintTimer = null;

async function showHints(input, box) {
  const query = input.value.trim();

  box.innerHTML = "";

  if (query.length < 2) {
    return;
  }

  console.log(`подсказки: ${query}`);

  try {
    const data = await searchPlaces(query);

    if (input.value.trim() !== query) {
      return;
    }

    // Показываем первые 3 результата
    (data.results ?? []).slice(0, 3).forEach((p) => {
      const item = el("li");

      item.append(placeLink(p));
      box.append(item);
    });
  } catch (error) {
    console.log(`подсказки не загрузились: ${error.message}`);
  }
}

// ===== Сортировка мест по населению =====
function sortByPopulation(places) {
  places.sort((a, b) => (b.population ?? 0) - (a.population ?? 0));

  for (const p of places) {
    const people = p.population?.toLocaleString("ru-RU") ?? "нет данных";

    p.admin1 = `${p.admin1 ?? "регион не указан"} · население ${people}`;
  }

  console.log(`порядок: ${places.map((p) => p.country).join(", ")}`);
}

// ===== Дополнительные функции для температур =====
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

  // Получаем прогнозы для всех найденных мест
  const requests = places.map((p) => getWeather(placeCity(p)));

  const all = await Promise.all(requests);

  if (location.hash !== myHash) {
    return;
  }

  const temps = all.map((d) => Math.round(d.current.temperature_2m));

  console.log("Температуры:", temps);
  console.log("Ссылки:", links);

  links.forEach((link, i) => {
    const span = el("span", "place-temp", `${temps[i]}°C`);

    link.prepend(span);
  });

  console.log(`температуры: ${temps.join(", ")}`);
}

// ===== Запуск приложения =====
console.log("Экраны готовы");

// Следим за изменением маршрута
window.addEventListener("hashchange", router);

// Запускаем роутер только после создания всех маршрутов
router();
