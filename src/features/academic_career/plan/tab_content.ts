/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Tools menu.
 */

import { getValSilent, removeVal, setVal } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { showConfirm } from "#core/modals.js";
import { getIgnoredGradesList } from "#core/course_utils.js";
import {
  getCurriculumChecklist,
  groupChecklistCourses,
} from "./curriculum_checklist.js";
import { updateHonorsCalculator } from "./honors_calculator.js";
import { openGradeModal } from "./grade_modal.js";
import { openPlanModal } from "./course_picker_modal.js";
import { refreshAcademicCareer } from "#features/academic_career/academic_career_page.js";
import {
  clearPlannedCourse,
  getActiveGradesData,
  removeIgnoredGrade,
  resetPlanData,
  toggleIgnoredGrade,
} from "./plan_storage.js";
import { renderProgressCard } from "./progress_card.js";
import { createToolsDropdown } from "./tools_card.js";
import { renderHiddenCoursesTable } from "./hidden_courses_table.js";
import { renderPlanTable } from "./plan_table.js";
import { Icon, renderEmptyState } from "#core/ui.js";
import van from "vanjs-core";
import type { StudentGradeTerm } from "#types/plan.js";

const { div, span, strong } = van.tags;

/**
 * Renders the Plan subtab into `parentContainer`, including the completion
 * progress card, expandable Latin honors calculator, curriculum checklist table,
 * hidden-courses panel, and Tools dropdown menu.
 *
 * @param parentContainer - Target element for the Plan tab content.
 * @param gradesRaw - Raw student grade records grouped by term.
 */
export function renderPlanTab(
  parentContainer: HTMLElement,
  gradesRaw: StudentGradeTerm[]
) {
  let selectedCurriculum = getValSilent(StorageKeys.SELECTED_CURRICULUM);
  if (!selectedCurriculum) {
    parentContainer.appendChild(
      renderEmptyState({
        icon: "lucide:book-open",
        title: "No curriculum selected.",
        subtitle: span(
          "Please search for your curriculum under Academic Catalog → Curriculum List and click ",
          strong("Use"),
          " beside it."
        ),
        className: "damis-curr-empty",
      })
    );
    return;
  }

  let planMode = Boolean(getValSilent("plan_mode"));
  let hiddenCoursesVisible = false;
  let applyInNonPlan = Boolean(getValSilent("apply_hidden_in_non_plan"));
  let testGradesDataset = getValSilent("test_grades_dataset") || "default";
  let checklist = getCurriculumChecklist(selectedCurriculum, gradesRaw);
  let groupedChecklist = groupChecklistCourses(checklist);
  let showCompleted = Boolean(getValSilent("show_completed_courses"));
  let rawFailed = getValSilent("show_failed_attempts");
  let showFailedAttempts =
    rawFailed === null || rawFailed === undefined ? true : Boolean(rawFailed);
  let showGradesInsteadOfUnits = Boolean(
    getValSilent("show_grades_instead_of_units")
  );

  let curriculumId = selectedCurriculum?.curriculum_id || 0;
  let ignoredList = getIgnoredGradesList(curriculumId);

  let container = document.createElement("div");
  container.className = "damis-plan-root";

  let toolsDropdown = createToolsDropdown({
    planMode,
    testGradesDataset,
    showCompleted,
    showFailedAttempts,
    showGradesInsteadOfUnits,
    hiddenCoursesVisible,
    applyInNonPlan,
    ignoredCount: ignoredList.length,
  });

  let prog = selectedCurriculum.program || {};
  let detailsChildren = [
    div({ class: "damis-curr-name" }, selectedCurriculum.name || "N/A"),
  ];
  if (prog.title) {
    detailsChildren.push(
      div(
        { class: "damis-text-body damis-font-medium" },
        `${prog.title} (${prog.acronym || ""})`
      )
    );
  }
  detailsChildren.push(
    div(
      { class: "damis-curr-meta" },
      `${selectedCurriculum.code || "N/A"} - ${prog.college ? `${prog.college} - ${prog.career || ""}` : ""}`
    )
  );

  let headerDiv = div(
    { class: "damis-tab-header" },
    div(...detailsChildren),
    toolsDropdown
  );
  container.appendChild(headerDiv);

  let progressCardDiv = document.createElement("div");
  progressCardDiv.id = "damis-progress-card";
  container.appendChild(progressCardDiv);

  let tableDiv = document.createElement("div");
  container.appendChild(tableDiv);

  let hiddenCoursesHeading = document.createElement("h3");
  hiddenCoursesHeading.className = "damis-section-title damis-hidden";
  hiddenCoursesHeading.textContent = "Hidden Courses Taken";
  container.appendChild(hiddenCoursesHeading);

  let hiddenCoursesDiv = document.createElement("div");
  hiddenCoursesDiv.id = "damis-hidden-courses-section";
  container.appendChild(hiddenCoursesDiv);

  function runHonorsCalculator() {
    updateHonorsCalculator({
      planMode,
      curriculumId,
      gradesData: getActiveGradesData(planMode),
      grouped: groupedChecklist,
    });
  }

  progressCardDiv.addEventListener("click", function (e: MouseEvent) {
    let header = (e.target as HTMLElement | null)?.closest(
      "#damis-progress-header"
    );
    if (header) {
      let content = document.getElementById("damis-honors-calc-content");
      let chevron = document.getElementById("damis-honors-calc-chevron");
      if (content && chevron) {
        let isExpanded = Boolean(getValSilent("honors_calc_expanded"));
        if (isExpanded) {
          content.classList.add("damis-hidden");
          chevron.classList.remove("damis-chevron--open");
          setVal("honors_calc_expanded", false);
        } else {
          content.classList.remove("damis-hidden");
          chevron.classList.add("damis-chevron--open");
          setVal("honors_calc_expanded", true);
          runHonorsCalculator();
        }
      }
    }
  });

  renderProgressCard(progressCardDiv, groupedChecklist, planMode);
  renderPlanTable(tableDiv, groupedChecklist, {
    curriculumId,
    planMode,
    showCompleted,
    showFailedAttempts,
    showGradesInsteadOfUnits,
    ignoredList,
  });
  parentContainer.appendChild(container);
  runHonorsCalculator();

  container.addEventListener("click", function (e: MouseEvent) {
    const target = e.target as HTMLElement | null;
    if (!target) {
      return;
    }

    let selectBtn = target.closest(".damis-select-course-btn");
    let clearBtn = target.closest(".damis-clear-course-btn");
    let gradeBtn = target.closest(".damis-set-planned-grade-btn");
    let hideBtn = target.closest(".damis-hide-grade-btn");
    let restoreBtn = target.closest(".damis-restore-grade-btn");

    if (selectBtn) {
      openPlanModal({
        year: selectBtn.getAttribute("data-year") || "",
        sem: selectBtn.getAttribute("data-sem") || "",
        type: selectBtn.getAttribute("data-type") || "",
        index: selectBtn.getAttribute("data-index") || "",
        currentPlanned: selectBtn.getAttribute("data-planned"),
        selectedCurriculum,
        gradesRaw,
        onSave: refreshAcademicCareer,
      });
      return;
    }

    if (clearBtn) {
      clearPlannedCourse(
        curriculumId,
        clearBtn.getAttribute("data-year"),
        clearBtn.getAttribute("data-sem"),
        clearBtn.getAttribute("data-type"),
        clearBtn.getAttribute("data-index"),
        clearBtn.getAttribute("data-course-id") || ""
      );
      refreshAcademicCareer();
      return;
    }

    if (gradeBtn) {
      let rawGroupCourses = gradeBtn.getAttribute("data-group-courses");
      let groupCourses;
      if (rawGroupCourses) {
        try {
          groupCourses = JSON.parse(rawGroupCourses);
        } catch (err) {
          groupCourses = undefined;
        }
      }
      openGradeModal({
        year: gradeBtn.getAttribute("data-year"),
        sem: gradeBtn.getAttribute("data-sem"),
        type: gradeBtn.getAttribute("data-type"),
        index: gradeBtn.getAttribute("data-index"),
        courseId: gradeBtn.getAttribute("data-course-id"),
        currentGrade: gradeBtn.getAttribute("data-grade") || "",
        defaultUnits: gradeBtn.getAttribute("data-units"),
        isNonGpa: gradeBtn.getAttribute("data-non-gpa") === "true",
        groupCourses,
        selectedCurriculum,
        onSave: refreshAcademicCareer,
      });
      return;
    }

    if (hideBtn) {
      ignoredList = toggleIgnoredGrade(
        curriculumId,
        ignoredList,
        hideBtn.getAttribute("data-course-id"),
        hideBtn.getAttribute("data-term-code"),
        hideBtn.getAttribute("data-grade") || ""
      );
      refreshAcademicCareer();
      return;
    }

    if (restoreBtn) {
      ignoredList = removeIgnoredGrade(
        curriculumId,
        ignoredList,
        restoreBtn.getAttribute("data-course-id"),
        restoreBtn.getAttribute("data-term-code"),
        restoreBtn.getAttribute("data-grade") || ""
      );
      refreshAcademicCareer();
      return;
    }

    let menuBtn = target.closest(
      "#damis-plan-tools-menu button"
    ) as HTMLButtonElement | null;
    if (!menuBtn) {
      return;
    }

    if (menuBtn.id === "damis-show-completed-checkbox") {
      setVal("show_completed_courses", !showCompleted);
      refreshAcademicCareer();
    } else if (menuBtn.id === "damis-show-failed-checkbox") {
      setVal("show_failed_attempts", !showFailedAttempts);
      refreshAcademicCareer();
    } else if (menuBtn.id === "damis-show-grades-checkbox") {
      setVal("show_grades_instead_of_units", !showGradesInsteadOfUnits);
      refreshAcademicCareer();
    } else if (menuBtn.id === "damis-show-hidden-checkbox") {
      hiddenCoursesVisible = ignoredList.length > 0 && !hiddenCoursesVisible;
      menuBtn.setAttribute("aria-checked", String(hiddenCoursesVisible));
      let checkEl = menuBtn.querySelector(".damis-dropdown-check");
      if (checkEl) {
        checkEl.replaceChildren(
          ...(hiddenCoursesVisible
            ? [Icon({ icon: "lucide:check", width: "16", height: "16" })]
            : [])
        );
      }
      renderHiddenCoursesTable(
        hiddenCoursesHeading,
        hiddenCoursesDiv,
        ignoredList,
        hiddenCoursesVisible,
        planMode
      );
    } else if (menuBtn.id === "damis-apply-hidden-checkbox") {
      setVal("apply_hidden_in_non_plan", !applyInNonPlan);
      refreshAcademicCareer();
    } else if (menuBtn.id === "damis-plan-mode-checkbox") {
      setVal("plan_mode", !planMode);
      refreshAcademicCareer();
    } else if (menuBtn.id === "damis-test-grades-empty-toggle") {
      setVal(
        "test_grades_dataset",
        testGradesDataset === "empty" ? "default" : "empty"
      );
      refreshAcademicCareer();
    } else if (menuBtn.id === "damis-clear-plan-data-btn") {
      showConfirm(
        "This will remove planned courses, planned grades, and plan mode preferences for the selected curriculum. This action cannot be undone.",
        "Reset Plan Data"
      ).then(function (confirmed) {
        if (confirmed) {
          resetPlanData(curriculumId);
          refreshAcademicCareer();
        }
      });
    } else if (menuBtn.id === "damis-clear-curriculum-btn") {
      showConfirm(
        "Are you sure you want to clear your selected curriculum? This will reset the remaining courses checklist."
      ).then(function (confirmed) {
        if (confirmed) {
          removeVal(StorageKeys.SELECTED_CURRICULUM_ID);
          removeVal(StorageKeys.SELECTED_CURRICULUM);
          refreshAcademicCareer();
        }
      });
    }
  });
}
