/**
 * @file Storage, formatting, and lookup helpers for Plan Mode state.
 */

import { getValSilent, removeVal, getAllEntries } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import type {
  GradeEntry,
  StudentGradeTerm,
  StudentGradesPayload,
} from "#types/plan.js";

/**
 * Formats a numeric grade to 3 decimal places or trims a non-numeric grade string.
 *
 * @param grade - Raw grade value.
 * @returns Formatted grade string, or `""` when empty.
 */
export function formatPlanModeGrade(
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
}

/**
 * Checks whether a `(courseId, termCode, grade)` tuple is present in `ignoredList`
 * under either the current `<id>_<term>_<grade>` or legacy `<id>_<term>` key format.
 */
export function isGradeIgnored(
  ignoredList: string[],
  courseId: string | number | null | undefined,
  termCode: string | number | null | undefined,
  grade?: string | number | null
): boolean {
  if (!courseId || !termCode) {
    return false;
  }
  let key = `${courseId}_${termCode}_${grade || ""}`;
  let legacyKey = `${courseId}_${termCode}`;
  return ignoredList.includes(key) || ignoredList.includes(legacyKey);
}

/**
 * Builds the storage key prefix for a planned grade, keyed either by `courseId`
 * or by placeholder slot coordinates (`year`, `sem`, `type`, `index`).
 */
export function getPlannedGradeBaseKey(
  curriculumId: string | number,
  courseId: string | number | null | undefined,
  year?: string | number | null,
  sem?: string | number | null,
  type?: string | null,
  index?: string | number | null
): string {
  if (courseId && String(courseId).trim() !== "") {
    if (year != null && year !== "" && sem != null && sem !== "") {
      return `planned_grade_${curriculumId}_course_${courseId}_${year}_${sem}`;
    }
    return `planned_grade_${curriculumId}_course_${courseId}`;
  }
  return `planned_grade_${curriculumId}_${year}_${sem}_${type}_${index}`;
}

/**
 * Builds the storage key for a planned units override, mirroring `getPlannedGradeBaseKey`.
 */
export function getPlannedUnitsBaseKey(
  curriculumId: string | number,
  courseId: string | number | null | undefined,
  year?: string | number | null,
  sem?: string | number | null,
  type?: string | null,
  index?: string | number | null
): string {
  if (courseId && String(courseId).trim() !== "") {
    if (year != null && year !== "" && sem != null && sem !== "") {
      return `planned_units_${curriculumId}_course_${courseId}_${year}_${sem}`;
    }
    return `planned_units_${curriculumId}_course_${courseId}`;
  }
  return `planned_units_${curriculumId}_${year}_${sem}_${type}_${index}`;
}

/**
 * Builds the storage key for a planned non-GPA override, mirroring `getPlannedGradeBaseKey`.
 */
export function getPlannedNonGpaBaseKey(
  curriculumId: string | number,
  courseId: string | number | null | undefined,
  year?: string | number | null,
  sem?: string | number | null,
  type?: string | null,
  index?: string | number | null
): string {
  if (courseId && String(courseId).trim() !== "") {
    if (year != null && year !== "" && sem != null && sem !== "") {
      return `planned_nongpa_${curriculumId}_course_${courseId}_${year}_${sem}`;
    }
    return `planned_nongpa_${curriculumId}_course_${courseId}`;
  }
  return `planned_nongpa_${curriculumId}_${year}_${sem}_${type}_${index}`;
}

/**
 * Removes a planned grade entry and any associated attempt-history keys from storage.
 */
export function clearPlannedGrade(baseKey: string): void {
  if (!baseKey) {
    return;
  }

  let keysToRemove: string[] = [];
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
}

/**
 * Clears a planned course assignment and its associated planned grade(s) from storage.
 */
export function clearPlannedCourse(
  curriculumId: string | number,
  year: string | number | null,
  sem: string | number | null,
  type: string | null,
  index: string | number | null,
  courseId?: string | number | null
): void {
  let plannedKey = `planned_course_${curriculumId}_${year}_${sem}_${type}_${index}`;
  removeVal(plannedKey);

  clearPlannedGrade(
    getPlannedGradeBaseKey(curriculumId, "", year, sem, type, index)
  );
  removeVal(getPlannedUnitsBaseKey(curriculumId, "", year, sem, type, index));
  removeVal(getPlannedNonGpaBaseKey(curriculumId, "", year, sem, type, index));
  if (courseId && String(courseId).trim() !== "") {
    clearPlannedGrade(
      getPlannedGradeBaseKey(curriculumId, courseId, year, sem, type, index)
    );
    removeVal(
      getPlannedUnitsBaseKey(curriculumId, courseId, year, sem, type, index)
    );
    removeVal(
      getPlannedNonGpaBaseKey(curriculumId, courseId, year, sem, type, index)
    );
  }
}

/**
 * Removes all Plan Mode preferences, planned courses, planned grades, and
 * ignored-grade entries for the active curriculum.
 */
export function resetPlanData(curriculumId: string | number): void {
  let keysToRemove: string[] = [];
  let plannedCoursePrefix = `planned_course_${curriculumId}_`;
  let plannedGradePrefix = `planned_grade_${curriculumId}_`;
  let plannedUnitsPrefix = `planned_units_${curriculumId}_`;
  let plannedNonGpaPrefix = `planned_nongpa_${curriculumId}_`;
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
      key.startsWith(plannedGradePrefix) ||
      key.startsWith(plannedUnitsPrefix) ||
      key.startsWith(plannedNonGpaPrefix)
    ) {
      keysToRemove.push(key);
    }
  }

  for (const key of keysToRemove) {
    removeVal(key);
  }
}

/**
 * Returns the active grades payload—either an empty dataset when Plan Mode
 * has the empty mock dataset selected, or the stored student grades.
 */
export function getActiveGradesData(
  planMode: boolean
): StudentGradesPayload | null | undefined {
  let testGradesDatasetVal = getValSilent("test_grades_dataset") || "default";
  if (planMode && testGradesDatasetVal === "empty") {
    return { student_grades: {} };
  }
  return getValSilent(StorageKeys.STUDENT_GRADES);
}

/**
 * Looks up a matching grade record in the active grades source by course ID,
 * term code, and optional grade value.
 */
export function findGradeRecord(
  planMode: boolean,
  courseId: string | number | null | undefined,
  termCode?: string | number,
  gradeVal?: string | number
): GradeEntry | null {
  let gradesSource = getActiveGradesData(planMode);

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
