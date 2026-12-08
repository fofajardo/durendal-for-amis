/**
 * @file Warning banner displaying active GPA/plan modifiers (plan mode, mock
 * datasets, planned grades, and hidden courses).
 */

import { getValSilent, getAllEntries } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { Icon } from "#core/ui.js";
import van from "vanjs-core";

const { div, h4, ul, li, strong } = van.tags;

/**
 * Builds a warning banner listing any active modifiers affecting displayed GPA
 * or grade calculations, or returns `null` if no modifiers are active.
 *
 * @returns The warning banner element, or `null` when no modifiers apply.
 */
export function renderActiveModifiersWarning() {
  let planMode = Boolean(getValSilent("plan_mode"));
  let applyInNonPlan = Boolean(getValSilent("apply_hidden_in_non_plan"));
  let testGradesDataset = getValSilent("test_grades_dataset") || "default";
  let selectedCurriculum = getValSilent(StorageKeys.SELECTED_CURRICULUM);
  let curriculumId = selectedCurriculum?.curriculum_id || 0;
  let ignoredKey = "ignored_grades_" + curriculumId;
  let ignoredList = [];
  try {
    let stored = getValSilent(ignoredKey);
    if (stored) {
      ignoredList = typeof stored === "string" ? JSON.parse(stored) : stored;
    }
  } catch (e) {
    // Ignore
  }
  if (!Array.isArray(ignoredList)) {
    ignoredList = [];
  }

  let plannedGradesCount = 0;
  if (selectedCurriculum) {
    const allEntries = getAllEntries();
    const plannedGradePrefix = `planned_grade_${curriculumId}_`;
    for (const entry of allEntries) {
      if (entry.key && entry.key.startsWith(plannedGradePrefix)) {
        let val = entry.value;
        if (val && String(val).trim() !== "") {
          plannedGradesCount++;
        }
      }
    }
  }

  let activeChangeNodes = [];
  if (planMode) {
    activeChangeNodes.push(
      li({ class: "text-sm mt-0.5" }, "Plan Mode is active.")
    );
    if (testGradesDataset !== "default") {
      activeChangeNodes.push(
        li(
          { class: "text-sm mt-0.5" },
          "Using mock grades dataset: ",
          strong(testGradesDataset),
          "."
        )
      );
    }
    if (plannedGradesCount > 0) {
      activeChangeNodes.push(
        li(
          { class: "text-sm mt-0.5" },
          "Included ",
          strong(String(plannedGradesCount)),
          " planned grade(s) in GPA."
        )
      );
    }
  }
  if ((planMode || applyInNonPlan) && ignoredList.length > 0) {
    activeChangeNodes.push(
      li(
        { class: "text-sm mt-0.5" },
        "Excluded ",
        strong(String(ignoredList.length)),
        " hidden course(s) from GPA."
      )
    );
  }

  if (activeChangeNodes.length === 0) {
    return null;
  }

  return div(
    {
      class:
        "mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 flex items-start gap-3 shadow-sm",
    },
    Icon({
      icon: "lucide:alert-triangle",
      width: "20",
      height: "20",
      class: "text-amber-600 shrink-0 mt-0.5",
    }),
    div(
      h4(
        { class: "font-bold text-amber-900 text-base mb-1" },
        "The following modifiers are active:"
      ),
      ul(
        { class: "list-disc list-inside space-y-1 text-amber-800" },
        ...activeChangeNodes
      )
    )
  );
}
