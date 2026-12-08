/**
 * @file Injects the "Set My Curriculum" button and selection modal into the AMIS curriculums page.
 */

import { getValSilent, setVal } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { showAlert } from "#core/modals.js";
import { Icon } from "#core/ui.js";
import type { Curriculum, CurriculumsResponse } from "#types/plan.js";
import van from "vanjs-core";

const { dialog: vanDialog, div, h2, button, span } = van.tags;

/**
 * Polls the DOM for the filter button and injects a "Set My Curriculum" button beside it.
 *
 * @param curriculumsData - Optional curriculums API response to pass to the modal.
 */
export function showCurriculumButton(
  curriculumsData?: CurriculumsResponse | null
) {
  if (document.getElementById("damis-set-curriculum-btn")) {
    return;
  }

  let attempts = 0;
  const interval = setInterval(function () {
    attempts++;
    const buttons = Array.from(document.querySelectorAll("button"));
    const mainFilterBtn = buttons.find(function (b) {
      if (!b.textContent.includes("Apply Filter")) {
        return false;
      }
      if (b.closest('[role="dialog"]') || b.closest("dialog")) {
        return false;
      }
      return true;
    });

    if (mainFilterBtn) {
      clearInterval(interval);
      if (document.getElementById("damis-set-curriculum-btn")) {
        return;
      }

      const filterWrapper = mainFilterBtn.parentElement;
      if (filterWrapper) {
        const btn = button(
          {
            id: "damis-set-curriculum-btn",
            class: "damis-inline-btn",
            onclick: function () {
              showCurriculumModal(curriculumsData);
            },
          },
          Icon({ icon: "mdi:school", width: "16", height: "16" }),
          span("Set My Curriculum")
        );

        const btnWrapper = div(
          { class: "damis-set-curriculum-wrapper mt-2 ml-2" },
          btn
        );

        filterWrapper.parentNode.insertBefore(
          btnWrapper,
          filterWrapper.nextSibling
        );
      }
    }

    if (attempts >= 50) {
      clearInterval(interval);
    }
  }, 100);
}

/**
 * Opens a modal dialog allowing the student to pick and save their active curriculum.
 *
 * @param curriculumsData - Optional curriculums API response used if no cached list exists.
 */
export function showCurriculumModal(
  curriculumsData?: CurriculumsResponse | null
) {
  let existingDialog = document.getElementById("damis-curriculum-dialog");
  if (existingDialog) {
    existingDialog.remove();
  }

  let activeId = getValSilent(StorageKeys.SELECTED_CURRICULUM_ID);

  let curriculumsList: Curriculum[] = [];
  let cached = getValSilent(StorageKeys.CURRICULUMS);
  if (cached && cached.curriculums && cached.curriculums.data) {
    curriculumsList = cached.curriculums.data;
  } else if (
    curriculumsData &&
    curriculumsData.curriculums &&
    curriculumsData.curriculums.data
  ) {
    curriculumsList = curriculumsData.curriculums.data;
  }

  let selectedId = activeId ? parseInt(activeId) : null;
  let cardOptionNodes: HTMLElement[] = [];

  if (curriculumsList.length === 0) {
    cardOptionNodes.push(
      div(
        { class: "text-center py-4 text-gray-500" },
        "No curriculums loaded. Please wait or load the curriculums page."
      ) as HTMLElement
    );
  } else {
    for (let curr of curriculumsList) {
      let activeClass =
        activeId && parseInt(activeId) === curr.curriculum_id ? "active" : "";
      let cardEl = div(
        {
          class: `damis-card-option ${activeClass}`.trim(),
          "data-id": String(curr.curriculum_id),
          onclick: function () {
            for (let c of cardOptionNodes) {
              c.classList.remove("active");
            }
            cardEl.classList.add("active");
            selectedId = Number(curr.curriculum_id);
          },
        },
        div({ class: "damis-card-title" }, curr.name),
        div({ class: "damis-card-subtitle" }, `Code: ${curr.code}`)
      ) as HTMLElement;
      cardOptionNodes.push(cardEl);
    }
  }

  let dialog: HTMLDialogElement;
  const closeDialog = () => {
    dialog.close();
    dialog.remove();
  };

  const closeBtn = button(
    {
      class: "damis-dialog-close",
      "aria-label": "Close dialog",
      onclick: closeDialog,
    },
    "×"
  );
  const cancelBtn = button(
    {
      class: "damis-btn damis-btn-secondary",
      id: "damis-dialog-cancel",
      onclick: closeDialog,
    },
    "Cancel"
  );
  const saveBtn = button(
    {
      class: "damis-btn damis-btn-primary",
      id: "damis-dialog-save",
      onclick: async function () {
        if (!selectedId) {
          await showAlert("Please select a curriculum first.", "Warning");
          return;
        }

        let selectedObj = curriculumsList.find(
          (c: Curriculum) => c.curriculum_id === selectedId
        );
        if (selectedObj) {
          await selectCurriculum(selectedId, selectedObj);
          closeDialog();
        } else {
          await showAlert(
            "Selected curriculum not found in the list.",
            "Error"
          );
        }
      },
    },
    "Save Curriculum"
  );

  dialog = vanDialog(
    {
      id: "damis-curriculum-dialog",
      class: "damis-dialog",
      closedby: "any",
      "aria-labelledby": "damis-dialog-title",
    },
    div(
      { class: "damis-dialog-header" },
      h2(
        { id: "damis-dialog-title", class: "damis-dialog-title" },
        "Set My Curriculum"
      ),
      closeBtn
    ),
    div(
      { class: "damis-dialog-body" },
      div({ class: "damis-options-list" }, ...cardOptionNodes)
    ),
    div({ class: "damis-dialog-footer" }, cancelBtn, saveBtn)
  );

  document.body.appendChild(dialog);

  // Fallback for browsers without closedby support
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) {
        return;
      }
      const rect = dialog.getBoundingClientRect();
      const isDialogContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (isDialogContent) {
        return;
      }
      dialog.close();
    });
  }

  dialog.showModal();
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
