/**
 * @file Content script loader that seeds the main-world storage cache, injects
 * `content.js`, and bridges `window.postMessage` storage requests to extension
 * local storage.
 */

// 1. Get initial storage snapshot, inject cache into page, then inject content.js
const extStorage =
  typeof browser !== "undefined" && browser.storage
    ? browser.storage.local
    : chrome.storage.local;

extStorage.get(null, (items) => {
  const initScript = document.createElement("script");
  initScript.textContent = `window.__DURENDAL_STORAGE_CACHE__ = ${JSON.stringify(items || {})};`;
  (document.head || document.documentElement).appendChild(initScript);
  initScript.remove();

  const s = document.createElement("script");
  s.src = chrome.runtime.getURL("content.js");
  (document.head || document.documentElement).appendChild(s);
});

// 2. Bridge storage between page window (main world) and extension storage
window.addEventListener("message", (event) => {
  if (event.source !== window || !event.data) {
    return;
  }

  if (event.data.type === "DURENDAL_STORAGE_GET_ALL") {
    const { id } = event.data;
    extStorage.get(null, (items) => {
      window.postMessage(
        {
          type: "DURENDAL_STORAGE_GET_ALL_RESPONSE",
          id: id,
          items: items || {},
        },
        "*"
      );
    });
    return;
  }

  if (event.data.type === "DURENDAL_STORAGE_SET") {
    const { items } = event.data;
    if (items) {
      extStorage.set(items);
    }
    return;
  }

  if (event.data.type === "DURENDAL_STORAGE_REMOVE") {
    const { keys } = event.data;
    if (keys) {
      extStorage.remove(keys);
    }
    return;
  }

  if (event.data.type === "DURENDAL_STORAGE_CLEAR") {
    extStorage.clear();
    return;
  }
});
