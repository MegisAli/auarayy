// js/storage.js — избранное в localStorage
const FAV_KEY = "favorites"; // без export: ключ знает только этот файл
export function loadFavorites() {
  try {
    const list = JSON.parse(localStorage.getItem(FAV_KEY));
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
}
export function saveFavorites(list) {
  localStorage.setItem(FAV_KEY, JSON.stringify(list));
  console.log(`в избранном: ${list.length}`);
}
export function isFavorite(hash) {
  const favorites = loadFavorites();
  return favorites.some((item) => item.slug === hash);
}
// js/main.js:
