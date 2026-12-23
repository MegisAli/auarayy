// js/geo.js — где пользователь: координаты, расстояние, разрешение
const GEO_TEXT = {
  1: "Доступ к местоположению запрещён. Разреши его в настройках браузера.",
  2: "Не удалось определить местоположение. Попробуй ещё раз.",
  3: "Время ожидания геолокации истекло. Попробуй ещё раз.",
};

export function getPosition() {
  if (!("geolocation" in navigator)) {
    return Promise.reject(new Error("Браузер не умеет определять местоположение."));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(toPlace(pos)),
      (error) => reject(new Error(GEO_TEXT[error.code] || error.message)),
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  });
}

// Координаты до сотых (~1 км): для погоды хватит
function toPlace(pos) {
  return {
    lat: Number(pos.coords.latitude.toFixed(2)),
    lon: Number(pos.coords.longitude.toFixed(2)),
    accuracy: Math.round(pos.coords.accuracy),
  };
}

// Расстояние между двумя точками в километрах
export function distanceKm(a, b) {
  const R = 6371;
  const rad = (deg) => (deg * Math.PI) / 180;

  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);

  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);

  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(h));
}
// Найти ближайший город
export function nearest(pos, list) {
  let best = null;

  for (const city of list) {
    const km = distanceKm(pos, city);

    if (best === null || km < best.km) {
      best = { city, km };
    }
  }

  return {
    city: best.city,
    km: Math.round(best.km),
  };
}

// Проверить разрешение на геолокацию
export async function permissionState() {
  if (!navigator.permissions?.query) {
    return "prompt";
  }

  try {
    const result = await navigator.permissions.query({
      name: "geolocation",
    });

    return result.state;
  } catch {
    return "prompt";
  }
}

// Следить за изменением местоположения
export function watchPlace(onPlace, onError) {
  if (!("geolocation" in navigator)) {
    onError(new Error("Браузер не умеет определять местоположение."));
    return () => {};
  }

  const id = navigator.geolocation.watchPosition(
    (pos) => onPlace(toPlace(pos)),
    (error) => onError(new Error(GEO_TEXT[error.code] || error.message)),
    {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0,
    },
  );

  return () => navigator.geolocation.clearWatch(id);
}
