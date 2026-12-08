/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import {
  getValSilent,
  setVal,
  removeVal,
  getAllEntries,
} from "#core/globals.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import { StorageKeys } from "#core/storage_keys.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import { showConfirm } from "#core/modals.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import {
  hasGePrefix,
  cleanCourseTitle,
  isNonGpaCourse,
} from "#core/course_utils.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import {
  getCurriculumChecklist,
  groupChecklistCourses,
} from "./curriculum_checklist.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import { generateMockGrades } from "./mock_grades.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import { updateHonorsCalculator } from "./honors_calculator.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import { openGradeModal, openPlanModal } from "./plan_modals.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import { refreshAcademicCareer } from "#features/academic_career/academic_career_page.js";
/**
 * @file Plan subtab renderer displaying curriculum progress, the honors
 * calculator, interactive course history table, hidden courses, and Plan Mode tools.
 */

import { Icon } from "#core/ui.js";
import van from "vanjs-core";
import type {
  ChecklistTermGroup,
  StudentGradeTerm,
  FailedTake,
} from "#types/plan.js";

const { div, span, table, thead, tbody, tr, th, td, button } = van.tags;

// Strongly-typed cell objects and row types for the plan table
interface PlanCodeCell {
  code: string;
  isCompleted: boolean;
  isGroup?: boolean;
  isPlaceholder?: boolean;
  placeholderType?: string;
  slotIndex?: number;
  plannedCourseCode?: string;
  isPlannedOnly?: boolean;
  year?: string | number;
  sem?: string | number;
}

interface PlanTitleCell {
  title: string;
  isCompleted: boolean;
  isGroup?: boolean;
  isOutOfOrder?: boolean;
  outOfOrderReason?: string;
  termName?: string;
  isPlaceholder?: boolean;
  placeholderType?: string;
  slotIndex?: number;
  plannedCourseCode?: string;
  isPlannedOnly?: boolean;
  year?: string | number;
  sem?: string | number;
  courseId?: string | number;
  termCode?: string | number;
  failedTakes?: FailedTake[];
}

interface PlanGradeCell {
  isCompleted: boolean;
  grade?: string;
  units: number;
  isNonGpa: boolean;
  isPlaceholder?: boolean;
  placeholderType?: string;
  slotIndex?: number;
  plannedCourseCode?: string;
  year?: string | number;
  sem?: string | number;
  plannedGrade?: string;
}

interface PlanActionCell {
  isActions: true;
  isCompleted: boolean;
  grade?: string;
  courseId?: string | number;
  termCode?: string | number;
  failedTakes?: FailedTake[];
  isPlaceholder?: boolean;
  placeholderType?: string;
  slotIndex?: number;
  plannedCourseCode?: string;
  year?: string | number;
  sem?: string | number;
}

type PlanHeaderRow = {
  kind: "header";
  yearText: string;
  semText: string;
};
type PlanTotalRow = {
  kind: "total";
  title: string;
  display: string | number;
};
type PlanCourseRow = {
  kind: "course";
  code: PlanCodeCell;
  title: PlanTitleCell;
  type: string;
  grade: PlanGradeCell;
  actions?: PlanActionCell;
};
type PlanRow = PlanHeaderRow | PlanTotalRow | PlanCourseRow;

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

  /**
   * Formats a numeric grade to 3 decimal places or trims a non-numeric grade string.
   *
   * @param grade - Raw grade value.
   * @returns Formatted grade string, or `""` when empty.
   */
  const formatPlanModeGrade = function (
    grade: string | number | null | undefined
  ): string {
    if (grade === null || grade === undefined || grade === "") {
      return "";
    }
    let numericGrade = Number(grade);
    if (Number.isFinite(numericGrade)) {
      return numericGrade.toFixed(3);
    }
    return String(grade).trim();
  };

  /**
   * Builds the storage key prefix for a planned grade, keyed either by `courseId`
   * or by placeholder slot coordinates (`year`, `sem`, `type`, `index`).
   *
   * @param courseId - Course identifier when targeting a specific course.
   * @param year - Curriculum year level for placeholder slots.
   * @param sem - Semester number for placeholder slots.
   * @param type - Placeholder slot type.
   * @param index - Placeholder slot index.
   * @returns Storage key for the planned grade.
   */
  const getPlannedGradeBaseKey = function (
    courseId: string | number | null | undefined,
    year?: string | number,
    sem?: string | number,
    type?: string,
    index?: string | number
  ): string {
    if (courseId && String(courseId).trim() !== "") {
      return `planned_grade_${curriculumId}_course_${courseId}`;
    }
    return `planned_grade_${curriculumId}_${year}_${sem}_${type}_${index}`;
  };

  /**
   * Removes a planned grade entry and any associated attempt-history keys from storage.
   *
   * @param baseKey - Base storage key returned by `getPlannedGradeBaseKey`.
   */
  const clearPlannedGrade = function (baseKey: string) {
    if (!baseKey) {
      return;
    }

    let keysToRemove = [];
    let historyPrefix = `${baseKey}_attempt_`;

    const allEntries = getAllEntries();
    for (const entry of allEntries) {
      let key = entry.key;
      if (!key) {
        continue;
      }
      if (key === baseKey || key.startsWith(historyPrefix)) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      removeVal(key);
    }
  };

  let container = document.createElement("div");
  container.className = "mt-4 flex flex-col gap-4";

  let heading = document.createElement("h3");
  heading.className = "damis-section-title";
  heading.textContent = "Course History";
  container.appendChild(heading);

  let progressCardDiv = document.createElement("div");
  progressCardDiv.id = "damis-progress-card";
  container.appendChild(progressCardDiv);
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
          content.style.display = "none";
          chevron.classList.remove("rotate-180");
          setVal("honors_calc_expanded", false);
        } else {
          content.style.display = "block";
          chevron.classList.add("rotate-180");
          setVal("honors_calc_expanded", true);
          runHonorsCalculator();
        }
      }
    }
  });

  let tableDiv = document.createElement("div");
  container.appendChild(tableDiv);

  let hiddenCoursesHeading = document.createElement("h3");
  hiddenCoursesHeading.className = "damis-section-title hidden";
  hiddenCoursesHeading.textContent = "Hidden Courses Taken";
  container.appendChild(hiddenCoursesHeading);

  let hiddenCoursesDiv = document.createElement("div");
  hiddenCoursesDiv.id = "damis-hidden-courses-section";
  hiddenCoursesDiv.className = "";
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
  let ignoredList: string[] = [];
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

  /**
   * Returns the active grades payload—either a generated mock dataset when Plan
   * Mode has a test dataset selected, or the stored student grades.
   *
   * @returns Student grades payload object.
   */
  function getGradesData() {
    let testGradesDatasetVal = getValSilent("test_grades_dataset") || "default";
    if (planMode && testGradesDatasetVal !== "default" && selectedCurriculum) {
      return generateMockGrades(testGradesDatasetVal, selectedCurriculum);
    }
    return getValSilent(StorageKeys.STUDENT_GRADES);
  }

  /**
   * Looks up a matching grade record in the active grades source by course ID,
   * term code, and optional grade value.
   *
   * @param courseId - Course identifier to match.
   * @param termCode - Term code to match.
   * @param gradeVal - Optional exact grade string to disambiguate retakes.
   * @returns Matching grade record, or `null` if not found.
   */
  function findGradeRecord(
    courseId: string | number | null | undefined,
    termCode?: string | number,
    gradeVal?: string | number
  ) {
    let gradesSource = getGradesData();

    if (gradesSource && gradesSource.student_grades) {
      for (let term of Object.values(
        gradesSource.student_grades
      ) as StudentGradeTerm[]) {
        if (term.values) {
          for (let gradeRec of term.values) {
            let cId =
              (gradeRec.course && gradeRec.course.course_id) ||
              gradeRec.course_id;
            let tCode = gradeRec.term;
            let gRecGrade = gradeRec.grade;
            if (
              String(cId) === String(courseId) &&
              String(tCode) === String(termCode)
            ) {
              if (
                gradeVal === undefined ||
                String(gRecGrade) === String(gradeVal)
              ) {
                if (!gradeRec.termName && term.term) {
                  gradeRec.termName = term.term;
                }
                return gradeRec;
              }
            }
          }
        }
      }
    }
    return null;
  }

  /**
   * Triggers a refresh of the embedded Latin honors calculator using current state.
   */
  function runHonorsCalculator() {
    updateHonorsCalculator({
      planMode,
      gradesData: getGradesData(),
      checklist,
    });
  }

  /**
   * Renders the curriculum completion progress bar and (in Plan Mode) the
   * collapsible honors calculator container.
   */
  function renderHeading() {
    let grouped: ChecklistTermGroup[] = groupChecklistCourses(checklist);
    let reqsLeft = 0;
    let total = 0;
    for (let term of grouped) {
      for (let standalone of term.standalone) {
        total++;
        if (!standalone.isCompleted) {
          reqsLeft++;
        }
      }
      for (let groupId in term.groups) {
        total++;
        if (!term.groups[groupId].isCompleted) {
          reqsLeft++;
        }
      }
    }

    let completed = total - reqsLeft;
    let pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    let allDone = reqsLeft === 0;

    let barColor = allDone
      ? "green"
      : pct >= 75
        ? "green"
        : pct >= 40
          ? "yellow"
          : "red";

    let inlineStyle = "display: none;";
    let chevronClass = "";
    if (planMode) {
      let isExpanded = Boolean(getValSilent("honors_calc_expanded"));
      chevronClass = isExpanded ? "rotate-180" : "";
      inlineStyle = `display: ${isExpanded ? "block" : "none"};`;
    }

    const countSpan = van.tags.span();
    if (allDone) {
      countSpan.appendChild(
        van.tags.span(
          { class: "font-bold", style: "color: #00573f;" },
          `All ${total} courses completed!`
        )
      );
    } else {
      countSpan.appendChild(
        van.tags.span({ class: "font-bold" }, String(completed))
      );
      countSpan.appendChild(document.createTextNode(" of "));
      countSpan.appendChild(
        van.tags.span({ class: "font-bold" }, String(total))
      );
      countSpan.appendChild(document.createTextNode(" courses taken • "));
      countSpan.appendChild(
        van.tags.span({ class: "font-bold" }, String(reqsLeft))
      );
      countSpan.appendChild(document.createTextNode(" remaining"));
    }

    const rightHeaderChildren = [countSpan];
    if (planMode) {
      rightHeaderChildren.push(
        Icon({
          icon: "lucide:chevron-down",
          width: "20",
          height: "20",
          id: "damis-honors-calc-chevron",
          class:
            `transform transition-transform duration-300 ${chevronClass}`.trim(),
        })
      );
    }

    const progressHeader = van.tags.div(
      {
        id: "damis-progress-header",
        class: `damis-progress-header ${planMode ? "clickable" : ""}`.trim(),
      },
      van.tags.div(
        { class: "flex items-end justify-between mb-2 flex-wrap gap-2" },
        van.tags.div(
          van.tags.span(
            { class: "font-bold text-gray-900 text-2xl" },
            `${pct}%`
          ),
          van.tags.span({ class: "ml-2 font-medium text-gray-700" }, "complete")
        ),
        van.tags.div(
          { class: "flex items-center gap-2 text-gray-800 flex-wrap" },
          ...rightHeaderChildren
        )
      ),
      van.tags.div(
        { class: "damis-progress-track" },
        van.tags.div({
          class: `damis-progress-bar ${barColor}`,
          style: `width: ${pct}%`,
        })
      )
    );

    const progressCardChildren = [progressHeader];
    if (planMode) {
      const isExpanded = Boolean(getValSilent("honors_calc_expanded"));
      if (isExpanded) {
        inlineStyle = "display: block;";
      }

      progressCardChildren.push(
        van.tags.div(
          {
            id: "damis-honors-calc-content",
            class: "overflow-hidden",
            style: inlineStyle,
          },
          van.tags.div({
            id: "damis-honors-calc-inner",
            class: "p-4 border-t border-gray-100",
          })
        )
      );
    }

    progressCardDiv.replaceChildren();
    progressCardDiv.appendChild(
      van.tags.div({ class: "damis-progress-card" }, ...progressCardChildren)
    );
  }

  /**
   * Renders the Tools card containing display toggles, Plan Mode switch,
   * mock dataset selector, and reset button.
   */
  function renderToolsCard() {
    let planModeControls = null;
    if (planMode) {
      const resetIcon = Icon({
        icon: "mdi:trash-can",
        width: "16",
        height: "16",
        class: "shrink-0 inline-block",
      });

      const selectOpts = [
        { value: "default", label: "Disabled" },
        { value: "completed", label: "Mock: Completed" },
        { value: "half", label: "Mock: Half Completed" },
        { value: "failed", label: "Mock: Failed & Retakes" },
        { value: "empty", label: "Mock: Empty" },
      ];

      planModeControls = van.tags.div(
        { class: "flex items-center gap-4 flex-wrap mt-2" },
        van.tags.div(
          { class: "flex items-center gap-2" },
          van.tags.span(
            {
              class:
                "text-xs font-semibold text-gray-500 uppercase tracking-wider",
            },
            "Test Grades:"
          ),
          van.tags.select(
            {
              id: "damis-test-grades-select",
              class:
                "rounded border-gray-300 text-gray-700 text-sm focus:ring-up-green focus:border-up-green py-1 px-2",
            },
            ...selectOpts.map((opt) => {
              const props: Record<string, any> = { value: opt.value };
              if (testGradesDataset === opt.value) {
                props.selected = "selected";
              }
              return van.tags.option(props, opt.label);
            })
          )
        ),
        van.tags.div(
          { class: "flex items-center gap-2 flex-wrap" },
          van.tags.button(
            {
              type: "button",
              id: "damis-clear-plan-data-btn",
              class: "damis-btn damis-btn-danger",
            },
            resetIcon,
            "Reset"
          )
        )
      );
    }

    const toolLabels = [
      van.tags.label(
        {
          class:
            "flex items-center gap-2 font-normal text-gray-600 cursor-pointer text-base select-none",
        },
        van.tags.input({
          type: "checkbox",
          id: "damis-show-completed-checkbox",
          class: "rounded border-gray-300 text-up-green focus:ring-up-green",
          checked: showCompleted,
        }),
        "Show completed courses"
      ),
      van.tags.label(
        {
          class:
            "flex items-center gap-2 font-normal text-gray-600 cursor-pointer text-base select-none",
        },
        van.tags.input({
          type: "checkbox",
          id: "damis-show-failed-checkbox",
          class: "rounded border-gray-300 text-up-green focus:ring-up-green",
          checked: showFailedAttempts,
        }),
        "Show failed attempts"
      ),
      van.tags.label(
        {
          class:
            "flex items-center gap-2 font-normal text-gray-600 cursor-pointer text-base select-none",
        },
        van.tags.input({
          type: "checkbox",
          id: "damis-show-grades-checkbox",
          class: "rounded border-gray-300 text-up-green focus:ring-up-green",
          checked: showGradesInsteadOfUnits,
        }),
        "Show grades instead of units"
      ),
    ];

    if (ignoredList.length > 0) {
      toolLabels.push(
        van.tags.label(
          {
            class:
              "flex items-center gap-2 font-normal text-gray-600 cursor-pointer text-base select-none",
          },
          van.tags.input({
            type: "checkbox",
            id: "damis-show-hidden-checkbox",
            class: "rounded border-gray-300 text-up-green focus:ring-up-green",
            checked: hiddenCoursesVisible,
          }),
          `Show hidden courses taken (${ignoredList.length})`
        )
      );
    }

    toolLabels.push(
      van.tags.label(
        {
          class:
            "flex items-center gap-2 font-normal text-gray-600 cursor-pointer text-base select-none",
        },
        van.tags.input({
          type: "checkbox",
          id: "damis-apply-hidden-checkbox",
          class: "rounded border-gray-300 text-up-green focus:ring-up-green",
          checked: applyInNonPlan,
        }),
        "Hide courses outside Plan Mode"
      ),
      van.tags.label(
        {
          class:
            "flex items-center gap-2 font-normal text-gray-600 cursor-pointer text-base select-none",
        },
        van.tags.input({
          type: "checkbox",
          id: "damis-plan-mode-checkbox",
          class: "rounded border-gray-300 text-up-green focus:ring-up-green",
          checked: planMode,
        }),
        "Plan Mode"
      )
    );

    const toolsCardElements = [
      van.tags.div(
        { class: "text-xs font-bold text-gray-500 uppercase tracking-wider" },
        "Tools"
      ),
      van.tags.div({ class: "flex flex-col gap-2 mt-2" }, ...toolLabels),
    ];

    if (planModeControls) {
      toolsCardElements.push(planModeControls);
    }

    toolsCardDiv.replaceChildren();
    toolsCardDiv.appendChild(van.tags.div(...toolsCardElements));
  }

  /**
   * Rebuilds and mounts the curriculum checklist table grouped by year and
   * semester, respecting current visibility toggles and Plan Mode actions.
   */
  function updateTable() {
    let oldHeight = tableDiv.offsetHeight;
    if (oldHeight > 0) {
      tableDiv.style.minHeight = oldHeight + "px";
    }

    let gridMountDiv = document.createElement("div");
    gridMountDiv.className = "damis-grid-mount";
    tableDiv.replaceChildren(gridMountDiv);

    let grouped: ChecklistTermGroup[] = groupChecklistCourses(checklist);

    let filteredTerms: ChecklistTermGroup[] = [];
    for (let term of grouped) {
      let termObj: ChecklistTermGroup = {
        year: term.year,
        sem: term.sem,
        standalone: [],
        groups: {},
      };

      for (let standalone of term.standalone) {
        if (showCompleted || !standalone.isCompleted) {
          termObj.standalone.push(standalone);
        }
      }

      for (let groupId in term.groups) {
        let group = term.groups[groupId];
        if (showCompleted || !group.isCompleted) {
          termObj.groups[groupId] = group;
        }
      }

      if (
        termObj.standalone.length > 0 ||
        Object.keys(termObj.groups).length > 0
      ) {
        filteredTerms.push(termObj);
      }
    }

    if (filteredTerms.length === 0) {
      gridMountDiv.replaceChildren(
        van.tags.div(
          {
            class:
              "p-4 bg-green-50 border border-green-200 text-green-800 rounded-md font-semibold",
          },
          "Congratulations! You have completed all courses in your curriculum."
        )
      );
      tableDiv.style.minHeight = "";
      return;
    }

    let data: PlanRow[] = [];
    for (let term of filteredTerms) {
      let yearLabel = Number(term.year) > 0 ? `Year ${term.year}` : "N/A";
      let semLabel = "";
      if (term.sem === "1") {
        semLabel = "First Semester";
      } else if (term.sem === "2") {
        semLabel = "Second Semester";
      } else if (term.sem === "3") {
        semLabel = "Midyear";
      } else {
        semLabel = "Unaccounted";
      }

      let headerRow: PlanRow = {
        kind: "header",
        yearText: yearLabel,
        semText: semLabel,
      };
      data.push(headerRow);

      let termGpaUnits = 0;
      let termNonGpaUnits = 0;

      for (let item of term.standalone) {
        let typeText = "";
        let titleToCheck =
          item.completedTitle ||
          (item.cc && item.cc.course && item.cc.course.title) ||
          "";
        let isGe = hasGePrefix(titleToCheck);

        if (item.isPlaceholder) {
          if (item.placeholderType === "GE_ELECTIVE") {
            typeText =
              item.isCompleted || item.plannedCourseCode ? "GE Elective" : "";
          } else if (item.placeholderType === "ELECTIVE") {
            typeText =
              item.isCompleted || item.plannedCourseCode ? "Elective" : "";
          } else if (item.placeholderType === "MAJOR") {
            typeText =
              item.isCompleted || item.plannedCourseCode || !planMode
                ? "Major"
                : "";
          } else if (item.placeholderType === "SPECIALIZED") {
            typeText =
              item.isCompleted || item.plannedCourseCode || !planMode
                ? "Specialized"
                : "";
          }
        } else if (item.cc && item.cc.sem === "5") {
          typeText = "Unaccounted";
        } else if (isGe) {
          typeText = "GE";
        }

        let rawUnits = item.cc?.course?.units;
        if (
          rawUnits === null ||
          rawUnits === undefined ||
          isNaN(parseFloat(String(rawUnits)))
        ) {
          rawUnits = item.gradeUnits;
        }
        let u = parseFloat(String(rawUnits));
        if (isNaN(u)) {
          u = 3;
        }
        let courseId = item.cc?.course?.course_id || 0;
        let isNonGpa = isNonGpaCourse(courseId);
        if (isNonGpa) {
          termNonGpaUnits += u;
        } else {
          termGpaUnits += u;
        }

        let rowData: PlanRow = {
          kind: "course",
          code: {
            code: item.completedWith || item.cc.course.course_code,
            isCompleted: item.isCompleted,
            isGroup: false,
            isPlaceholder: item.isPlaceholder,
            placeholderType: item.placeholderType,
            slotIndex: item.slotIndex,
            plannedCourseCode: item.plannedCourseCode,
            isPlannedOnly: item.isPlannedOnly,
            year: item.cc?.year,
            sem: item.cc?.sem,
          },
          title: {
            title: cleanCourseTitle(
              item.completedTitle || item.cc.course.title
            ),
            isCompleted: item.isCompleted,
            isGroup: false,
            isOutOfOrder: item.isOutOfOrder,
            outOfOrderReason: item.outOfOrderReason,
            termName: item.termName,
            isPlaceholder: item.isPlaceholder,
            placeholderType: item.placeholderType,
            slotIndex: item.slotIndex,
            plannedCourseCode: item.plannedCourseCode,
            isPlannedOnly: item.isPlannedOnly,
            year: item.cc?.year,
            sem: item.cc?.sem,
            courseId: item.courseId,
            termCode: item.termCode,
            failedTakes: item.failedTakes,
          },
          type: typeText,
          grade: {
            isCompleted: item.isCompleted,
            grade: item.grade,
            units: u,
            isNonGpa: isNonGpa,
            isPlaceholder: item.isPlaceholder,
            placeholderType: item.placeholderType,
            slotIndex: item.slotIndex,
            plannedCourseCode: item.plannedCourseCode,
            year: item.cc?.year,
            sem: item.cc?.sem,
            plannedGrade: item.plannedGrade,
          },
          actions: planMode
            ? {
                isActions: true,
                isCompleted: item.isCompleted,
                grade: item.grade,
                courseId: item.courseId,
                termCode: item.termCode,
                failedTakes: item.failedTakes,
                isPlaceholder: item.isPlaceholder,
                placeholderType: item.placeholderType,
                slotIndex: item.slotIndex,
                plannedCourseCode: item.plannedCourseCode,
                year: item.cc?.year,
                sem: item.cc?.sem,
              }
            : undefined,
        };
        data.push(rowData);
      }

      for (let groupId in term.groups) {
        let group = term.groups[groupId];
        let groupTypeText = "";

        let groupTitleToCheck = group.completedTitle || "";
        if (!groupTitleToCheck && group.courses && group.courses.length > 0) {
          for (let c of group.courses) {
            if (c.course && c.course.title && hasGePrefix(c.course.title)) {
              groupTitleToCheck = c.course.title;
              break;
            }
          }
        }

        if (hasGePrefix(groupTitleToCheck)) {
          groupTypeText = "GE";
        }

        let rawUnits = group.courses && group.courses[0]?.course?.units;
        if (
          rawUnits === null ||
          rawUnits === undefined ||
          isNaN(parseFloat(String(rawUnits)))
        ) {
          rawUnits = group.gradeUnits ?? undefined;
        }
        let u = parseFloat(String(rawUnits));
        if (isNaN(u)) {
          u = 3;
        }
        let courseId = group.isCompleted
          ? group.completedCourseId
          : group.courses[0]?.course?.course_id || 0;
        let isNonGpa = isNonGpaCourse(courseId);
        if (isNonGpa) {
          termNonGpaUnits += u;
        } else {
          termGpaUnits += u;
        }

        let rowData: PlanRow = {
          kind: "course",
          code: {
            code: group.isCompleted
              ? group.completedWith || ""
              : group.courses.map((c) => c.course.course_code).join(" OR "),
            isCompleted: group.isCompleted,
            isGroup: true,
          },
          title: {
            title: group.isCompleted
              ? cleanCourseTitle(group.completedTitle || "Group Option met")
              : "(Choose one)",
            isCompleted: group.isCompleted,
            isGroup: true,
            isOutOfOrder: group.isOutOfOrder,
            outOfOrderReason: group.outOfOrderReason,
            termName: group.termName,
            courseId: group.courseId,
            termCode: group.termCode,
            failedTakes: group.failedTakes,
          },
          type: groupTypeText,
          grade: {
            isCompleted: group.isCompleted,
            grade: group.grade,
            units: u,
            isNonGpa: isNonGpa,
          },
          actions: planMode
            ? {
                isActions: true,
                isCompleted: group.isCompleted,
                grade: group.grade,
                courseId: group.courseId,
                termCode: group.termCode,
                failedTakes: group.failedTakes,
              }
            : undefined,
        };
        data.push(rowData);
      }

      if (!showGradesInsteadOfUnits) {
        // Summary row at the end of each term
        let totalRow: PlanRow = {
          kind: "total",
          title: "Total Units",
          display:
            termGpaUnits +
            (termNonGpaUnits > 0 ? " (" + termNonGpaUnits + ")" : ""),
        };
        data.push(totalRow);
      }
    }

    const tableRowNodes = [];

    for (let row of data) {
      // Header Row
      if (row.kind === "header") {
        let yearText = row.yearText || "";
        let semText = row.semText || "";
        let colspan = planMode ? 5 : 4;
        tableRowNodes.push(
          tr(
            { class: "damis-table-header-row" },
            td(
              { colspan: String(colspan) },
              `${yearText} \u00A0\u2013\u00A0 ${semText}`
            )
          )
        );
        continue;
      }

      // Total Row
      if (row.kind === "total") {
        let title = row.title || "";
        let display = row.display || "";
        let colspanLeft = 3;
        const totalCells = [
          td({ colspan: String(colspanLeft) }, title),
          td({ style: "text-align: center;" }, display),
        ];
        if (planMode) {
          totalCells.push(td());
        }
        tableRowNodes.push(
          tr({ class: "damis-table-total-row" }, ...totalCells)
        );
        continue;
      }

      let cellCode = row.code;
      let cellTitle = row.title;
      let cellType = row.type;
      let cellGrade = row.grade;
      let cellActions = planMode ? row.actions : null;

      // 1. Format Code
      let codeNode;
      let handled = false;
      if (
        cellCode.isPlaceholder &&
        (cellCode.placeholderType === "GE_ELECTIVE" ||
          cellCode.placeholderType === "ELECTIVE" ||
          cellCode.placeholderType === "MAJOR" ||
          cellCode.placeholderType === "SPECIALIZED")
      ) {
        if (cellCode.plannedCourseCode) {
          handled = true;
          if (cellCode.isCompleted) {
            const checkIcon = Icon({
              icon: "lucide:check",
              width: "16",
              height: "16",
              class: "text-green-600 shrink-0 inline-block mr-1",
            });

            codeNode = div(
              { class: "flex items-center gap-2" },
              checkIcon,
              span(
                { class: "line-through text-gray-500 font-semibold" },
                cellCode.code
              )
            );
          } else {
            codeNode = span(
              { class: "text-gray-900 font-bold" },
              cellCode.code
            );
          }
        } else if (!cellCode.isCompleted) {
          handled = true;
          let colorClass = planMode ? "text-gray-900" : "text-gray-400";
          codeNode = span({ class: `${colorClass} font-bold` }, cellCode.code);
        }
      }

      if (!handled) {
        if (cellCode.isCompleted) {
          const checkIcon = Icon({
            icon: "lucide:check",
            width: "16",
            height: "16",
            class: "text-green-600 shrink-0 inline-block mr-1",
          });

          codeNode = div(
            { class: "flex items-center gap-2" },
            checkIcon,
            span({ class: "line-through text-gray-500" }, cellCode.code)
          );
        } else {
          codeNode = span(
            {
              class: cellCode.isGroup
                ? "text-amber-900 font-bold"
                : "text-gray-900 font-bold",
            },
            cellCode.code
          );
        }
      }

      // 2. Format Title
      const titleChildren = [];
      if (cellTitle.isCompleted) {
        titleChildren.push(
          span({ class: "line-through text-gray-400" }, cellTitle.title)
        );

        if (cellTitle.isPlaceholder && cellTitle.plannedCourseCode) {
          titleChildren.push(
            span(
              { class: "text-xs text-gray-400 italic font-normal" },
              " (planned)"
            )
          );
        }

        if (cellTitle.isGroup) {
          titleChildren.push(
            div(
              { class: "text-xs text-gray-400 font-normal mt-0.5" },
              "(equivalent group met)"
            )
          );
        }

        if (cellTitle.isOutOfOrder) {
          titleChildren.push(
            div(
              { class: "text-xs text-gray-400 font-normal mt-0.5 cursor-help" },
              `Taken ${cellTitle.outOfOrderReason} in ${cellTitle.termName || "N/A"}`
            )
          );
        }

        if (
          cellTitle.isPlaceholder &&
          cellTitle.plannedCourseCode &&
          planMode
        ) {
          titleChildren.push(
            div(
              { class: "flex gap-1.5 text-xs mt-1" },
              button(
                {
                  class:
                    "damis-select-course-btn text-up-green hover:underline font-semibold",
                  "data-year": String(cellTitle.year || ""),
                  "data-sem": String(cellTitle.sem || ""),
                  "data-type": String(cellTitle.placeholderType || ""),
                  "data-index": String(
                    cellTitle.slotIndex !== undefined &&
                      cellTitle.slotIndex !== null
                      ? cellTitle.slotIndex
                      : ""
                  ),
                  "data-planned": String(cellTitle.plannedCourseCode || ""),
                },
                "Change"
              ),
              span({ class: "text-gray-300" }, "|"),
              button(
                {
                  class:
                    "damis-clear-course-btn text-red-500 hover:underline font-semibold",
                  "data-year": String(cellTitle.year || ""),
                  "data-sem": String(cellTitle.sem || ""),
                  "data-type": String(cellTitle.placeholderType || ""),
                  "data-index": String(
                    cellTitle.slotIndex !== undefined &&
                      cellTitle.slotIndex !== null
                      ? cellTitle.slotIndex
                      : ""
                  ),
                },
                "Clear"
              )
            )
          );
        }
      } else {
        if (
          cellTitle.isPlaceholder &&
          (cellTitle.placeholderType === "GE_ELECTIVE" ||
            cellTitle.placeholderType === "ELECTIVE" ||
            cellTitle.placeholderType === "MAJOR" ||
            cellTitle.placeholderType === "SPECIALIZED")
        ) {
          if (cellTitle.plannedCourseCode) {
            const innerElements = [
              div(
                { class: "flex items-center gap-2" },
                span(
                  { class: "text-gray-800 font-semibold italic" },
                  cellTitle.title
                ),
                span(
                  { class: "text-xs text-gray-500 italic font-normal" },
                  "(planned)"
                )
              ),
            ];

            if (planMode) {
              innerElements.push(
                div(
                  { class: "flex gap-1.5 text-xs mt-1" },
                  button(
                    {
                      class:
                        "damis-select-course-btn text-up-green hover:underline font-semibold",
                      "data-year": String(cellTitle.year || ""),
                      "data-sem": String(cellTitle.sem || ""),
                      "data-type": String(cellTitle.placeholderType || ""),
                      "data-index": String(
                        cellTitle.slotIndex !== undefined &&
                          cellTitle.slotIndex !== null
                          ? cellTitle.slotIndex
                          : ""
                      ),
                      "data-planned": String(cellTitle.plannedCourseCode || ""),
                    },
                    "Change"
                  ),
                  span({ class: "text-gray-300" }, "|"),
                  button(
                    {
                      class:
                        "damis-clear-course-btn text-red-500 hover:underline font-semibold",
                      "data-year": String(cellTitle.year || ""),
                      "data-sem": String(cellTitle.sem || ""),
                      "data-type": String(cellTitle.placeholderType || ""),
                      "data-index": String(
                        cellTitle.slotIndex !== undefined &&
                          cellTitle.slotIndex !== null
                          ? cellTitle.slotIndex
                          : ""
                      ),
                    },
                    "Clear"
                  )
                )
              );
            }
            titleChildren.push(
              div({ class: "flex flex-col gap-1" }, ...innerElements)
            );
          } else {
            if (planMode) {
              let btnText = "Select Course";
              if (cellTitle.placeholderType === "GE_ELECTIVE") {
                btnText = "Select General Education Elective";
              } else if (cellTitle.placeholderType === "ELECTIVE") {
                btnText = "Select Elective Course";
              } else if (cellTitle.placeholderType === "MAJOR") {
                btnText = "Select Major Course";
              } else if (cellTitle.placeholderType === "SPECIALIZED") {
                btnText = "Select Specialized Course";
              }
              titleChildren.push(
                button(
                  {
                    class:
                      "damis-select-course-btn px-3 py-1.5 text-xs bg-up-green/10 hover:bg-up-green/20 text-up-green font-semibold rounded border border-up-green/10 transition",
                    "data-year": String(cellTitle.year || ""),
                    "data-sem": String(cellTitle.sem || ""),
                    "data-type": String(cellTitle.placeholderType || ""),
                    "data-index": String(
                      cellTitle.slotIndex !== undefined &&
                        cellTitle.slotIndex !== null
                        ? cellTitle.slotIndex
                        : ""
                    ),
                    "data-planned": "",
                  },
                  btnText
                )
              );
            } else {
              titleChildren.push(
                span({ class: "text-gray-400 italic" }, cellTitle.title)
              );
            }
          }
        } else {
          titleChildren.push(
            span(
              {
                class: cellTitle.isGroup
                  ? "text-amber-800 italic"
                  : "text-gray-700",
              },
              cellTitle.title
            )
          );
        }
      }

      if (
        showFailedAttempts &&
        cellTitle.failedTakes &&
        cellTitle.failedTakes.length > 0
      ) {
        let visibleFailedTakes = cellTitle.failedTakes.filter(
          (take: FailedTake) => {
            if (planMode && take.courseId && take.termCode) {
              let key = take.courseId + "_" + take.termCode + "_" + take.grade;
              let legacyKey = take.courseId + "_" + take.termCode;
              if (
                ignoredList.includes(key) ||
                ignoredList.includes(legacyKey)
              ) {
                return false;
              }
            }
            return true;
          }
        );

        if (visibleFailedTakes.length > 0) {
          const failedItems = visibleFailedTakes.map((take: FailedTake) =>
            div(
              {
                class:
                  "text-xs text-red-500 font-medium mt-2 pt-2 border-t border-gray-200 flex items-center flex-wrap",
              },
              span(`Failed take (${take.grade}) in ${take.termName || "N/A"}`)
            )
          );
          titleChildren.push(
            div(
              { class: "damis-failed-takes-list flex flex-col gap-0.5 mt-1" },
              ...failedItems
            )
          );
        }
      }

      // 3. Format Type
      let typeText = cellType || "";

      // 4. Format Grade/Units
      let displayVal = "";
      if (showGradesInsteadOfUnits) {
        if (cellGrade.isCompleted) {
          displayVal = formatPlanModeGrade(cellGrade.grade || "S");
        } else if (cellGrade.plannedGrade) {
          displayVal = formatPlanModeGrade(cellGrade.plannedGrade) + " *";
        } else {
          displayVal = "-";
        }
      } else {
        displayVal = String(cellGrade.units);
        if (cellGrade.isNonGpa) {
          displayVal = "(" + cellGrade.units + ")";
        }
      }

      let gradeClass = "text-center text-gray-700";
      if (cellGrade.isCompleted) {
        gradeClass = "text-center font-semibold text-green-700";
      } else if (cellGrade.plannedGrade) {
        gradeClass = "text-center font-semibold text-amber-600";
      }

      let gradeNode = div({ class: gradeClass }, displayVal);

      // 5. Actions
      let actionsChildren = [];
      if (planMode && cellActions) {
        if (
          cellActions.isCompleted &&
          cellActions.courseId &&
          cellActions.termCode
        ) {
          let key =
            cellActions.courseId +
            "_" +
            cellActions.termCode +
            "_" +
            (cellActions.grade || "");
          let legacyKey = cellActions.courseId + "_" + cellActions.termCode;
          let isHidden =
            ignoredList.includes(key) || ignoredList.includes(legacyKey);
          let eyeIcon = isHidden ? "mdi:eye" : "mdi:eye-off";
          let titleText = isHidden ? "Show course" : "Hide course from GWA";
          let iconColor = isHidden
            ? "text-red-500 hover:text-red-700"
            : "text-gray-400 hover:text-gray-600";

          const eyeIconEl = Icon({
            icon: eyeIcon,
            width: "16",
            height: "16",
            class: "shrink-0",
          });

          actionsChildren.push(
            div(
              { class: "h-5 flex items-center" },
              button(
                {
                  class: `damis-hide-grade-btn p-1 hover:bg-gray-100 rounded transition ${iconColor}`,
                  "data-course-id": String(cellActions.courseId || ""),
                  "data-term-code": String(cellActions.termCode || ""),
                  "data-grade": String(cellActions.grade || ""),
                  title: titleText,
                },
                eyeIconEl
              )
            )
          );
        } else if (
          !cellActions.isPlaceholder ||
          cellActions.plannedCourseCode
        ) {
          let gradeKey;
          if (cellActions.courseId) {
            gradeKey = `planned_grade_${curriculumId}_course_${cellActions.courseId}`;
          } else {
            gradeKey = `planned_grade_${curriculumId}_${cellActions.year}_${cellActions.sem}_${cellActions.placeholderType}_${cellActions.slotIndex}`;
          }
          let currentGrade = getValSilent(gradeKey) || "";
          let iconColor = currentGrade
            ? "text-amber-600 hover:text-amber-800"
            : "text-gray-400 hover:text-gray-600";

          const pencilIconEl = Icon({
            icon: "mdi:pencil",
            width: "16",
            height: "16",
            class: "shrink-0 inline-block",
          });

          actionsChildren.push(
            div(
              { class: "h-5 flex items-center" },
              button(
                {
                  class: `damis-set-planned-grade-btn p-1.5 hover:bg-gray-100 rounded-full transition ${iconColor}`,
                  "data-year": String(cellActions.year || ""),
                  "data-sem": String(cellActions.sem || ""),
                  "data-type": String(cellActions.placeholderType || ""),
                  "data-index": String(
                    cellActions.slotIndex !== undefined &&
                      cellActions.slotIndex !== null
                      ? cellActions.slotIndex
                      : ""
                  ),
                  "data-course-id": String(cellActions.courseId || ""),
                  "data-grade": currentGrade,
                  title: currentGrade
                    ? `Current planned grade: ${currentGrade}`
                    : "Set planned grade",
                  "aria-label": "Set planned grade",
                },
                pencilIconEl
              )
            )
          );
        } else {
          actionsChildren.push(div({ class: "h-5" }));
        }

        let visibleFailedTakes: FailedTake[] = [];
        if (
          showFailedAttempts &&
          cellActions.failedTakes &&
          cellActions.failedTakes.length > 0
        ) {
          visibleFailedTakes = cellActions.failedTakes.filter(
            (take: FailedTake) => {
              if (planMode && take.courseId && take.termCode) {
                let key =
                  take.courseId + "_" + take.termCode + "_" + take.grade;
                let legacyKey = take.courseId + "_" + take.termCode;
                if (
                  ignoredList.includes(key) ||
                  ignoredList.includes(legacyKey)
                ) {
                  return false;
                }
              }
              return true;
            }
          );
        }

        if (visibleFailedTakes.length > 0) {
          const failedActionNodes = visibleFailedTakes.map(
            (take: FailedTake) => {
              if (take.courseId && take.termCode) {
                let key =
                  take.courseId + "_" + take.termCode + "_" + take.grade;
                let legacyKey = take.courseId + "_" + take.termCode;
                let isHidden =
                  ignoredList.includes(key) || ignoredList.includes(legacyKey);
                let titleText = isHidden
                  ? "Show failed course"
                  : "Hide failed course";
                let iconColor = isHidden
                  ? "text-red-500 hover:text-red-700"
                  : "text-gray-400 hover:text-gray-600";
                let eyeIcon = isHidden ? "mdi:eye" : "mdi:eye-off";

                const failedEyeEl = Icon({
                  icon: eyeIcon,
                  width: "16",
                  height: "16",
                  class: "shrink-0",
                });

                return div(
                  {
                    class:
                      "h-5 flex items-center mt-2 pt-2 border-t border-gray-200",
                  },
                  button(
                    {
                      class: `damis-hide-grade-btn p-1 hover:bg-gray-100 rounded transition ${iconColor}`,
                      "data-course-id": String(take.courseId),
                      "data-term-code": String(take.termCode),
                      "data-grade": String(take.grade),
                      title: titleText,
                    },
                    failedEyeEl
                  )
                );
              }
              return div({ class: "h-5 mt-2 pt-2 border-t border-gray-200" });
            }
          );

          actionsChildren.push(
            div(
              { class: "damis-failed-actions-list flex flex-col gap-0.5 mt-1" },
              ...failedActionNodes
            )
          );
        }
      }

      const rowCells = [
        td({ style: "font-weight: 600;" }, codeNode),
        td(...titleChildren),
        td({ style: "font-size: 0.8125rem; color: #4b5563;" }, typeText),
        td({ style: "text-align: center;" }, gradeNode),
      ];

      if (planMode) {
        rowCells.push(
          td(
            { style: "text-align: center;" },
            div({ class: "flex flex-col" }, ...actionsChildren)
          )
        );
      }

      tableRowNodes.push(tr(...rowCells));
    }

    const theadThs = [
      th({ style: "width: 160px;" }, "Course Code"),
      th("Title"),
      th({ style: "width: 130px;" }, "Type"),
      th(
        { style: "width: 100px; text-align: center;" },
        showGradesInsteadOfUnits ? "Grade" : "Units"
      ),
    ];
    if (planMode) {
      theadThs.push(
        th({ style: "width: 90px; text-align: center;" }, "Actions")
      );
    }

    gridMountDiv.replaceChildren(
      div(
        { class: "damis-card damis-table-scroll" },
        table(
          { class: "damis-table" },
          thead(tr(...theadThs)),
          tbody(...tableRowNodes)
        )
      )
    );

    setTimeout(function () {
      if (tableDiv) {
        tableDiv.style.minHeight = "";
      }
    }, 100);
  }

  renderHeading();
  updateTable();
  renderToolsCard();
  runHonorsCalculator();
  parentContainer.appendChild(container);

  container.addEventListener("click", function (e: MouseEvent) {
    const target = e.target as HTMLElement | null;
    let selectBtn = target?.closest(".damis-select-course-btn");
    let clearBtn = target?.closest(".damis-clear-course-btn");
    let gradeBtn = target?.closest(".damis-set-planned-grade-btn");
    let clearPlanDataBtn = target?.closest("#damis-clear-plan-data-btn");
    let hideBtn = target?.closest(".damis-hide-grade-btn");

    if (selectBtn) {
      let year = selectBtn.getAttribute("data-year");
      let sem = selectBtn.getAttribute("data-sem");
      let type = selectBtn.getAttribute("data-type");
      let index = selectBtn.getAttribute("data-index");
      let currentPlanned = selectBtn.getAttribute("data-planned");

      openPlanModal({
        year,
        sem,
        type,
        index,
        currentPlanned,
        selectedCurriculum,
        gradesRaw,
        onSave: refreshAcademicCareer,
      });
    } else if (clearBtn) {
      let year = clearBtn.getAttribute("data-year");
      let sem = clearBtn.getAttribute("data-sem");
      let type = clearBtn.getAttribute("data-type");
      let index = clearBtn.getAttribute("data-index");
      let courseId = clearBtn.getAttribute("data-course-id") || "";

      clearPlannedCourse(year, sem, type, index, courseId);
    } else if (gradeBtn) {
      let year = gradeBtn.getAttribute("data-year");
      let sem = gradeBtn.getAttribute("data-sem");
      let type = gradeBtn.getAttribute("data-type");
      let index = gradeBtn.getAttribute("data-index");
      let courseId = gradeBtn.getAttribute("data-course-id");
      let currentGrade = gradeBtn.getAttribute("data-grade") || "";

      openGradeModal({
        year,
        sem,
        type,
        index,
        courseId,
        currentGrade,
        selectedCurriculum,
        onSave: refreshAcademicCareer,
      });
    } else if (clearPlanDataBtn) {
      showConfirm(
        "This will remove planned courses, planned grades, and plan mode preferences for the selected curriculum. This action cannot be undone.",
        "Reset Plan Data"
      ).then(function (confirmed) {
        if (confirmed) {
          resetPlanData();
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
    }
  });

  /**
   * Clears a planned course assignment and its associated planned grade(s) from
   * storage, then refreshes the Academic Career view.
   *
   * @param year - Curriculum year level.
   * @param sem - Semester number.
   * @param type - Placeholder slot type.
   * @param index - Placeholder slot index.
   * @param courseId - Optional course ID whose planned grade should also be cleared.
   */
  function clearPlannedCourse(
    year: string | number | null,
    sem: string | number | null,
    type: string | null,
    index: string | number | null,
    courseId?: string | number | null
  ) {
    let curriculumId = selectedCurriculum.curriculum_id || 0;
    let plannedKey = `planned_course_${curriculumId}_${year}_${sem}_${type}_${index}`;
    removeVal(plannedKey);

    clearPlannedGrade(getPlannedGradeBaseKey("", year, sem, type, index));
    if (courseId && String(courseId).trim() !== "") {
      clearPlannedGrade(
        getPlannedGradeBaseKey(courseId, year, sem, type, index)
      );
    }

    refreshAcademicCareer();
  }

  /**
   * Removes all Plan Mode preferences, planned courses, planned grades, and
   * ignored-grade entries for the active curriculum, then refreshes the view.
   */
  function resetPlanData() {
    let keysToRemove = [];
    let plannedCoursePrefix = `planned_course_${curriculumId}_`;
    let plannedGradePrefix = `planned_grade_${curriculumId}_`;
    let ignoredPrefix = `ignored_grades_${curriculumId}`;

    const allEntries = getAllEntries();
    for (const entry of allEntries) {
      let key = entry.key;
      if (!key) {
        continue;
      }
      if (
        key === "plan_mode" ||
        key === "apply_hidden_in_non_plan" ||
        key === "show_completed_courses" ||
        key === "show_failed_attempts" ||
        key === "show_grades_instead_of_units" ||
        key === "test_grades_dataset" ||
        key === ignoredPrefix ||
        key.startsWith(plannedCoursePrefix) ||
        key.startsWith(plannedGradePrefix)
      ) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      removeVal(key);
    }

    refreshAcademicCareer();
  }

  /**
   * Renders the table of hidden/ignored grade records with per-row restore
   * buttons when the hidden-courses toggle is enabled.
   */
  function renderHiddenCoursesTable() {
    hiddenCoursesDiv.replaceChildren();
    if (!hiddenCoursesVisible || ignoredList.length === 0) {
      if (ignoredList.length === 0) {
        hiddenCoursesVisible = false;
      }
      hiddenCoursesHeading.classList.add("hidden");
      return;
    }
    hiddenCoursesHeading.classList.remove("hidden");

    const rowNodes = [];

    for (const key of ignoredList) {
      let parts = key.split("_");
      let cId = parts[0];
      let tCode = parts[1];
      let gradeFromKey = parts[2] || "";
      let rec = findGradeRecord(cId, tCode, gradeFromKey);
      let code = rec?.course?.course_code || "Unknown";
      let title = cleanCourseTitle(rec?.course?.title || "Unknown Course");
      let baseTerm = String(
        rec?.termName || rec?.grade_term?.term || rec?.term || "Unknown Term"
      );
      let termName = baseTerm;
      if (rec?.grade_term?.ay) {
        if (!termName.includes("AY") && !termName.includes(rec.grade_term.ay)) {
          termName += ` AY ${rec.grade_term.ay}`;
        }
      }
      let grade = rec?.grade || gradeFromKey || "N/A";
      let gradeNum = parseFloat(grade);
      let gradeDisplay = isNaN(gradeNum) ? grade : gradeNum.toFixed(3);

      const restoreBtn = button(
        {
          class:
            "damis-restore-grade-btn p-1.5 hover:bg-up-green/10 text-up-green rounded transition",
          "data-course-id": cId,
          "data-term-code": tCode,
          "data-grade": gradeFromKey,
          title: "Restore course",
        },
        Icon({ icon: "mdi:eye", width: "16", height: "16" })
      );

      rowNodes.push(
        tr(
          { class: "border-b border-gray-300" },
          td({ class: "px-3 py-2 text-gray-700" }, code),
          td({ class: "px-3 py-2 text-gray-700" }, title),
          td({ class: "px-3 py-2 text-gray-700" }, termName),
          td({ class: "px-3 py-2 text-gray-700 text-center" }, gradeDisplay),
          td({ class: "px-3 py-2 text-gray-700 text-center" }, restoreBtn)
        )
      );
    }

    hiddenCoursesDiv.replaceChildren(
      div(
        { class: "damis-card damis-table-scroll mt-2" },
        table(
          { class: "damis-table" },
          thead(
            tr(
              th("Code"),
              th("Title"),
              th("Term"),
              th({ style: "text-align: center;" }, "Grade"),
              th({ style: "text-align: center;" }, "Actions")
            )
          ),
          tbody(...rowNodes)
        )
      )
    );

    hiddenCoursesDiv.addEventListener("click", function (e: MouseEvent) {
      let restoreBtn = (e.target as HTMLElement | null)?.closest(
        ".damis-restore-grade-btn"
      );
      if (restoreBtn) {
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
  }

  container.addEventListener("change", function (e: Event) {
    const target = e.target as HTMLInputElement | HTMLSelectElement | null;
    if (target && target.id === "damis-show-completed-checkbox") {
      showCompleted = (target as HTMLInputElement).checked;
      setVal("show_completed_courses", showCompleted);
      refreshAcademicCareer();
    } else if (target && target.id === "damis-show-failed-checkbox") {
      showFailedAttempts = (target as HTMLInputElement).checked;
      setVal("show_failed_attempts", showFailedAttempts);
      refreshAcademicCareer();
    } else if (target && target.id === "damis-show-grades-checkbox") {
      showGradesInsteadOfUnits = (target as HTMLInputElement).checked;
      setVal("show_grades_instead_of_units", showGradesInsteadOfUnits);
      refreshAcademicCareer();
    } else if (target && target.id === "damis-show-hidden-checkbox") {
      hiddenCoursesVisible = (target as HTMLInputElement).checked;
      renderHiddenCoursesTable();
    } else if (target && target.id === "damis-plan-mode-checkbox") {
      setVal("plan_mode", (target as HTMLInputElement).checked);
      refreshAcademicCareer();
    } else if (target && target.id === "damis-apply-hidden-checkbox") {
      setVal("apply_hidden_in_non_plan", (target as HTMLInputElement).checked);
      refreshAcademicCareer();
    } else if (target && target.id === "damis-test-grades-select") {
      setVal("test_grades_dataset", target.value);
      refreshAcademicCareer();
    } else if (
      target &&
      target.classList.contains("damis-exclude-grade-checkbox")
    ) {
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
