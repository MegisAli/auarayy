// js/ui.js — помощники вывода: элементы, экран, сообщения

const view = document.querySelector("#view");

export function el(tag, className, text) {
  const node = document.createElement(tag);

  if (className) {
    node.className = className;
  }

  if (text !== undefined) {
    node.textContent = text;
  }

  return node;
}

export function show(title, ...nodes) {
  view.innerHTML = "";
  view.append(el("h2", "view-title", title), ...nodes);
}

export function message(text, kind) {
  return el("p", `message ${kind || ""}`, text);
}

// Кнопка «Повторить» — просим роутер перерисовать экран
export function retryButton() {
  const btn = el("button", "btn", "Повторить");

  btn.addEventListener("click", () => {
    window.dispatchEvent(new Event("hashchange"));
  });

  return btn;
}
