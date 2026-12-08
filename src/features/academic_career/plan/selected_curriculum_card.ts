/**
 * @file Selected curriculum summary card with a clear-curriculum action for the
 * Plan subtab.
 */

import { getValSilent, removeVal } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { showConfirm } from "#core/modals.js";
import { renderAcademicCareerTabs } from "#features/academic_career/academic_career_page.js";
import { renderEmptyState } from "#core/ui.js";
import van from "vanjs-core";

const { div, button, span, strong } = van.tags;

/**
 * Renders the currently selected curriculum summary card into `container` (with
 * a button to clear it), or an empty state prompting the user to select one.
 *
 * @param container - Target element to append the curriculum card or empty state to.
 */
export function renderSelectedCurriculumCard(container: HTMLElement) {
  let selectedCurriculum = getValSilent(StorageKeys.SELECTED_CURRICULUM);
  if (selectedCurriculum) {
    let prog = selectedCurriculum.program || {};

    let clearBtn = button(
      { id: "damis-clear-curriculum-btn", class: "damis-btn damis-btn-danger" },
      "Clear Curriculum"
    );

    let detailsChildren = [
      div(
        { class: "text-lg font-bold text-gray-800" },
        selectedCurriculum.name || "N/A"
      ),
    ];

    if (prog.title) {
      detailsChildren.push(
        div(
          { class: "font-medium text-gray-700" },
          `${prog.title} (${prog.acronym || ""})`
        )
      );
    }

    detailsChildren.push(
      div(
        { class: "text-gray-500 mt-1" },
        `${selectedCurriculum.code || "N/A"} - ${prog.college ? `${prog.college} - ${prog.career || ""}` : ""}`
      )
    );

    let cardDiv = div(
      div({ class: "damis-curriculum-card" }, div(...detailsChildren), clearBtn)
    );

    clearBtn.addEventListener("click", async function () {
      let confirmed = await showConfirm(
        "Are you sure you want to clear your selected curriculum? This will reset the remaining courses checklist."
      );
      if (confirmed) {
        removeVal(StorageKeys.SELECTED_CURRICULUM_ID);
        removeVal(StorageKeys.SELECTED_CURRICULUM);
        let mainContainer = document.getElementById(
          "damis-academic-career-content"
        );
        if (mainContainer) {
          renderAcademicCareerTabs(mainContainer);
        }
      }
    });

    container.appendChild(cardDiv);
  } else {
    container.appendChild(
      renderEmptyState({
        icon: "lucide:book-open",
        title: "No curriculum selected.",
        subtitle: span(
          "Please search for your curriculum under Academic Catalog → Curriculum List and click ",
          strong("Set My Curriculum"),
          " on that page."
        ),
        className: "mb-6",
      })
    );
  }
}
