/**
 * @file Formats numeric values in AMIS SET Results (summary cards and Mean
 * column) according to the configured decimal places setting.
 */

import { registerResponseHook } from "#core/response_interceptor.js";
import { getSetDecimalPlaces } from "#core/settings.js";

function formatSetResultsDom(): void {
  const decimals = getSetDecimalPlaces();

  // Format the 4 summary cards (skipping "Number of Respondents")
  const cards = document.querySelectorAll<HTMLElement>(
    "div.grid.grid-cols-2 > div.border-up-maroon"
  );
  for (const card of cards) {
    if (card.parentElement) {
      card.parentElement.classList.add("damis-set-summary-grid");
    }
    const labelEl = card.querySelector<HTMLElement>("div.text-sm");
    const valueEl = card.querySelector<HTMLElement>("span.text-2xl");
    if (!valueEl || valueEl.dataset.damisSetFormatted === "1") {
      continue;
    }
    const labelText = (labelEl?.textContent || "").trim().toLowerCase();
    if (labelText === "number of respondents") {
      valueEl.dataset.damisSetFormatted = "1";
      continue;
    }
    const num = parseFloat((valueEl.textContent || "").trim());
    if (!isNaN(num)) {
      valueEl.textContent = num.toFixed(decimals);
      valueEl.dataset.damisSetFormatted = "1";
    }
  }

  // Format the Mean column in the SET Results evaluation table
  const tables = document.querySelectorAll<HTMLTableElement>("table");
  for (const table of tables) {
    const headers = Array.from(table.querySelectorAll("thead td, thead th"));
    const meanColIndex = headers.findIndex(
      (h) => (h.textContent || "").trim().toLowerCase() === "mean"
    );
    if (meanColIndex === -1) {
      continue;
    }
    const rows = table.querySelectorAll("tbody tr");
    for (const row of rows) {
      const cells = row.querySelectorAll("td");
      const meanCell = cells[meanColIndex];
      if (!meanCell) {
        continue;
      }
      const spanEl =
        meanCell.querySelector<HTMLElement>("span") ||
        (meanCell as HTMLElement);
      if (spanEl.dataset.damisSetFormatted === "1") {
        continue;
      }
      const num = parseFloat((spanEl.textContent || "").trim());
      if (!isNaN(num)) {
        spanEl.textContent = num.toFixed(decimals);
        spanEl.dataset.damisSetFormatted = "1";
      }
    }
  }
}

let observer: MutationObserver | null = null;

function ensureObserver(): void {
  if (observer) {
    return;
  }
  observer = new MutationObserver(() => {
    formatSetResultsDom();
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

registerResponseHook((request) => {
  if (request.url.includes("/api/faculties/complete-set-results")) {
    ensureObserver();
    setTimeout(formatSetResultsDom, 50);
  }
});
