const DEMO = false;
const API = "https://api.open-meteo.com/v1/forecast";
const FIELDS = ["temperature_2m", "relative_humidity_2m", "weather_code", "wind_speed_10m"];

function buildUrl(city) {
  const params = new URLSearchParams({
    latitude: city.lat,
    longitude: city.lon,
    current: FIELDS.join(","),
    timezone: "auto",
  });
  return `${API}?${params}`;
}

const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";

const DAILY = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_probability_max",
];

function buildForecastUrl(city) {
  const params = new URLSearchParams({
    latitude: city.lat,
    longitude: city.lon,
    daily: DAILY.join(","),
    forecast_days: 7,
    timezone: "auto",
  });
  return `${API}?${params}`;
}

const cache = new Map(); // адрес → { time, data }
const TEN_MINUTES = 10 * 60 * 1000;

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

async function getJson(url) {
  const saved = cache.get(url);
  if (saved !== undefined && Date.now() - saved.time < TEN_MINUTES) {
    console.log(`из кэша: ${url}`);
    return saved.data;
  }
  console.log(`запрос: ${url}`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`сервер ответил ${response.status}`);
  }
  const data = await response.json();
  cache.set(url, { time: Date.now(), data: data });
  return data;
}

export async function getWeather(city) {
  let url = buildUrl(city);

  if (DEMO) {
    url = `demo/${city.slug}.json`;
  }

  console.log(`запрос: ${url}`);

  return getJson(url);
}

export async function searchPlaces(name) {
  const params = new URLSearchParams({
    name: name,
    count: 5,
    language: "ru",
    format: "json",
  });

  let url = `${GEO_API}?${params}`;

  if (DEMO) {
    url = "demo/search.json";
  }

  console.log(`запрос: ${url}`);

  const data = await getJson(url);

  if (DEMO) {
    return data[name.toLowerCase()] || {};
  }

  return data;
}
export async function getForecast(city) {
  let url = buildForecastUrl(city);

  if (DEMO) {
    url = `demo/week-${city.slug}.json`;
  }

  console.log(`прогноз: ${url}`);

  return getJson(url);
}
