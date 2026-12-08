/**
 * @file Latin honors requirement calculator for Plan Mode, projecting required
 * grades across remaining graded curriculum courses.
 */

import {
  calculateGwa,
  isNonGpaCourse,
  prepareGradesData,
} from "#core/course_utils.js";
import { getGradeDecimalPlaces } from "#core/settings.js";
import { getPlanData, getPlanSlotKey, parseUnits } from "./plan_storage.js";
import { renderEmptyState } from "#core/ui.js";
import van from "vanjs-core";
import type { ChecklistTermGroup, StudentGradesPayload } from "#types/plan.js";

const { div, span, table, thead, tbody, tr, th, td } = van.tags;

/**
 * Formats a human-readable grade distribution across `coursesCount` remaining
 * courses needed to achieve `neededAverage` on the UP grading scale (1.00–3.00).
 *
 * @param neededAverage - Target average grade required across remaining courses.
 * @param coursesCount - Number of remaining graded courses.
 * @returns Descriptive requirement string (e.g. `"Needs 3 courses with 1.50 and 2 with 1.75"`).
 */
export function getFuzzyRequirement(
  neededAverage: number,
  coursesCount: number
): string {
  if (neededAverage < 1.0) {
    return "No chance";
  }
  if (neededAverage > 3.0) {
    return "Pass all remaining";
  }

  const upGrades = [1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5, 2.75, 3.0];
  let Ga = 1.0;
  let Gb = 3.0;
  for (let i = 0; i < upGrades.length - 1; i++) {
    if (neededAverage >= upGrades[i] && neededAverage <= upGrades[i + 1]) {
      Ga = upGrades[i];
      Gb = upGrades[i + 1];
      break;
    }
  }

  if (Ga === Gb || Math.abs(neededAverage - Ga) < 0.001) {
    return `Needs ${coursesCount} courses with ${Ga.toFixed(2)}`;
  }

  let Na = Math.ceil(coursesCount * ((Gb - neededAverage) / (Gb - Ga)));
  let Nb = coursesCount - Na;

  if (Nb <= 0) {
    return `Needs ${coursesCount} courses with ${Ga.toFixed(2)}`;
  }
  if (Na <= 0) {
    return `Needs ${coursesCount} courses with ${Gb.toFixed(2)}`;
  }

  return `Needs ${Na} courses with ${Ga.toFixed(2)} and ${Nb} with ${Gb.toFixed(2)}`;
}

/**
 * Recomputes and renders the Latin honors projection table inside
 * `#damis-honors-calc-inner` using actual (non-planned) GWA and remaining
 * graded courses in the curriculum checklist.
 *
 * @param params - Calculator inputs including plan mode state, grades payload, and checklist.
 */
export function updateHonorsCalculator({
  planMode,
  curriculumId,
  gradesData,
  grouped,
}: {
  planMode: boolean;
  curriculumId: string | number;
  gradesData: StudentGradesPayload | null | undefined;
  grouped: ChecklistTermGroup[];
}) {
  if (!planMode) {
    return;
  }

  let innerEl = document.getElementById("damis-honors-calc-inner");
  if (!innerEl) {
    return;
  }

  if (!gradesData) {
    innerEl.replaceChildren();
    innerEl.appendChild(
      renderEmptyState({
        icon: "lucide:graduation-cap",
        title: "No grades data found.",
        subtitle: "Load your grades to calculate honors requirements.",
      })
    );
    return;
  }

  // Include planned grades in GWA projection
  let effectiveGrades = prepareGradesData(gradesData, {
    includePlanned: true,
    excludeIgnored: true,
  });
  let actualGwaData = calculateGwa(effectiveGrades);

  let actualGp = actualGwaData?.cumulativeGp || 0.0;
  let actualUnits = actualGwaData?.cumulativeUnitsTakenTowardGpa || 0.0;
  let actualGwa = actualGwaData?.cumulativeGpa || 0.0;

  // Calculate remaining graded units
  let planData = getPlanData(curriculumId);
  let remainingGradedUnits = 0;
  let remainingGradedCoursesCount = 0;
  for (let term of grouped || []) {
    for (let standalone of term.standalone) {
      if (!standalone.isCompleted && !standalone.plannedGrade) {
        let u = parseUnits(standalone.cc?.course?.units, standalone.gradeUnits);
        let courseId = standalone.cc?.course?.course_id || 0;
        let isNonGpa = isNonGpaCourse(courseId);
        let entry =
          planData[
            getPlanSlotKey(
              standalone.courseId,
              standalone.cc?.year,
              standalone.cc?.sem,
              standalone.placeholderType,
              standalone.slotIndex
            )
          ];
        if (entry?.units !== undefined && !isNaN(entry.units)) {
          u = entry.units;
        }
        if (typeof entry?.isNonGpa === "boolean") {
          isNonGpa = entry.isNonGpa;
        }
        if (!isNonGpa) {
          remainingGradedUnits += u;
          remainingGradedCoursesCount++;
        }
      }
    }
    for (let groupId in term.groups) {
      let group = term.groups[groupId];
      if (
        !group.isCompleted &&
        !group.plannedGrade &&
        group.courses &&
        group.courses.length > 0
      ) {
        let firstCourse = group.courses[0];
        let u = parseUnits(firstCourse.course?.units, group.gradeUnits);
        let courseId =
          firstCourse.course_id || firstCourse.course?.course_id || 0;
        let isNonGpa = isNonGpaCourse(courseId);
        let entry = planData[getPlanSlotKey(courseId, term.year, term.sem)];
        if (entry?.units !== undefined && !isNaN(entry.units)) {
          u = entry.units;
        }
        if (typeof entry?.isNonGpa === "boolean") {
          isNonGpa = entry.isNonGpa;
        }
        if (!isNonGpa) {
          remainingGradedUnits += u;
          remainingGradedCoursesCount++;
        }
      }
    }
  }

  let totalUnits = actualUnits + remainingGradedUnits;

  /**
   * Builds a single table row for a Latin honors tier showing whether the
   * target GWA is met, impossible, or achievable with a given grade scenario.
   *
   * @param name - Honor tier label (e.g. `"Summa Cum Laude"`).
   * @param range - Formatted GWA range string.
   * @param targetGwa - Maximum GWA threshold for the honor tier.
   * @returns Table row element for the honors tier.
   */
  const makeRow = (name: string, range: string, targetGwa: number) => {
    if (totalUnits === 0) {
      return tr(
        { class: "damis-honors-row" },
        td(
          { class: "damis-honors-cell damis-text-heading damis-font-semibold" },
          name
        ),
        td({ class: "damis-honors-cell damis-text-secondary" }, range),
        td({ class: "damis-honors-cell damis-text-muted" }, "-")
      );
    }

    if (remainingGradedUnits === 0) {
      let met = actualGwa <= targetGwa && actualGwa > 0;
      return tr(
        { class: "damis-honors-row" },
        td(
          { class: "damis-honors-cell damis-text-heading damis-font-semibold" },
          name
        ),
        td({ class: "damis-honors-cell damis-text-secondary" }, range),
        td(
          { class: "damis-honors-cell damis-font-medium" },
          met
            ? span({ class: "damis-text-pass damis-font-bold" }, "Met")
            : span({ class: "damis-text-danger damis-font-bold" }, "Not Met")
        )
      );
    }

    let neededGp = targetGwa * totalUnits - actualGp;
    let neededAverage = neededGp / remainingGradedUnits;

    let neededAverageNode;
    if (neededAverage < 1.0) {
      neededAverageNode = span(
        { class: "damis-text-danger damis-font-bold" },
        "Impossible"
      );
    } else if (neededAverage > 3.0) {
      neededAverageNode = span(
        { class: "damis-text-pass damis-font-bold" },
        "Pass all remaining courses"
      );
    } else {
      neededAverageNode = getFuzzyRequirement(
        neededAverage,
        remainingGradedCoursesCount
      );
    }

    return tr(
      td({ class: "damis-font-semibold" }, name),
      td({ class: "damis-text-secondary" }, range),
      td(neededAverageNode)
    );
  };

  innerEl.replaceChildren();
  innerEl.appendChild(
    div(
      { class: "damis-honors-summary" },
      div(
        "Actual GWA: ",
        span(
          { class: "damis-text-heading damis-font-bold" },
          actualUnits > 0 ? actualGwa.toFixed(getGradeDecimalPlaces()) : "N/A"
        ),
        ` (${actualUnits} graded units completed)`
      ),
      div(
        "Remaining: ",
        span(
          { class: "damis-text-heading damis-font-bold" },
          `${remainingGradedCoursesCount} courses`
        ),
        ` (${remainingGradedUnits} graded units left)`
      )
    )
  );

  innerEl.appendChild(
    div(
      { class: "damis-card damis-table-scroll" },
      table(
        { class: "damis-table" },
        thead(
          tr(
            th("Honor Standing"),
            th("GWA Target"),
            th("Required Grades (Scenarios)")
          )
        ),
        tbody(
          makeRow("Summa Cum Laude", "1.000 – 1.200", 1.2),
          makeRow("Magna Cum Laude", "1.201 – 1.450", 1.45),
          makeRow("Cum Laude", "1.451 – 1.750", 1.75)
        )
      )
    )
  );
}
