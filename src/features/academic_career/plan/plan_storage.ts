/**
 * @file Storage, formatting, and lookup helpers for Plan Mode state.
 */

import { getValSilent, setVal, removeVal } from "#core/globals.js";
import { getGradeDecimalPlaces } from "#core/settings.js";
import { StorageKeys } from "#core/storage_keys.js";
import type {
  GradeEntry,
  StudentGradeTerm,
  StudentGradesPayload,
} from "#types/plan.js";

export interface PlanEntry {
  courseCode?: string;
  grade?: string;
  units?: number;
  isNonGpa?: boolean;
}

export type PlanDataMap = Record<string, PlanEntry>;

function getPlanDataKey(curriculumId: string | number): string {
  return `plan_data_${curriculumId || 0}`;
}

/**
 * Builds the map key for a planned course or placeholder slot inside `plan_data_${curriculumId}`.
 */
export function getPlanSlotKey(
  courseId: string | number | null | undefined,
  year?: string | number | null,
  sem?: string | number | null,
  type?: string | null,
  index?: string | number | null
): string {
  if (courseId && String(courseId).trim() !== "") {
    if (year != null && year !== "" && sem != null && sem !== "") {
      return `course:${courseId}:${year}:${sem}`;
    }
    return `course:${courseId}`;
  }
  return `slot:${year}:${sem}:${type}:${index}`;
}

/**
 * Reads the persisted Plan Mode JSON map for a curriculum.
 */
export function getPlanData(curriculumId: string | number): PlanDataMap {
  let raw = getValSilent(getPlanDataKey(curriculumId));
  if (!raw) {
    return {};
  }
  if (typeof raw === "string") {
    try {
      let parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }
  return typeof raw === "object" ? { ...raw } : {};
}

/**
 * Persists the Plan Mode JSON map for a curriculum.
 */
export function setPlanData(
  curriculumId: string | number,
  data: PlanDataMap
): void {
  if (Object.keys(data).length === 0) {
    removeVal(getPlanDataKey(curriculumId));
  } else {
    setVal(getPlanDataKey(curriculumId), data);
  }
}

/**
 * Reads a single planned entry by slot key.
 */
export function getPlanEntry(
  curriculumId: string | number,
  slotKey: string
): PlanEntry | undefined {
  return getPlanData(curriculumId)[slotKey];
}

/**
 * Merges `patch` into a single planned entry, pruning empty fields and removing
 * the entry entirely when no fields remain.
 */
export function updatePlanEntry(
  curriculumId: string | number,
  slotKey: string,
  patch: Partial<PlanEntry>
): void {
  let data = getPlanData(curriculumId);
  let next: PlanEntry = { ...(data[slotKey] || {}), ...patch };

  if (!next.courseCode) {
    delete next.courseCode;
  }
  if (!next.grade) {
    delete next.grade;
  }
  if (next.units === undefined || isNaN(next.units)) {
    delete next.units;
  }
  if (typeof next.isNonGpa !== "boolean") {
    delete next.isNonGpa;
  }

  if (Object.keys(next).length === 0) {
    delete data[slotKey];
  } else {
    data[slotKey] = next;
  }
  setPlanData(curriculumId, data);
}

/**
 * Deletes a single planned entry by slot key.
 */
export function deletePlanEntry(
  curriculumId: string | number,
  slotKey: string
): void {
  let data = getPlanData(curriculumId);
  if (slotKey in data) {
    delete data[slotKey];
    setPlanData(curriculumId, data);
  }
}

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
    return numericGrade.toFixed(getGradeDecimalPlaces());
  }
  return String(grade).trim();
}

/**
 * Parses a numeric unit count from `primary`, falling back to `fallback` and then `defaultVal`.
 */
export function parseUnits(
  primary: string | number | null | undefined,
  fallback?: string | number | null,
  defaultVal = 3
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
    return defaultVal;
  }
  return u;
}

/**
 * Toggles a `(courseId, termCode, grade)` entry in the curriculum's ignored grades list.
 */
export function toggleIgnoredGrade(
  curriculumId: string | number,
  ignoredList: string[],
  courseId: string | number | null,
  termCode: string | number | null,
  grade = ""
): string[] {
  let key = `${courseId}_${termCode}_${grade}`;
  let legacyKey = `${courseId}_${termCode}`;
  let next: string[];
  if (ignoredList.includes(key) || ignoredList.includes(legacyKey)) {
    next = ignoredList.filter((k) => k !== key && k !== legacyKey);
  } else {
    next = [...ignoredList, key];
  }
  setVal(`ignored_grades_${curriculumId}`, JSON.stringify(next));
  return next;
}

/**
 * Removes a `(courseId, termCode, grade)` entry from the curriculum's ignored grades list.
 */
export function removeIgnoredGrade(
  curriculumId: string | number,
  ignoredList: string[],
  courseId: string | number | null,
  termCode: string | number | null,
  grade = ""
): string[] {
  let key = `${courseId}_${termCode}_${grade}`;
  let legacyKey = `${courseId}_${termCode}`;
  let next = ignoredList.filter((k) => k !== key && k !== legacyKey);
  setVal(`ignored_grades_${curriculumId}`, JSON.stringify(next));
  return next;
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
 * Clears a planned course assignment and its associated planned grade/overrides from storage.
 */
export function clearPlannedCourse(
  curriculumId: string | number,
  year: string | number | null,
  sem: string | number | null,
  type: string | null,
  index: string | number | null,
  courseId?: string | number | null
): void {
  deletePlanEntry(curriculumId, getPlanSlotKey("", year, sem, type, index));
  if (courseId && String(courseId).trim() !== "") {
    deletePlanEntry(
      curriculumId,
      getPlanSlotKey(courseId, year, sem, type, index)
    );
  }
}

/**
 * Removes all Plan Mode preferences, planned data, and ignored-grade entries
 * for the active curriculum.
 */
export function resetPlanData(curriculumId: string | number): void {
  removeVal(getPlanDataKey(curriculumId));
  removeVal(`ignored_grades_${curriculumId}`);
  removeVal("plan_mode");
  removeVal("apply_hidden_in_non_plan");
  removeVal("show_completed_courses");
  removeVal("show_failed_attempts");
  removeVal("show_grades_instead_of_units");
  removeVal("test_grades_dataset");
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
