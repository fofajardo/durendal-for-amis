/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import { getValSilent, setVal } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { showConfirm } from "#core/modals.js";
import { getIgnoredGradesList } from "#core/course_utils.js";
import { getCurriculumChecklist } from "./curriculum_checklist.js";
import { updateHonorsCalculator } from "./honors_calculator.js";
import { openGradeModal } from "./grade_modal.js";
import { openPlanModal } from "./course_picker_modal.js";
import { refreshAcademicCareer } from "#features/academic_career/academic_career_page.js";
import {
  clearPlannedCourse,
  getActiveGradesData,
  resetPlanData,
} from "./plan_storage.js";
import { renderProgressCard } from "./progress_card.js";
import { renderToolsCard } from "./tools_card.js";
import { renderHiddenCoursesTable } from "./hidden_courses_table.js";
import { renderPlanTable } from "./plan_table.js";
import type { StudentGradeTerm } from "#types/plan.js";

/**
 * Renders the Plan subtab into `parentContainer`, including the completion
 * progress card, expandable Latin honors calculator, curriculum checklist table,
 * hidden-courses panel, and Plan Mode tool controls.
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
    return;
  }

  let container = document.createElement("div");
  container.className = "damis-plan-root";

  let heading = document.createElement("h3");
  heading.className = "damis-section-title";
  heading.textContent = "Course History";
  container.appendChild(heading);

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

  let toolsCardDiv = document.createElement("div");
  toolsCardDiv.id = "damis-tools-card";
  toolsCardDiv.className = "damis-tools-card";
  container.appendChild(toolsCardDiv);

  let planMode = Boolean(getValSilent("plan_mode"));
  let hiddenCoursesVisible = false;
  let applyInNonPlan = Boolean(getValSilent("apply_hidden_in_non_plan"));
  let testGradesDataset = getValSilent("test_grades_dataset") || "default";
  let checklist = getCurriculumChecklist(selectedCurriculum, gradesRaw);
  let showCompleted = Boolean(getValSilent("show_completed_courses"));
  let rawFailed = getValSilent("show_failed_attempts");
  let showFailedAttempts =
    rawFailed === null || rawFailed === undefined ? true : Boolean(rawFailed);
  let showGradesInsteadOfUnits = Boolean(
    getValSilent("show_grades_instead_of_units")
  );

  let curriculumId = selectedCurriculum?.curriculum_id || 0;
  let ignoredKey = "ignored_grades_" + curriculumId;
  let ignoredList = getIgnoredGradesList(curriculumId);

  function runHonorsCalculator() {
    updateHonorsCalculator({
      planMode,
      gradesData: getActiveGradesData(planMode),
      checklist,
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

  renderProgressCard(progressCardDiv, checklist, planMode);
  renderPlanTable(tableDiv, checklist, {
    curriculumId,
    planMode,
    showCompleted,
    showFailedAttempts,
    showGradesInsteadOfUnits,
    ignoredList,
  });
  renderToolsCard(toolsCardDiv, {
    planMode,
    testGradesDataset,
    showCompleted,
    showFailedAttempts,
    showGradesInsteadOfUnits,
    hiddenCoursesVisible,
    applyInNonPlan,
    ignoredCount: ignoredList.length,
  });
  parentContainer.appendChild(container);
  runHonorsCalculator();

  container.addEventListener("click", function (e: MouseEvent) {
    const target = e.target as HTMLElement | null;
    let selectBtn = target?.closest(".damis-select-course-btn");
    let clearBtn = target?.closest(".damis-clear-course-btn");
    let gradeBtn = target?.closest(".damis-set-planned-grade-btn");
    let clearPlanDataBtn = target?.closest("#damis-clear-plan-data-btn");
    let hideBtn = target?.closest(".damis-hide-grade-btn");
    let restoreBtn = target?.closest(".damis-restore-grade-btn");

    if (selectBtn) {
      openPlanModal({
        year: selectBtn.getAttribute("data-year"),
        sem: selectBtn.getAttribute("data-sem"),
        type: selectBtn.getAttribute("data-type"),
        index: selectBtn.getAttribute("data-index"),
        currentPlanned: selectBtn.getAttribute("data-planned"),
        selectedCurriculum,
        gradesRaw,
        onSave: refreshAcademicCareer,
      });
    } else if (clearBtn) {
      clearPlannedCourse(
        curriculumId,
        clearBtn.getAttribute("data-year"),
        clearBtn.getAttribute("data-sem"),
        clearBtn.getAttribute("data-type"),
        clearBtn.getAttribute("data-index"),
        clearBtn.getAttribute("data-course-id") || ""
      );
      refreshAcademicCareer();
    } else if (gradeBtn) {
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
    } else if (clearPlanDataBtn) {
      showConfirm(
        "This will remove planned courses, planned grades, and plan mode preferences for the selected curriculum. This action cannot be undone.",
        "Reset Plan Data"
      ).then(function (confirmed) {
        if (confirmed) {
          resetPlanData(curriculumId);
          refreshAcademicCareer();
        }
      });
    } else if (hideBtn) {
      let courseId = hideBtn.getAttribute("data-course-id");
      let termCode = hideBtn.getAttribute("data-term-code");
      let grade = hideBtn.getAttribute("data-grade") || "";
      let key = courseId + "_" + termCode + "_" + grade;
      let legacyKey = courseId + "_" + termCode;

      if (ignoredList.includes(key) || ignoredList.includes(legacyKey)) {
        ignoredList = ignoredList.filter(function (k) {
          return k !== key && k !== legacyKey;
        });
      } else {
        ignoredList.push(key);
      }
      setVal(ignoredKey, JSON.stringify(ignoredList));
      refreshAcademicCareer();
    } else if (restoreBtn) {
      let courseId = restoreBtn.getAttribute("data-course-id");
      let termCode = restoreBtn.getAttribute("data-term-code");
      let grade = restoreBtn.getAttribute("data-grade") || "";
      let key = courseId + "_" + termCode + "_" + grade;
      let legacyKey = courseId + "_" + termCode;

      ignoredList = ignoredList.filter(function (k) {
        return k !== key && k !== legacyKey;
      });
      setVal(ignoredKey, JSON.stringify(ignoredList));
      refreshAcademicCareer();
    }
  });

  container.addEventListener("change", function (e: Event) {
    const target = e.target as HTMLInputElement | HTMLSelectElement | null;
    if (!target) {
      return;
    }

    if (target.id === "damis-show-completed-checkbox") {
      showCompleted = (target as HTMLInputElement).checked;
      setVal("show_completed_courses", showCompleted);
      refreshAcademicCareer();
    } else if (target.id === "damis-show-failed-checkbox") {
      showFailedAttempts = (target as HTMLInputElement).checked;
      setVal("show_failed_attempts", showFailedAttempts);
      refreshAcademicCareer();
    } else if (target.id === "damis-show-grades-checkbox") {
      showGradesInsteadOfUnits = (target as HTMLInputElement).checked;
      setVal("show_grades_instead_of_units", showGradesInsteadOfUnits);
      refreshAcademicCareer();
    } else if (target.id === "damis-show-hidden-checkbox") {
      hiddenCoursesVisible = (target as HTMLInputElement).checked;
      if (ignoredList.length === 0) {
        hiddenCoursesVisible = false;
      }
      renderHiddenCoursesTable(
        hiddenCoursesHeading,
        hiddenCoursesDiv,
        ignoredList,
        hiddenCoursesVisible,
        planMode
      );
    } else if (target.id === "damis-plan-mode-checkbox") {
      setVal("plan_mode", (target as HTMLInputElement).checked);
      refreshAcademicCareer();
    } else if (target.id === "damis-apply-hidden-checkbox") {
      setVal("apply_hidden_in_non_plan", (target as HTMLInputElement).checked);
      refreshAcademicCareer();
    } else if (target.id === "damis-test-grades-select") {
      setVal("test_grades_dataset", target.value);
      refreshAcademicCareer();
    } else if (target.classList.contains("damis-exclude-grade-checkbox")) {
      let courseId = target.getAttribute("data-course-id");
      let termCode = target.getAttribute("data-term-code");
      let key = courseId + "_" + termCode;

      if ((target as HTMLInputElement).checked) {
        if (!ignoredList.includes(key)) {
          ignoredList.push(key);
        }
      } else {
        ignoredList = ignoredList.filter(function (k) {
          return k !== key;
        });
      }
      setVal(ignoredKey, JSON.stringify(ignoredList));
      refreshAcademicCareer();
    }
  });
}
