/**
 * @file Curriculum checklist table builder and cell renderers for the Plan tab.
 */

import { getValSilent } from "#core/globals.js";
import {
  hasGePrefix,
  cleanCourseTitle,
  isNonGpaCourse,
} from "#core/course_utils.js";
import { groupChecklistCourses } from "./curriculum_checklist.js";
import {
  formatPlanModeGrade,
  getPlannedGradeBaseKey,
  getPlannedNonGpaBaseKey,
  getPlannedUnitsBaseKey,
  isGradeIgnored,
} from "./plan_storage.js";
import { Icon } from "#core/ui.js";
import van from "vanjs-core";
import type {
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

interface GroupCourseOption {
  courseId: string | number;
  code: string;
  title: string;
  units: number;
  isNonGpa: boolean;
}

interface PlanActionCell {
  isActions: true;
  isCompleted: boolean;
  grade?: string;
  units?: number;
  isNonGpa?: boolean;
  courseId?: string | number;
  termCode?: string | number;
  failedTakes?: FailedTake[];
  isPlaceholder?: boolean;
  placeholderType?: string;
  slotIndex?: number;
  plannedCourseCode?: string;
  year?: string | number;
  sem?: string | number;
  groupCourses?: GroupCourseOption[];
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

function renderPlaceholderInlineActions(cellTitle: PlanTitleCell) {
  const indexStr = formatSlotIndex(cellTitle.slotIndex);
  return div(
    { class: "damis-plan-inline-actions" },
    button(
      {
        class: "damis-select-course-btn damis-plan-link damis-text-primary",
        "data-year": String(cellTitle.year || ""),
        "data-sem": String(cellTitle.sem || ""),
        "data-type": String(cellTitle.placeholderType || ""),
        "data-index": indexStr,
        "data-planned": String(cellTitle.plannedCourseCode || ""),
      },
      "Change"
    ),
    span({ class: "damis-plan-sep" }, "|"),
    button(
      {
        class: "damis-clear-course-btn damis-plan-link damis-text-danger",
        "data-year": String(cellTitle.year || ""),
        "data-sem": String(cellTitle.sem || ""),
        "data-type": String(cellTitle.placeholderType || ""),
        "data-index": indexStr,
      },
      "Clear"
    )
  );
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

function buildPlanRows(
  filteredTerms: ChecklistTermGroup[],
  opts: PlanTableOptions
): PlanRow[] {
  const { planMode, showGradesInsteadOfUnits } = opts;
  let data: PlanRow[] = [];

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

    data.push({
      kind: "header",
      yearText: yearLabel,
      semText: semLabel,
    });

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

      let u = parseUnits(item.cc?.course?.units, item.gradeUnits);
      if (planMode && !item.isCompleted) {
        let unitsOverrideKey = getPlannedUnitsBaseKey(
          opts.curriculumId,
          item.courseId,
          item.cc?.year,
          item.cc?.sem,
          item.placeholderType,
          item.slotIndex
        );
        let unitsOverride = getValSilent(unitsOverrideKey);
        let parsedOverride = parseFloat(String(unitsOverride));
        if (
          unitsOverride != null &&
          String(unitsOverride) !== "" &&
          !isNaN(parsedOverride)
        ) {
          u = parsedOverride;
        }
      }
      let courseId = item.cc?.course?.course_id || 0;
      let isNonGpa = isNonGpaCourse(courseId);
      if (planMode && !item.isCompleted) {
        let nonGpaOverride = getValSilent(
          getPlannedNonGpaBaseKey(
            opts.curriculumId,
            item.courseId,
            item.cc?.year,
            item.cc?.sem,
            item.placeholderType,
            item.slotIndex
          )
        );
        if (typeof nonGpaOverride === "boolean") {
          isNonGpa = nonGpaOverride;
        }
      }
      if (isNonGpa) {
        termNonGpaUnits += u;
      } else {
        termGpaUnits += u;
      }

      data.push({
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
          title: cleanCourseTitle(item.completedTitle || item.cc.course.title),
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
          isNonGpa,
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
              units: u,
              isNonGpa,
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
      });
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
            let gKey = getPlannedGradeBaseKey(
              opts.curriculumId,
              opt.courseId,
              term.year,
              term.sem
            );
            let savedGrade = getValSilent(gKey);
            if (savedGrade) {
              groupPlannedGrade = String(savedGrade);
              plannedGroupCourseId = opt.courseId;
              courseId = Number(opt.courseId) || courseId;
              u = opt.units;
              let uKey = getPlannedUnitsBaseKey(
                opts.curriculumId,
                opt.courseId,
                term.year,
                term.sem
              );
              let uOverride = getValSilent(uKey);
              let parsedOverride = parseFloat(String(uOverride));
              if (
                uOverride != null &&
                String(uOverride) !== "" &&
                !isNaN(parsedOverride)
              ) {
                u = parsedOverride;
              }
              break;
            }
          }
        }
      }

      let isNonGpa = isNonGpaCourse(courseId);
      if (planMode && !group.isCompleted && plannedGroupCourseId) {
        let nonGpaOverride = getValSilent(
          getPlannedNonGpaBaseKey(
            opts.curriculumId,
            plannedGroupCourseId,
            term.year,
            term.sem
          )
        );
        if (typeof nonGpaOverride === "boolean") {
          isNonGpa = nonGpaOverride;
        }
      }
      if (isNonGpa) {
        termNonGpaUnits += u;
      } else {
        termGpaUnits += u;
      }

      data.push({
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
          plannedGrade: groupPlannedGrade,
          units: u,
          isNonGpa,
        },
        actions: planMode
          ? {
              isActions: true,
              isCompleted: group.isCompleted,
              grade: group.grade,
              units: u,
              isNonGpa,
              courseId: plannedGroupCourseId,
              termCode: group.termCode,
              failedTakes: group.failedTakes,
              year: term.year,
              sem: term.sem,
              groupCourses: groupCourseOptions,
            }
          : undefined,
      });
    }

    data.push({
      kind: "total",
      title: "Total Units",
      display:
        termGpaUnits +
        (termNonGpaUnits > 0 ? " (" + termNonGpaUnits + ")" : ""),
    });
  }

  return data;
}

function renderCodeCell(cellCode: PlanCodeCell, planMode: boolean) {
  if (
    isInteractivePlaceholder(cellCode.isPlaceholder, cellCode.placeholderType)
  ) {
    if (cellCode.plannedCourseCode) {
      if (cellCode.isCompleted) {
        return div(
          { class: "damis-plan-code-row" },
          Icon({
            icon: "lucide:check",
            width: "16",
            height: "16",
            class: "damis-plan-check-icon",
          }),
          span({ class: "damis-text-muted damis-font-semibold" }, cellCode.code)
        );
      }
      return span({ class: "damis-font-bold" }, cellCode.code);
    }
    if (!cellCode.isCompleted) {
      let colorClass = planMode
        ? "damis-font-bold"
        : "damis-text-subtle damis-font-bold";
      return span({ class: colorClass }, cellCode.code);
    }
  }

  if (cellCode.isCompleted) {
    return div(
      { class: "damis-plan-code-row" },
      Icon({
        icon: "lucide:check",
        width: "16",
        height: "16",
        class: "damis-plan-check-icon",
      }),
      span({ class: "damis-text-muted" }, cellCode.code)
    );
  }

  return span(
    {
      class: cellCode.isGroup ? "damis-plan-code-group" : "damis-font-bold",
    },
    cellCode.code
  );
}

function renderTitleCell(cellTitle: PlanTitleCell, opts: PlanTableOptions) {
  const { planMode, showFailedAttempts, ignoredList } = opts;
  const titleChildren = [];

  if (cellTitle.isCompleted) {
    titleChildren.push(span({ class: "damis-text-subtle" }, cellTitle.title));

    if (cellTitle.isPlaceholder && cellTitle.plannedCourseCode) {
      titleChildren.push(span({ class: "damis-plan-tag" }, " (planned)"));
    }

    if (cellTitle.isGroup) {
      titleChildren.push(
        div({ class: "damis-plan-note" }, "(equivalent group met)")
      );
    }

    if (cellTitle.isOutOfOrder) {
      titleChildren.push(
        div(
          { class: "damis-plan-note damis-cursor-help" },
          `Taken ${cellTitle.outOfOrderReason} in ${cellTitle.termName || "N/A"}`
        )
      );
    }

    if (cellTitle.isPlaceholder && cellTitle.plannedCourseCode && planMode) {
      titleChildren.push(renderPlaceholderInlineActions(cellTitle));
    }
  } else if (
    isInteractivePlaceholder(cellTitle.isPlaceholder, cellTitle.placeholderType)
  ) {
    if (cellTitle.plannedCourseCode) {
      const innerElements = [
        div(
          { class: "damis-plan-code-row" },
          span({ class: "damis-plan-title-planned" }, cellTitle.title),
          span({ class: "damis-plan-tag damis-text-muted" }, "(planned)")
        ),
      ];
      if (planMode) {
        innerElements.push(renderPlaceholderInlineActions(cellTitle));
      }
      titleChildren.push(
        div({ class: "damis-plan-title-col" }, ...innerElements)
      );
    } else if (planMode) {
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
            class: "damis-select-course-btn damis-plan-select-btn",
            "data-year": String(cellTitle.year || ""),
            "data-sem": String(cellTitle.sem || ""),
            "data-type": String(cellTitle.placeholderType || ""),
            "data-index": formatSlotIndex(cellTitle.slotIndex),
            "data-planned": "",
          },
          btnText
        )
      );
    } else {
      titleChildren.push(
        span({ class: "damis-text-subtle damis-italic" }, cellTitle.title)
      );
    }
  } else {
    titleChildren.push(
      span(
        {
          class: cellTitle.isGroup
            ? "damis-plan-title-group"
            : "damis-text-body",
        },
        cellTitle.title
      )
    );
  }

  let visibleFailedTakes = getVisibleFailedTakes(
    cellTitle.failedTakes,
    showFailedAttempts,
    planMode,
    ignoredList
  );
  if (visibleFailedTakes.length > 0) {
    const failedItems = visibleFailedTakes.map((take: FailedTake) =>
      div(
        { class: "damis-failed-take-item" },
        span(`Failed take (${take.grade}) in ${take.termName || "N/A"}`)
      )
    );
    titleChildren.push(
      div({ class: "damis-failed-takes-list" }, ...failedItems)
    );
  }

  return titleChildren;
}

function renderUnitsCell(cellGrade: PlanGradeCell) {
  let displayVal = String(cellGrade.units);
  if (cellGrade.isNonGpa) {
    displayVal = "(" + cellGrade.units + ")";
  }
  return div({ class: "damis-text-center damis-text-body" }, displayVal);
}

function renderGradeCell(cellGrade: PlanGradeCell) {
  let displayVal = "-";
  if (cellGrade.isCompleted) {
    displayVal = formatPlanModeGrade(cellGrade.grade || "S");
  } else if (cellGrade.plannedGrade) {
    displayVal = formatPlanModeGrade(cellGrade.plannedGrade) + " *";
  }

  let gradeClass = "damis-text-center damis-text-body";
  if (cellGrade.isCompleted) {
    gradeClass = "damis-text-center damis-text-pass damis-font-semibold";
  } else if (cellGrade.plannedGrade) {
    gradeClass = "damis-text-center damis-text-warn damis-font-semibold";
  }

  return div({ class: gradeClass }, displayVal);
}

function renderActionsCell(
  cellActions: PlanActionCell | undefined,
  opts: PlanTableOptions
) {
  const { curriculumId, planMode, showFailedAttempts, ignoredList } = opts;
  let actionsChildren = [];

  if (planMode && cellActions) {
    if (
      cellActions.isCompleted &&
      cellActions.courseId &&
      cellActions.termCode
    ) {
      let isHidden = isGradeIgnored(
        ignoredList,
        cellActions.courseId,
        cellActions.termCode,
        cellActions.grade
      );
      let eyeIcon = isHidden ? "mdi:eye" : "mdi:eye-off";
      let titleText = isHidden ? "Show course" : "Hide course from GWA";
      let iconColor = isHidden ? "damis-text-danger" : "";

      actionsChildren.push(
        div(
          { class: "damis-plan-action-slot" },
          button(
            {
              class: `damis-hide-grade-btn damis-icon-btn ${iconColor}`,
              "data-course-id": String(cellActions.courseId || ""),
              "data-term-code": String(cellActions.termCode || ""),
              "data-grade": String(cellActions.grade || ""),
              title: titleText,
            },
            Icon({
              icon: eyeIcon,
              width: "16",
              height: "16",
              class: "damis-icon-shrink",
            })
          )
        )
      );
    } else if (!cellActions.isPlaceholder || cellActions.plannedCourseCode) {
      let gradeKey = getPlannedGradeBaseKey(
        curriculumId,
        cellActions.courseId,
        cellActions.year,
        cellActions.sem,
        cellActions.placeholderType,
        cellActions.slotIndex
      );
      let currentGrade = getValSilent(gradeKey) || "";
      let iconColor = currentGrade ? "damis-text-warn" : "";

      actionsChildren.push(
        div(
          { class: "damis-plan-action-slot" },
          button(
            {
              class: `damis-set-planned-grade-btn damis-icon-btn damis-icon-btn--round ${iconColor}`,
              "data-year": String(cellActions.year || ""),
              "data-sem": String(cellActions.sem || ""),
              "data-type": String(cellActions.placeholderType || ""),
              "data-index": formatSlotIndex(cellActions.slotIndex),
              "data-course-id": String(cellActions.courseId || ""),
              "data-grade": currentGrade,
              "data-units":
                cellActions.units != null ? String(cellActions.units) : "",
              "data-non-gpa": cellActions.isNonGpa ? "true" : "false",
              "data-group-courses":
                cellActions.groupCourses && cellActions.groupCourses.length > 0
                  ? JSON.stringify(cellActions.groupCourses)
                  : "",
              title: currentGrade
                ? `Current planned grade: ${currentGrade}`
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
        )
      );
    } else {
      actionsChildren.push(div({ class: "damis-plan-action-slot" }));
    }

    let visibleFailedTakes = getVisibleFailedTakes(
      cellActions.failedTakes,
      showFailedAttempts,
      planMode,
      ignoredList
    );

    if (visibleFailedTakes.length > 0) {
      const failedActionNodes = visibleFailedTakes.map((take: FailedTake) => {
        if (take.courseId && take.termCode) {
          let isHidden = isGradeIgnored(
            ignoredList,
            take.courseId,
            take.termCode,
            take.grade
          );
          let titleText = isHidden
            ? "Show failed course"
            : "Hide failed course";
          let iconColor = isHidden ? "damis-text-danger" : "";
          let eyeIcon = isHidden ? "mdi:eye" : "mdi:eye-off";

          return div(
            {
              class: "damis-plan-action-slot damis-plan-action-slot--failed",
            },
            button(
              {
                class: `damis-hide-grade-btn damis-icon-btn ${iconColor}`,
                "data-course-id": String(take.courseId),
                "data-term-code": String(take.termCode),
                "data-grade": String(take.grade),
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
        return div({
          class: "damis-plan-action-slot damis-plan-action-slot--failed",
        });
      });

      actionsChildren.push(
        div({ class: "damis-failed-actions-list" }, ...failedActionNodes)
      );
    }
  }

  return actionsChildren;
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

  let data = buildPlanRows(filteredTerms, opts);
  const tableRowNodes = [];

  for (let row of data) {
    if (row.kind === "header") {
      let colspan = 4 + (showGradesInsteadOfUnits ? 1 : 0) + (planMode ? 1 : 0);
      tableRowNodes.push(
        tr(
          { class: "damis-table-header-row" },
          td(
            { colspan: String(colspan) },
            `${row.yearText || ""} \u00A0\u2013\u00A0 ${row.semText || ""}`
          )
        )
      );
      continue;
    }

    if (row.kind === "total") {
      const totalCells = [
        td({ colspan: "3" }, row.title || ""),
        td({ class: "damis-text-center" }, row.display || ""),
      ];
      if (showGradesInsteadOfUnits) {
        totalCells.push(td());
      }
      if (planMode) {
        totalCells.push(td());
      }
      tableRowNodes.push(tr({ class: "damis-table-total-row" }, ...totalCells));
      continue;
    }

    const rowCells = [
      td({ class: "damis-font-semibold" }, renderCodeCell(row.code, planMode)),
      td(...renderTitleCell(row.title, opts)),
      td({ class: "damis-text-sm damis-text-secondary" }, row.type || ""),
      td({ class: "damis-text-center" }, renderUnitsCell(row.grade)),
    ];

    if (showGradesInsteadOfUnits) {
      rowCells.push(
        td({ class: "damis-text-center" }, renderGradeCell(row.grade))
      );
    }

    if (planMode) {
      rowCells.push(
        td(
          { class: "damis-text-center" },
          div(
            { class: "damis-actions-col" },
            ...renderActionsCell(row.actions, opts)
          )
        )
      );
    }

    tableRowNodes.push(tr(...rowCells));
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
