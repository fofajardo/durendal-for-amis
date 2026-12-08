/**
 * @file Curriculum checklist table renderer for the Plan tab.
 */

import {
  hasGePrefix,
  cleanCourseTitle,
  isNonGpaCourse,
} from "#core/course_utils.js";
import { groupChecklistCourses } from "./curriculum_checklist.js";
import {
  formatPlanModeGrade,
  getPlanData,
  getPlanSlotKey,
  isGradeIgnored,
  type PlanDataMap,
} from "./plan_storage.js";
import { Icon } from "#core/ui.js";
import van from "vanjs-core";
import type {
  ChecklistCourseGroup,
  ChecklistCourseStandalone,
  ChecklistTermGroup,
  FailedTake,
} from "#types/plan.js";

const { div, span, table, thead, tbody, tr, th, td, button } = van.tags;

const INTERACTIVE_PLACEHOLDER_TYPES = new Set([
  "GE_ELECTIVE",
  "ELECTIVE",
  "MAJOR",
  "SPECIALIZED",
]);

interface GroupCourseOption {
  courseId: string | number;
  code: string;
  title: string;
  units: number;
  isNonGpa: boolean;
}

export interface PlanTableOptions {
  curriculumId: string | number;
  planMode: boolean;
  showCompleted: boolean;
  showFailedAttempts: boolean;
  showGradesInsteadOfUnits: boolean;
  ignoredList: string[];
}

function isInteractivePlaceholder(
  isPlaceholder?: boolean,
  placeholderType?: string
): boolean {
  return Boolean(
    isPlaceholder &&
    placeholderType &&
    INTERACTIVE_PLACEHOLDER_TYPES.has(placeholderType)
  );
}

function getVisibleFailedTakes(
  failedTakes: FailedTake[] | undefined,
  showFailedAttempts: boolean,
  planMode: boolean,
  ignoredList: string[]
): FailedTake[] {
  if (!showFailedAttempts || !failedTakes || failedTakes.length === 0) {
    return [];
  }
  return failedTakes.filter((take: FailedTake) => {
    if (
      planMode &&
      isGradeIgnored(ignoredList, take.courseId, take.termCode, take.grade)
    ) {
      return false;
    }
    return true;
  });
}

function formatSlotIndex(slotIndex: number | undefined | null): string {
  if (slotIndex !== undefined && slotIndex !== null) {
    return String(slotIndex);
  }
  return "";
}

function parseUnits(
  primary: string | number | null | undefined,
  fallback: string | number | null | undefined
): number {
  let rawUnits = primary;
  if (
    rawUnits === null ||
    rawUnits === undefined ||
    isNaN(parseFloat(String(rawUnits)))
  ) {
    rawUnits = fallback;
  }
  let u = parseFloat(String(rawUnits));
  if (isNaN(u)) {
    return 3;
  }
  return u;
}

function renderPlaceholderInlineActions(item: ChecklistCourseStandalone) {
  const indexStr = formatSlotIndex(item.slotIndex);
  return div(
    { class: "damis-plan-inline-actions" },
    button(
      {
        class: "damis-select-course-btn damis-plan-link damis-text-primary",
        "data-year": String(item.cc?.year || ""),
        "data-sem": String(item.cc?.sem || ""),
        "data-type": String(item.placeholderType || ""),
        "data-index": indexStr,
        "data-planned": String(item.plannedCourseCode || ""),
      },
      "Change"
    ),
    span({ class: "damis-plan-sep" }, "|"),
    button(
      {
        class: "damis-clear-course-btn damis-plan-link damis-text-danger",
        "data-year": String(item.cc?.year || ""),
        "data-sem": String(item.cc?.sem || ""),
        "data-type": String(item.placeholderType || ""),
        "data-index": indexStr,
      },
      "Clear"
    )
  );
}

function renderCheckCode(code: string, mutedClass = "damis-text-muted") {
  return div(
    { class: "damis-plan-code-row" },
    Icon({
      icon: "lucide:check",
      width: "16",
      height: "16",
      class: "damis-plan-check-icon",
    }),
    span({ class: mutedClass }, code)
  );
}

function renderUnitsCell(units: number, isNonGpa: boolean) {
  let displayVal = isNonGpa ? `(${units})` : String(units);
  return div({ class: "damis-text-center damis-text-body" }, displayVal);
}

function renderGradeCell(
  isCompleted: boolean,
  grade?: string,
  plannedGrade?: string
) {
  let displayVal = "-";
  if (isCompleted) {
    displayVal = formatPlanModeGrade(grade || "S");
  } else if (plannedGrade) {
    displayVal = formatPlanModeGrade(plannedGrade) + " *";
  }

  let gradeClass = "damis-text-center damis-text-body";
  if (isCompleted) {
    gradeClass = "damis-text-center damis-text-pass damis-font-semibold";
  } else if (plannedGrade) {
    gradeClass = "damis-text-center damis-text-warn damis-font-semibold";
  }

  return div({ class: gradeClass }, displayVal);
}

function renderFailedTakesList(visibleFailedTakes: FailedTake[]) {
  const failedItems = visibleFailedTakes.map((take: FailedTake) =>
    div(
      { class: "damis-failed-take-item" },
      span(`Failed take (${take.grade}) in ${take.termName || "N/A"}`)
    )
  );
  return div({ class: "damis-failed-takes-list" }, ...failedItems);
}

function renderHideGradeButton(
  courseId: string | number,
  termCode: string | number,
  grade: string | undefined,
  ignoredList: string[],
  isFailed: boolean
) {
  let isHidden = isGradeIgnored(ignoredList, courseId, termCode, grade);
  let eyeIcon = isHidden ? "mdi:eye" : "mdi:eye-off";
  let titleText = isFailed
    ? isHidden
      ? "Show failed course"
      : "Hide failed course"
    : isHidden
      ? "Show course"
      : "Hide course from GWA";
  let iconColor = isHidden ? "damis-text-danger" : "";
  let slotClass = isFailed
    ? "damis-plan-action-slot damis-plan-action-slot--failed"
    : "damis-plan-action-slot";

  return div(
    { class: slotClass },
    button(
      {
        class: `damis-hide-grade-btn damis-icon-btn ${iconColor}`,
        "data-course-id": String(courseId),
        "data-term-code": String(termCode),
        "data-grade": String(grade || ""),
        title: titleText,
      },
      Icon({
        icon: eyeIcon,
        width: "16",
        height: "16",
        class: "damis-icon-shrink",
      })
    )
  );
}

function renderFailedActions(
  visibleFailedTakes: FailedTake[],
  ignoredList: string[]
) {
  const failedActionNodes = visibleFailedTakes.map((take: FailedTake) => {
    if (take.courseId && take.termCode) {
      return renderHideGradeButton(
        take.courseId,
        take.termCode,
        take.grade,
        ignoredList,
        true
      );
    }
    return div({
      class: "damis-plan-action-slot damis-plan-action-slot--failed",
    });
  });
  return div({ class: "damis-failed-actions-list" }, ...failedActionNodes);
}

function renderSetGradeButton(params: {
  currentGrade: string;
  units: number;
  isNonGpa: boolean;
  courseId?: string | number;
  year?: string | number;
  sem?: string | number;
  placeholderType?: string;
  slotIndex?: number;
  groupCourses?: GroupCourseOption[];
}) {
  let iconColor = params.currentGrade ? "damis-text-warn" : "";
  return div(
    { class: "damis-plan-action-slot" },
    button(
      {
        class: `damis-set-planned-grade-btn damis-icon-btn damis-icon-btn--round ${iconColor}`,
        "data-year": String(params.year || ""),
        "data-sem": String(params.sem || ""),
        "data-type": String(params.placeholderType || ""),
        "data-index": formatSlotIndex(params.slotIndex),
        "data-course-id": String(params.courseId || ""),
        "data-grade": params.currentGrade,
        "data-units": String(params.units),
        "data-non-gpa": params.isNonGpa ? "true" : "false",
        "data-group-courses":
          params.groupCourses && params.groupCourses.length > 0
            ? JSON.stringify(params.groupCourses)
            : "",
        title: params.currentGrade
          ? `Current planned grade: ${params.currentGrade}`
          : "Set planned grade",
        "aria-label": "Set planned grade",
      },
      Icon({
        icon: "mdi:pencil",
        width: "16",
        height: "16",
        class: "damis-icon-shrink",
      })
    )
  );
}

function resolveStandaloneType(
  item: ChecklistCourseStandalone,
  planMode: boolean
): string {
  let titleToCheck = item.completedTitle || item.cc?.course?.title || "";
  if (item.isPlaceholder) {
    if (item.placeholderType === "GE_ELECTIVE") {
      return item.isCompleted || item.plannedCourseCode ? "GE Elective" : "";
    }
    if (item.placeholderType === "ELECTIVE") {
      return item.isCompleted || item.plannedCourseCode ? "Elective" : "";
    }
    if (item.placeholderType === "MAJOR") {
      return item.isCompleted || item.plannedCourseCode || !planMode
        ? "Major"
        : "";
    }
    if (item.placeholderType === "SPECIALIZED") {
      return item.isCompleted || item.plannedCourseCode || !planMode
        ? "Specialized"
        : "";
    }
    return "";
  }
  if (item.cc && item.cc.sem === "5") {
    return "Unaccounted";
  }
  if (hasGePrefix(titleToCheck)) {
    return "GE";
  }
  return "";
}

function renderStandaloneRow(
  item: ChecklistCourseStandalone,
  planData: PlanDataMap,
  opts: PlanTableOptions
) {
  const {
    planMode,
    showFailedAttempts,
    showGradesInsteadOfUnits,
    ignoredList,
  } = opts;

  let u = parseUnits(item.cc?.course?.units, item.gradeUnits);
  let courseId = item.cc?.course?.course_id || 0;
  let isNonGpa = isNonGpaCourse(courseId);
  let slotKey = getPlanSlotKey(
    item.courseId,
    item.cc?.year,
    item.cc?.sem,
    item.placeholderType,
    item.slotIndex
  );
  let planEntry = planMode && !item.isCompleted ? planData[slotKey] : undefined;
  if (planEntry?.units !== undefined && !isNaN(planEntry.units)) {
    u = planEntry.units;
  }
  if (typeof planEntry?.isNonGpa === "boolean") {
    isNonGpa = planEntry.isNonGpa;
  }

  let codeText = item.completedWith || item.cc.course.course_code;
  let interactivePlaceholder = isInteractivePlaceholder(
    item.isPlaceholder,
    item.placeholderType
  );

  let codeNode;
  if (interactivePlaceholder && item.plannedCourseCode) {
    codeNode = item.isCompleted
      ? renderCheckCode(codeText, "damis-text-muted damis-font-semibold")
      : span({ class: "damis-font-bold" }, codeText);
  } else if (interactivePlaceholder && !item.isCompleted) {
    let colorClass = planMode
      ? "damis-font-bold"
      : "damis-text-subtle damis-font-bold";
    codeNode = span({ class: colorClass }, codeText);
  } else if (item.isCompleted) {
    codeNode = renderCheckCode(codeText);
  } else {
    codeNode = span({ class: "damis-font-bold" }, codeText);
  }

  let cleanTitle = cleanCourseTitle(
    item.completedTitle || item.cc.course.title
  );
  const titleChildren = [];
  if (item.isCompleted) {
    titleChildren.push(span({ class: "damis-text-subtle" }, cleanTitle));
    if (item.isPlaceholder && item.plannedCourseCode) {
      titleChildren.push(span({ class: "damis-plan-tag" }, " (planned)"));
    }
    if (item.isOutOfOrder) {
      titleChildren.push(
        div(
          { class: "damis-plan-note damis-cursor-help" },
          `Taken ${item.outOfOrderReason} in ${item.termName || "N/A"}`
        )
      );
    }
    if (item.isPlaceholder && item.plannedCourseCode && planMode) {
      titleChildren.push(renderPlaceholderInlineActions(item));
    }
  } else if (interactivePlaceholder) {
    if (item.plannedCourseCode) {
      const innerElements = [
        div(
          { class: "damis-plan-code-row" },
          span({ class: "damis-plan-title-planned" }, cleanTitle),
          span({ class: "damis-plan-tag damis-text-muted" }, "(planned)")
        ),
      ];
      if (planMode) {
        innerElements.push(renderPlaceholderInlineActions(item));
      }
      titleChildren.push(
        div({ class: "damis-plan-title-col" }, ...innerElements)
      );
    } else if (planMode) {
      let btnText = "Select Course";
      if (item.placeholderType === "GE_ELECTIVE") {
        btnText = "Select General Education Elective";
      } else if (item.placeholderType === "ELECTIVE") {
        btnText = "Select Elective Course";
      } else if (item.placeholderType === "MAJOR") {
        btnText = "Select Major Course";
      } else if (item.placeholderType === "SPECIALIZED") {
        btnText = "Select Specialized Course";
      }
      titleChildren.push(
        button(
          {
            class: "damis-select-course-btn damis-plan-select-btn",
            "data-year": String(item.cc?.year || ""),
            "data-sem": String(item.cc?.sem || ""),
            "data-type": String(item.placeholderType || ""),
            "data-index": formatSlotIndex(item.slotIndex),
            "data-planned": "",
          },
          btnText
        )
      );
    } else {
      titleChildren.push(
        span({ class: "damis-text-subtle damis-italic" }, cleanTitle)
      );
    }
  } else {
    titleChildren.push(span({ class: "damis-text-body" }, cleanTitle));
  }

  let visibleFailedTakes = getVisibleFailedTakes(
    item.failedTakes,
    showFailedAttempts,
    planMode,
    ignoredList
  );
  if (visibleFailedTakes.length > 0) {
    titleChildren.push(renderFailedTakesList(visibleFailedTakes));
  }

  const rowCells = [
    td({ class: "damis-font-semibold" }, codeNode),
    td(...titleChildren),
    td(
      { class: "damis-text-sm damis-text-secondary" },
      resolveStandaloneType(item, planMode)
    ),
    td({ class: "damis-text-center" }, renderUnitsCell(u, isNonGpa)),
  ];

  if (showGradesInsteadOfUnits) {
    rowCells.push(
      td(
        { class: "damis-text-center" },
        renderGradeCell(item.isCompleted, item.grade, item.plannedGrade)
      )
    );
  }

  if (planMode) {
    const actionsChildren = [];
    if (item.isCompleted && item.courseId && item.termCode) {
      actionsChildren.push(
        renderHideGradeButton(
          item.courseId,
          item.termCode,
          item.grade,
          ignoredList,
          false
        )
      );
    } else if (!item.isPlaceholder || item.plannedCourseCode) {
      actionsChildren.push(
        renderSetGradeButton({
          currentGrade: planEntry?.grade || "",
          units: u,
          isNonGpa,
          courseId: item.courseId,
          year: item.cc?.year,
          sem: item.cc?.sem,
          placeholderType: item.placeholderType,
          slotIndex: item.slotIndex,
        })
      );
    } else {
      actionsChildren.push(div({ class: "damis-plan-action-slot" }));
    }

    if (visibleFailedTakes.length > 0) {
      actionsChildren.push(
        renderFailedActions(visibleFailedTakes, ignoredList)
      );
    }

    rowCells.push(
      td(
        { class: "damis-text-center" },
        div({ class: "damis-actions-col" }, ...actionsChildren)
      )
    );
  }

  return { trNode: tr(...rowCells), units: u, isNonGpa };
}

function renderGroupRow(
  group: ChecklistCourseGroup,
  term: ChecklistTermGroup,
  planData: PlanDataMap,
  opts: PlanTableOptions
) {
  const {
    planMode,
    showFailedAttempts,
    showGradesInsteadOfUnits,
    ignoredList,
  } = opts;

  let groupTitleToCheck = group.completedTitle || "";
  if (!groupTitleToCheck && group.courses && group.courses.length > 0) {
    for (let c of group.courses) {
      if (c.course?.title && hasGePrefix(c.course.title)) {
        groupTitleToCheck = c.course.title;
        break;
      }
    }
  }
  let groupTypeText = hasGePrefix(groupTitleToCheck) ? "GE" : "";

  let u = parseUnits(
    group.courses && group.courses[0]?.course?.units,
    group.gradeUnits ?? undefined
  );
  let courseId = group.isCompleted
    ? group.completedCourseId
    : group.courses[0]?.course?.course_id || 0;

  let groupPlannedGrade: string | undefined = undefined;
  let plannedGroupCourseId: string | number | undefined = group.courseId;
  let groupCourseOptions: GroupCourseOption[] = [];
  if (!group.isCompleted && group.courses && group.courses.length > 0) {
    groupCourseOptions = group.courses.map((c) => {
      let cId = c.course?.course_id || c.course_id || 0;
      return {
        courseId: cId,
        code: c.course?.course_code || "Unknown",
        title: cleanCourseTitle(c.course?.title || ""),
        units: parseUnits(c.course?.units, 3),
        isNonGpa: isNonGpaCourse(cId),
      };
    });
    if (planMode) {
      for (const opt of groupCourseOptions) {
        let entry = planData[getPlanSlotKey(opt.courseId, term.year, term.sem)];
        if (entry?.grade) {
          groupPlannedGrade = String(entry.grade);
          plannedGroupCourseId = opt.courseId;
          courseId = Number(opt.courseId) || courseId;
          u =
            entry.units !== undefined && !isNaN(entry.units)
              ? entry.units
              : opt.units;
          break;
        }
      }
    }
  }

  let isNonGpa = isNonGpaCourse(courseId);
  if (planMode && !group.isCompleted && plannedGroupCourseId) {
    let entry =
      planData[getPlanSlotKey(plannedGroupCourseId, term.year, term.sem)];
    if (typeof entry?.isNonGpa === "boolean") {
      isNonGpa = entry.isNonGpa;
    }
  }

  let codeText = group.isCompleted
    ? group.completedWith || ""
    : group.courses.map((c) => c.course.course_code).join(" OR ");
  let codeNode = group.isCompleted
    ? renderCheckCode(codeText)
    : span({ class: "damis-plan-code-group" }, codeText);

  const titleChildren = [];
  if (group.isCompleted) {
    titleChildren.push(
      span(
        { class: "damis-text-subtle" },
        cleanCourseTitle(group.completedTitle || "Group Option met")
      ),
      div({ class: "damis-plan-note" }, "(equivalent group met)")
    );
    if (group.isOutOfOrder) {
      titleChildren.push(
        div(
          { class: "damis-plan-note damis-cursor-help" },
          `Taken ${group.outOfOrderReason} in ${group.termName || "N/A"}`
        )
      );
    }
  } else {
    titleChildren.push(
      span({ class: "damis-plan-title-group" }, "(Choose one)")
    );
  }

  let visibleFailedTakes = getVisibleFailedTakes(
    group.failedTakes,
    showFailedAttempts,
    planMode,
    ignoredList
  );
  if (visibleFailedTakes.length > 0) {
    titleChildren.push(renderFailedTakesList(visibleFailedTakes));
  }

  const rowCells = [
    td({ class: "damis-font-semibold" }, codeNode),
    td(...titleChildren),
    td({ class: "damis-text-sm damis-text-secondary" }, groupTypeText),
    td({ class: "damis-text-center" }, renderUnitsCell(u, isNonGpa)),
  ];

  if (showGradesInsteadOfUnits) {
    rowCells.push(
      td(
        { class: "damis-text-center" },
        renderGradeCell(group.isCompleted, group.grade, groupPlannedGrade)
      )
    );
  }

  if (planMode) {
    const actionsChildren = [];
    if (group.isCompleted && group.courseId && group.termCode) {
      actionsChildren.push(
        renderHideGradeButton(
          group.courseId,
          group.termCode,
          group.grade,
          ignoredList,
          false
        )
      );
    } else {
      actionsChildren.push(
        renderSetGradeButton({
          currentGrade: groupPlannedGrade || "",
          units: u,
          isNonGpa,
          courseId: plannedGroupCourseId,
          year: term.year,
          sem: term.sem,
          groupCourses: groupCourseOptions,
        })
      );
    }

    if (visibleFailedTakes.length > 0) {
      actionsChildren.push(
        renderFailedActions(visibleFailedTakes, ignoredList)
      );
    }

    rowCells.push(
      td(
        { class: "damis-text-center" },
        div({ class: "damis-actions-col" }, ...actionsChildren)
      )
    );
  }

  return { trNode: tr(...rowCells), units: u, isNonGpa };
}

/**
 * Rebuilds and mounts the curriculum checklist table grouped by year and
 * semester into `tableDiv`, respecting current visibility toggles and Plan Mode actions.
 */
export function renderPlanTable(
  tableDiv: HTMLElement,
  checklist: ChecklistCourseStandalone[],
  opts: PlanTableOptions
): void {
  const { planMode, showCompleted, showGradesInsteadOfUnits } = opts;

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
      div(
        { class: "damis-success-banner" },
        "Congratulations! You have completed all courses in your curriculum."
      )
    );
    tableDiv.style.minHeight = "";
    return;
  }

  const planData = planMode ? getPlanData(opts.curriculumId) : {};
  const colspan = 4 + (showGradesInsteadOfUnits ? 1 : 0) + (planMode ? 1 : 0);
  const tableRowNodes = [];

  for (let term of filteredTerms) {
    let yearLabel = Number(term.year) > 0 ? `Year ${term.year}` : "N/A";
    let semLabel = "Unaccounted";
    if (term.sem === "1") {
      semLabel = "First Semester";
    } else if (term.sem === "2") {
      semLabel = "Second Semester";
    } else if (term.sem === "3") {
      semLabel = "Midyear";
    }

    tableRowNodes.push(
      tr(
        { class: "damis-table-header-row" },
        td(
          { colspan: String(colspan) },
          `${yearLabel} \u00A0\u2013\u00A0 ${semLabel}`
        )
      )
    );

    let termGpaUnits = 0;
    let termNonGpaUnits = 0;

    for (let item of term.standalone) {
      let { trNode, units, isNonGpa } = renderStandaloneRow(
        item,
        planData,
        opts
      );
      if (isNonGpa) {
        termNonGpaUnits += units;
      } else {
        termGpaUnits += units;
      }
      tableRowNodes.push(trNode);
    }

    for (let groupId in term.groups) {
      let { trNode, units, isNonGpa } = renderGroupRow(
        term.groups[groupId],
        term,
        planData,
        opts
      );
      if (isNonGpa) {
        termNonGpaUnits += units;
      } else {
        termGpaUnits += units;
      }
      tableRowNodes.push(trNode);
    }

    let totalDisplay =
      termGpaUnits + (termNonGpaUnits > 0 ? " (" + termNonGpaUnits + ")" : "");
    const totalCells = [
      td({ colspan: "3" }, "Total Units"),
      td({ class: "damis-text-center" }, totalDisplay),
    ];
    if (showGradesInsteadOfUnits) {
      totalCells.push(td());
    }
    if (planMode) {
      totalCells.push(td());
    }
    tableRowNodes.push(tr({ class: "damis-table-total-row" }, ...totalCells));
  }

  const theadThs = [
    th({ style: "width: 160px;" }, "Course Code"),
    th("Title"),
    th({ style: "width: 130px;" }, "Type"),
    th({ class: "damis-text-center", style: "width: 100px;" }, "Units"),
  ];
  if (showGradesInsteadOfUnits) {
    theadThs.push(
      th({ class: "damis-text-center", style: "width: 100px;" }, "Grade")
    );
  }
  if (planMode) {
    theadThs.push(
      th({ class: "damis-text-center", style: "width: 90px;" }, "Actions")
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
