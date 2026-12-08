/**
 * @file Injects per-row "Set" buttons beside the "View" button in the AMIS curriculums table.
 */

import { getValSilent, setVal } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { showAlert } from "#core/modals.js";
import type { Curriculum, CurriculumsResponse } from "#types/plan.js";
import van from "vanjs-core";

const { button } = van.tags;

let latestCurriculumsList: Curriculum[] = [];
let activeObserver: MutationObserver | null = null;
let activeInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Finds the curriculums table body containing row "View" buttons.
 *
 * @returns The matching `<tbody>` element, or `null` if not yet rendered.
 */
function findCurriculumsTableBody(): HTMLTableSectionElement | null {
  const bodies = Array.from(document.querySelectorAll("tbody"));
  for (const tbody of bodies) {
    if (tbody.closest('[role="dialog"]') || tbody.closest("dialog")) {
      continue;
    }
    const hasViewBtn = Array.from(tbody.querySelectorAll("button")).some(
      (b) => {
        return b.textContent?.trim() === "View";
      }
    );
    if (hasViewBtn) {
      return tbody;
    }
  }
  return null;
}

/**
 * Creates a "Set" or "Selected" button for a single curriculum row.
 *
 * @param curr - The curriculum object for the row.
 * @param isActive - Whether this curriculum is currently selected.
 * @param onUpdated - Callback invoked after the user selects this curriculum.
 * @returns The constructed button element.
 */
function createRowButton(
  curr: Curriculum,
  isActive: boolean,
  onUpdated: () => void
): HTMLButtonElement {
  return button(
    {
      type: "button",
      class: isActive
        ? "damis-set-curr-row-btn damis-btn damis-btn-secondary"
        : "damis-set-curr-row-btn damis-inline-btn",
      style: "padding: 0.45rem 0.75rem; font-size: 0.875rem;",
      title: isActive
        ? "Currently set as your curriculum"
        : `Set ${curr.name} as your curriculum`,
      onclick: async function (e: MouseEvent) {
        e.stopPropagation();
        await selectCurriculum(curr.curriculum_id, curr);
        onUpdated();
      },
    },
    isActive ? "Selected" : "Use"
  );
}

/**
 * Injects or refreshes per-row curriculum selection buttons beside each "View" button.
 *
 * @param tbody - The curriculums table body element.
 */
function injectRowButtons(tbody: HTMLTableSectionElement): void {
  const activeId = getValSilent(StorageKeys.SELECTED_CURRICULUM_ID);
  const rows = Array.from(tbody.querySelectorAll("tr"));

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const curr = latestCurriculumsList[i];
    if (!curr) {
      continue;
    }

    const existing = row.querySelector(".damis-set-curr-row-btn");
    if (existing) {
      existing.remove();
    }

    const viewBtn = Array.from(row.querySelectorAll("button")).find((b) => {
      return b.textContent?.trim() === "View";
    });
    if (!viewBtn || !viewBtn.parentElement) {
      continue;
    }

    const actionContainer = viewBtn.parentElement;
    actionContainer.style.display = "flex";
    actionContainer.style.alignItems = "center";
    actionContainer.style.justifyContent = "center";
    actionContainer.style.gap = "0.5rem";

    const isActive =
      activeId !== null &&
      activeId !== undefined &&
      Number(activeId) === Number(curr.curriculum_id);

    const setBtn = createRowButton(curr, isActive, () => {
      injectRowButtons(tbody);
    });

    actionContainer.insertBefore(setBtn, viewBtn.nextSibling);
  }
}

/**
 * Polls the DOM for the curriculums table and injects per-row "Set" buttons beside each "View" button.
 *
 * @param curriculumsData - Optional curriculums API response containing the visible page's rows.
 */
export function showCurriculumButton(
  curriculumsData?: CurriculumsResponse | null
) {
  if (curriculumsData?.curriculums?.data) {
    latestCurriculumsList = curriculumsData.curriculums.data;
  } else {
    const cached = getValSilent(StorageKeys.CURRICULUMS);
    if (cached?.curriculums?.data) {
      latestCurriculumsList = cached.curriculums.data;
    }
  }

  if (latestCurriculumsList.length === 0) {
    return;
  }

  if (activeInterval !== null) {
    clearInterval(activeInterval);
    activeInterval = null;
  }

  let attempts = 0;
  activeInterval = setInterval(function () {
    attempts++;
    const tbody = findCurriculumsTableBody();
    if (tbody) {
      if (activeInterval !== null) {
        clearInterval(activeInterval);
        activeInterval = null;
      }
      injectRowButtons(tbody);

      if (activeObserver) {
        activeObserver.disconnect();
        activeObserver = null;
      }

      activeObserver = new MutationObserver(() => {
        if (!tbody.isConnected) {
          if (activeObserver) {
            activeObserver.disconnect();
            activeObserver = null;
          }
          return;
        }
        if (activeObserver) {
          activeObserver.disconnect();
        }
        injectRowButtons(tbody);
        if (activeObserver) {
          activeObserver.observe(tbody, { childList: true, subtree: false });
        }
      });
      activeObserver.observe(tbody, { childList: true, subtree: false });
      return;
    }

    if (attempts >= 50) {
      if (activeInterval !== null) {
        clearInterval(activeInterval);
        activeInterval = null;
      }
    }
  }, 100);
}

/**
 * Persists the selected curriculum ID and object to storage and displays a confirmation alert.
 *
 * @param id - The selected curriculum ID.
 * @param curriculumObj - The full curriculum metadata object.
 */
export async function selectCurriculum(
  id: number | string,
  curriculumObj: Curriculum
) {
  setVal(StorageKeys.SELECTED_CURRICULUM_ID, id);
  setVal(StorageKeys.SELECTED_CURRICULUM, JSON.stringify(curriculumObj));

  await showAlert(
    `Curriculum successfully set to: ${curriculumObj.name}!`,
    "Success"
  );
}
