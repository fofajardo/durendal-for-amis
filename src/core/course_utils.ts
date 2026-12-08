/**
 * Course, grade, GWA, curriculum, and student metadata utility functions.
 */

import { getValSilent, getAllEntries } from "./globals.js";
import { StorageKeys } from "./storage_keys.js";
import { getCurriculumChecklist } from "#features/academic_career/plan/curriculum_checklist.js";
import type {
  Curriculum,
  CurriculumCourseItem,
  GradeEntry,
  StudentGradeTerm,
  StudentGradesPayload,
} from "#types/plan.js";

export const SAIS_COURSE_IDS = [
  20003, // HK 11
  20051, // HK 12
  10228, // NSTP 1
  10229, // NSTP 2
];

export const AMIS_COURSE_IDS = [
  813, // HK 11
  814, // HK 12
  3107, // NSTP 1
  2055, // NSTP 2
];

export const LATIN_HONORS_TIERS = [
  {
    title: "Summa Cum Laude",
    min: 1.0,
    max: 1.2,
    rangeStr: "1.000 \u2013 1.200",
  },
  {
    title: "Magna Cum Laude",
    min: 1.201,
    max: 1.45,
    rangeStr: "1.201 \u2013 1.450",
  },
  { title: "Cum Laude", min: 1.451, max: 1.75, rangeStr: "1.451 \u2013 1.750" },
];

/**
 * Evaluates a cumulative GPA against Latin honors tiers.
 *
 * @param cumulativeGpa - Student's cumulative GWA.
 * @returns Array of tier eligibility objects, or `null` if GPA is invalid.
 */
export function getLatinHonorsStatus(cumulativeGpa: number) {
  if (isNaN(cumulativeGpa) || cumulativeGpa <= 0) {
    return null;
  }
  return LATIN_HONORS_TIERS.map(function (tier) {
    let isMet = cumulativeGpa <= tier.max;
    return {
      title: tier.title,
      rangeStr: tier.rangeStr,
      isMet: isMet,
      statusText: isMet ? "Met" : "Not Met",
    };
  });
}

/**
 * Checks whether a grade is a non-numeric status (`S`, `U`, or `DRP`).
 *
 * @param grade - Raw grade value.
 * @returns `true` if the grade is non-numeric.
 */
export function isNonNumericGrade(
  grade: string | number | null | undefined
): boolean {
  let normalized = String(grade || "")
    .trim()
    .toUpperCase();
  return normalized === "S" || normalized === "U" || normalized === "DRP";
}

/**
 * Checks whether a course ID corresponds to a non-GPA course (HK or NSTP).
 *
 * @param courseId - SAIS or AMIS course ID.
 * @returns `true` if the course is excluded from GPA calculation.
 */
export function isNonGpaCourse(
  courseId: number | string | null | undefined
): boolean {
  if (!courseId) {
    return false;
  }
  let parsedId = typeof courseId === "number" ? courseId : parseInt(courseId);
  if (isNaN(parsedId)) {
    return false;
  }
  return (
    SAIS_COURSE_IDS.includes(parsedId) || AMIS_COURSE_IDS.includes(parsedId)
  );
}

/**
 * Extracts numeric unit count from a course or grade entry, checking multiple
 * possible nested fields before falling back.
 *
 * @param item - Course, class, or grade entry object.
 * @param fallback - Value returned when units cannot be parsed.
 * @returns Parsed unit count or `fallback`.
 */
export function getCourseUnits<T = number>(
  item:
    | {
        class?: {
          credit?: string | number;
          units?: string | number;
          course?: { units?: string | number };
        };
        unit_taken?: string | number;
        course?: { units?: string | number };
        units?: string | number;
      }
    | null
    | undefined,
  fallback: T = 0 as unknown as T
): number | T {
  if (!item) {
    return fallback;
  }
  const rawUnits =
    item.class?.credit !== undefined &&
    item.class?.credit !== null &&
    item.class?.credit !== ""
      ? item.class?.credit
      : item.unit_taken !== undefined &&
          item.unit_taken !== null &&
          item.unit_taken !== ""
        ? item.unit_taken
        : item.class?.units !== undefined &&
            item.class?.units !== null &&
            item.class?.units !== ""
          ? item.class.units
          : item.course?.units !== undefined &&
              item.course?.units !== null &&
              item.course?.units !== ""
            ? item.course.units
            : item.class?.course?.units !== undefined &&
                item.class?.course?.units !== null &&
                item.class?.course?.units !== ""
              ? item.class.course.units
              : item.units !== undefined &&
                  item.units !== null &&
                  item.units !== ""
                ? item.units
                : fallback;

  const parsed = parseFloat(String(rawUnits));
  return isNaN(parsed) ? fallback : parsed;
}

/**
 * Checks whether a course title contains a `(GE)` prefix.
 *
 * @param title - Course title string.
 * @returns `true` if the title includes `(GE).` or `(GE) `.
 */
export function hasGePrefix(title: string | null | undefined): boolean {
  if (!title) {
    return false;
  }
  return title.includes("(GE).") || title.includes("(GE) ");
}

/**
 * Strips any leading `(GE).` or `(GE)` prefix from a course title.
 *
 * @param title - Course title string.
 * @returns Cleaned course title, or empty string if nullish.
 */
export function cleanCourseTitle(title: string | null | undefined): string {
  if (!title) {
    return "";
  }
  return title.replace(/^\(GE\)\.\s*/i, "").replace(/^\(GE\)\s*/i, "");
}

/**
 * Determines whether a curriculum item represents a placeholder elective/GE slot.
 *
 * @param item - Curriculum course entry.
 * @returns `true` if the item is a placeholder slot.
 */
export function isPlaceholderSlot(
  item: CurriculumCourseItem | null | undefined
): boolean {
  if (!item || !item.course) {
    return false;
  }
  let code = (item.course.course_code || "").toUpperCase().replace(/\s+/g, "");
  let title = (item.course.title || "").toUpperCase();
  if (
    code.includes("GE") ||
    code.includes("ELECTIVE") ||
    code.includes("OPTION") ||
    title.includes("GE ELECTIVE") ||
    title.includes("GE COURSE") ||
    title.includes("FREE ELECTIVE") ||
    title.includes("GENERAL EDUCATION") ||
    title.includes("ELECTIVE SLOT")
  ) {
    return true;
  }
  return false;
}

/**
 * Filters out empty terms and sorts student grade terms in ascending chronological order.
 *
 * @param gradesRaw - Array of student grade term objects.
 * @returns New sorted array of non-empty terms.
 */
export function sortTermsChronologically(
  gradesRaw: StudentGradeTerm[]
): StudentGradeTerm[] {
  return [...(gradesRaw || [])]
    .filter(function (t) {
      return t && t.values && t.values.length > 0;
    })
    .sort(function (a, b) {
      let tA = 0;
      if (a.values && a.values.length > 0) {
        tA =
          parseInt(String(a.values[0].term || 0)) ||
          (a.values[0].grade_term &&
            parseInt(a.values[0].grade_term.term_id || "0")) ||
          0;
      }
      let tB = 0;
      if (b.values && b.values.length > 0) {
        tB =
          parseInt(String(b.values[0].term || 0)) ||
          (b.values[0].grade_term &&
            parseInt(b.values[0].grade_term.term_id || "0")) ||
          0;
      }
      return tA - tB;
    });
}

/**
 * Infers the most frequent course code prefix in a curriculum as the default major prefix.
 *
 * @param selectedCurriculum - Curriculum object containing course entries.
 * @param fallback - Prefix to return when no courses are available.
 * @returns Most common uppercase course prefix or `fallback`.
 */
export function getDefaultMajorPrefix(
  selectedCurriculum: Curriculum | null | undefined,
  fallback = "CMSC"
): string {
  if (!selectedCurriculum || !selectedCurriculum.curriculum_courses) {
    return fallback;
  }
  let prefixCounts: Record<string, number> = {};
  for (const cc of selectedCurriculum.curriculum_courses) {
    if (cc.course && cc.course.course_code) {
      let prefixMatch = cc.course.course_code
        .replace(/\s+/g, "")
        .match(/^[A-Za-z]+/);
      if (prefixMatch) {
        let prefix = prefixMatch[0].toUpperCase();
        prefixCounts[prefix] = (prefixCounts[prefix] || 0) + 1;
      }
    }
  }
  let defaultMajorPrefix = fallback;
  let maxCount = 0;
  for (let prefix in prefixCounts) {
    if (prefixCounts.hasOwnProperty(prefix)) {
      if (prefixCounts[prefix] > maxCount) {
        maxCount = prefixCounts[prefix];
        defaultMajorPrefix = prefix;
      }
    }
  }
  return defaultMajorPrefix;
}

/**
 * Assigns matching `group_id` values to unpaired HK 12 and HK 13 courses within the same year/semester.
 *
 * @param coursesList - Curriculum course list mutated in place.
 */
export function pairHkCourses(coursesList: CurriculumCourseItem[]): void {
  let hkGroupCounter = 9999;
  let unpairedHk12: Record<string, CurriculumCourseItem[]> = {};
  let unpairedHk13: Record<string, CurriculumCourseItem[]> = {};
  for (const cc of coursesList) {
    let code = (cc.course?.course_code || "").toUpperCase().replace(/\s+/g, "");
    if (cc.group_id === null || cc.group_id === undefined) {
      let key = cc.year + "-" + cc.sem;
      if (code === "HK12") {
        if (unpairedHk13[key] && unpairedHk13[key].length > 0) {
          let partner = unpairedHk13[key].shift()!;
          let gid = hkGroupCounter++;
          cc.group_id = gid;
          partner.group_id = gid;
        } else {
          if (!unpairedHk12[key]) {
            unpairedHk12[key] = [];
          }
          unpairedHk12[key].push(cc);
        }
      } else if (code === "HK13") {
        if (unpairedHk12[key] && unpairedHk12[key].length > 0) {
          let partner = unpairedHk12[key].shift()!;
          let gid = hkGroupCounter++;
          cc.group_id = gid;
          partner.group_id = gid;
        } else {
          if (!unpairedHk13[key]) {
            unpairedHk13[key] = [];
          }
          unpairedHk13[key].push(cc);
        }
      }
    }
  }
}

/**
 * Checks whether hidden/ignored grades should be excluded from GWA calculations.
 *
 * @returns `true` if plan mode or non-plan grade hiding is enabled.
 */
export function shouldApplyGradeHiding(): boolean {
  let planMode = Boolean(getValSilent("plan_mode"));
  let applyInNonPlan = Boolean(getValSilent("apply_hidden_in_non_plan"));
  return planMode || applyInNonPlan;
}

/**
 * Loads the list of ignored grade keys for a given curriculum from storage.
 *
 * @param curriculumId - Curriculum identifier.
 * @returns Array of ignored grade key strings.
 */
export function getIgnoredGradesList(curriculumId: number | string): string[] {
  let ignoredKey = "ignored_grades_" + (curriculumId || 0);
  let ignoredList: string[] = [];
  try {
    let stored = getValSilent(ignoredKey);
    if (stored) {
      ignoredList = typeof stored === "string" ? JSON.parse(stored) : stored;
    }
  } catch (e) {
    // Ignore parsing error
  }
  return Array.isArray(ignoredList) ? ignoredList : [];
}

/**
 * Builds a lookup map of completed courses to their curriculum category labels
 * (e.g., `GE`, `GE Elective`, `Elective`, `Major`, `Specialized`, `Unaccounted`).
 *
 * @param selectedCurriculum - Active curriculum definition.
 * @param gradesRaw - Array of student grade terms.
 * @returns Map keyed by course ID, course ID + term, or normalized course code.
 */
export function getCourseTypeMap(
  selectedCurriculum: Curriculum | null | undefined,
  gradesRaw: StudentGradeTerm[]
): Record<string, string> {
  let typeMap: Record<string, string> = {};
  if (!selectedCurriculum || !gradesRaw) {
    return typeMap;
  }

  try {
    let checklist = getCurriculumChecklist(selectedCurriculum, gradesRaw);
    if (Array.isArray(checklist)) {
      for (const item of checklist) {
        if (item && item.isCompleted && item.courseId) {
          let t = "";
          let titleToCheck =
            item.completedTitle ||
            (item.cc && item.cc.course && item.cc.course.title) ||
            "";
          let isGe = hasGePrefix(titleToCheck);

          if (item.isPlaceholder) {
            if (item.placeholderType === "GE_ELECTIVE") {
              t = "GE Elective";
            } else if (item.placeholderType === "ELECTIVE") {
              t = "Elective";
            } else if (item.placeholderType === "MAJOR") {
              t = "Major";
            } else if (item.placeholderType === "SPECIALIZED") {
              t = "Specialized";
            }
          } else if (item.cc && String(item.cc.sem) === "5") {
            t = "Unaccounted";
          } else if (isGe) {
            t = "GE";
          }

          if (t) {
            let termCode = item.termCode || "";
            typeMap[`${item.courseId}_${termCode}`] = t;
            if (!typeMap[item.courseId]) {
              typeMap[item.courseId] = t;
            }
            if (item.completedWith) {
              let normCode = item.completedWith
                .toUpperCase()
                .replace(/\s+/g, "");
              typeMap[`CODE_${normCode}_${termCode}`] = t;
              typeMap[`CODE_${normCode}`] = t;
            }
          }
        }
      }
    }
  } catch (e) {
    console.error("Error computing course type map:", e);
  }
  return typeMap;
}

export interface ComputedCourseSummary {
  raw: GradeEntry;
  courseId: number | string;
  term: string | number;
  code: string;
  title: string;
  cleanTitle: string;
  isGe: boolean;
  units: number;
  isNonGpa: boolean;
  gradeStr: string;
  gradeNum: number | null;
  isNumeric: boolean;
  displayGrade: string;
  displayUnits: string;
}

export interface ComputedTermSummary {
  termGpaUnits: number;
  termNonGpaUnits: number;
  totalUnits: number;
  unitsDisplay: string;
  termGp: number;
  termGradedUnits: number;
  gwaNum: number | null;
  gwaDisplay: string;
  courses: ComputedCourseSummary[];
}

/**
 * Computes unit totals, grade points, GWA, and normalized course summaries for a single term.
 *
 * @param term - Student grade term object.
 * @returns Aggregated term summary and per-course details.
 */
export function computeTermGrades(term: StudentGradeTerm): ComputedTermSummary {
  let termGpaUnits = 0;
  let termNonGpaUnits = 0;
  let termGp = 0.0;
  let termGradedUnits = 0;
  let courses: ComputedCourseSummary[] = [];

  let values = (term && term.values) || [];
  for (const course of values) {
    let code = (course.course && course.course.course_code) || "Unknown";
    let title = (course.course && course.course.title) || "";
    let cleanTitleStr = cleanCourseTitle(title);
    let isGe =
      hasGePrefix(title) || (course.course && course.course.type === "GE");

    let u = getCourseUnits(course, 3);

    let courseId =
      (course.course && course.course.course_id) || course.course_id || 0;
    let isNonGpa = isNonGpaCourse(courseId);

    if (isNonGpa) {
      termNonGpaUnits += u;
    } else {
      termGpaUnits += u;
    }

    let gradeStr = String(course.grade || "").trim();
    let gradeNum = parseFloat(gradeStr);
    let isNumeric = !isNaN(gradeNum) && !isNonNumericGrade(gradeStr);

    if (isNumeric && !isNonGpa) {
      termGp += gradeNum * u;
      termGradedUnits += u;
    }

    let displayGrade = isNumeric ? gradeNum.toFixed(2) : gradeStr || "-";
    let displayUnits = isNonGpa ? `(${u})` : `${u}`;

    courses.push({
      raw: course,
      courseId: courseId,
      term:
        course.term ||
        (term.values && term.values[0] && term.values[0].term) ||
        "",
      code: code,
      title: title,
      cleanTitle: cleanTitleStr,
      isGe: Boolean(isGe),
      units: u,
      isNonGpa: isNonGpa,
      gradeStr: gradeStr,
      gradeNum: isNumeric ? gradeNum : null,
      isNumeric: isNumeric,
      displayGrade: displayGrade,
      displayUnits: displayUnits,
    });
  }

  let unitsDisplay =
    termGpaUnits + (termNonGpaUnits > 0 ? ` (${termNonGpaUnits})` : "");
  let termGwaVal = term && term.gwa;
  let gwaDisplay = "-";
  let gwaNum: number | null = null;
  if (
    termGwaVal !== undefined &&
    termGwaVal !== null &&
    !isNaN(parseFloat(String(termGwaVal)))
  ) {
    gwaNum = parseFloat(String(termGwaVal));
    gwaDisplay = gwaNum.toFixed(3);
  } else if (termGradedUnits > 0) {
    gwaNum = termGp / termGradedUnits;
    gwaDisplay = gwaNum.toFixed(3);
  }

  return {
    termGpaUnits,
    termNonGpaUnits,
    totalUnits: termGpaUnits + termNonGpaUnits,
    unitsDisplay,
    termGp,
    termGradedUnits,
    gwaNum,
    gwaDisplay,
    courses,
  };
}

/**
 * Prepares a student grades payload by applying plan-mode empty dataset override,
 * optionally merging planned courses into `planned_virtual_term`, and optionally
 * filtering out ignored courses.
 *
 * @param gradesData - Raw student grades payload.
 * @param options - Controls whether planned courses are merged and ignored grades excluded.
 * @returns Prepared grades payload, or `null` if no grades data is available.
 */
export function prepareGradesData(
  gradesData: StudentGradesPayload | null | undefined,
  options: { includePlanned?: boolean; excludeIgnored?: boolean } = {}
): StudentGradesPayload | null {
  const { includePlanned = true, excludeIgnored = true } = options;
  let selectedCurriculum: Curriculum | null = getValSilent(
    StorageKeys.SELECTED_CURRICULUM
  );
  let curriculumId = selectedCurriculum?.curriculum_id || 0;
  let planMode = Boolean(getValSilent("plan_mode"));
  let testGradesDataset = getValSilent("test_grades_dataset") || "default";

  let gradesDataToUse = gradesData;
  if (includePlanned && planMode && testGradesDataset === "empty") {
    gradesDataToUse = { student_grades: {} };
  }

  if (!gradesDataToUse || !gradesDataToUse.student_grades) {
    return null;
  }

  let prepared: StudentGradesPayload = JSON.parse(
    JSON.stringify(gradesDataToUse)
  );

  if (includePlanned && planMode && selectedCurriculum) {
    const resolveCourseMeta = function (
      courseCode: string,
      courseId: number | string | null | undefined
    ) {
      let resolved = {
        courseCode: (courseCode || "Unknown").trim(),
        title: (courseCode || "Unknown").trim(),
        units: 3,
      };

      if (!selectedCurriculum!.curriculum_courses) {
        return resolved;
      }

      let matchingCc = null;
      if (
        courseId !== undefined &&
        courseId !== null &&
        String(courseId).trim() !== ""
      ) {
        matchingCc = selectedCurriculum!.curriculum_courses.find(function (
          cc: CurriculumCourseItem
        ) {
          return cc.course && String(cc.course.course_id) === String(courseId);
        });
      }
      if (!matchingCc && courseCode) {
        let normalizedCode = courseCode.toUpperCase().replace(/\s+/g, "");
        matchingCc = selectedCurriculum!.curriculum_courses.find(function (
          cc: CurriculumCourseItem
        ) {
          return (
            cc.course &&
            cc.course.course_code &&
            cc.course.course_code.toUpperCase().replace(/\s+/g, "") ===
              normalizedCode
          );
        });
      }

      if (matchingCc && matchingCc.course) {
        let u = getCourseUnits(matchingCc.course, 3);
        resolved.courseCode =
          matchingCc.course.course_code || resolved.courseCode;
        resolved.title = matchingCc.course.title || resolved.title;
        resolved.units = u;
      }

      return resolved;
    };

    let plannedCourses: GradeEntry[] = [];
    const allEntries = getAllEntries();
    const plannedCoursePrefix = `planned_course_${curriculumId}_`;
    const plannedGradeCoursePrefix = `planned_grade_${curriculumId}_course_`;

    for (const entry of allEntries) {
      if (entry.key && entry.key.startsWith(plannedCoursePrefix)) {
        let suffix = entry.key.replace(plannedCoursePrefix, "");
        let gradeKey = `planned_grade_${curriculumId}_${suffix}`;
        let customGrade = getValSilent(gradeKey);
        let courseCode = entry.value;
        if (courseCode && customGrade && String(customGrade).trim() !== "") {
          let courseMeta = resolveCourseMeta(String(courseCode), null);
          let customUnits = getValSilent(
            `planned_units_${curriculumId}_${suffix}`
          );
          let parsedCustomUnits = parseFloat(String(customUnits));
          let resolvedUnits =
            customUnits != null &&
            String(customUnits) !== "" &&
            !isNaN(parsedCustomUnits)
              ? parsedCustomUnits
              : courseMeta.units;
          let customNonGpa = getValSilent(
            `planned_nongpa_${curriculumId}_${suffix}`
          );
          plannedCourses.push({
            course_id: ("planned_" + suffix) as unknown as number,
            unit_taken: String(resolvedUnits),
            grade: String(customGrade).trim(),
            ...(typeof customNonGpa === "boolean"
              ? { is_non_gpa: customNonGpa }
              : {}),
            course: {
              course_code: courseMeta.courseCode,
              title: courseMeta.title,
              units: resolvedUnits,
            },
          } as GradeEntry);
        }
      }
    }

    for (const entry of allEntries) {
      if (entry.key && entry.key.startsWith(plannedGradeCoursePrefix)) {
        let suffix = entry.key.replace(plannedGradeCoursePrefix, "");
        let courseId = suffix.split("_")[0];
        let customGrade = entry.value;
        if (customGrade && String(customGrade).trim() !== "") {
          let courseMeta = resolveCourseMeta("", courseId);
          let customUnits = getValSilent(
            `planned_units_${curriculumId}_course_${suffix}`
          );
          let parsedCustomUnits = parseFloat(String(customUnits));
          let resolvedUnits =
            customUnits != null &&
            String(customUnits) !== "" &&
            !isNaN(parsedCustomUnits)
              ? parsedCustomUnits
              : courseMeta.units;
          let customNonGpa = getValSilent(
            `planned_nongpa_${curriculumId}_course_${suffix}`
          );
          plannedCourses.push({
            course_id: courseId as unknown as number,
            unit_taken: String(resolvedUnits),
            grade: String(customGrade).trim(),
            ...(typeof customNonGpa === "boolean"
              ? { is_non_gpa: customNonGpa }
              : {}),
            course: {
              course_code: courseMeta.courseCode,
              title: courseMeta.title,
              units: resolvedUnits,
            },
          } as GradeEntry);
        }
      }
    }

    if (plannedCourses.length > 0) {
      if (!prepared.student_grades) {
        prepared.student_grades = {};
      }
      prepared.student_grades["planned_virtual_term"] = {
        term: "Planned Courses",
        values: plannedCourses,
      };
    }
  }

  if (excludeIgnored && shouldApplyGradeHiding() && prepared.student_grades) {
    let ignoredList = getIgnoredGradesList(curriculumId);
    if (ignoredList.length > 0) {
      for (const termKey of Object.keys(prepared.student_grades)) {
        let term = prepared.student_grades[termKey];
        if (!Array.isArray(term?.values)) {
          continue;
        }
        term.values = term.values.filter(function (course) {
          let termCode = course.term;
          if (!termCode) {
            return true;
          }
          let ids = new Set(
            [course.course_id, course.course?.course_id].filter(Boolean)
          );
          let grade = course.grade || "";
          for (const id of ids) {
            if (
              ignoredList.includes(`${id}_${termCode}_${grade}`) ||
              ignoredList.includes(`${id}_${termCode}`)
            ) {
              return false;
            }
          }
          return true;
        });
      }
    }
  }

  return prepared;
}

/**
 * Calculates cumulative GWA and unit breakdowns across all terms from an
 * already-merged and filtered grades payload.
 *
 * @param gradesData - Pre-merged/filtered student grades payload.
 * @returns Cumulative GWA summary object, or `null` if no grades data is available.
 */
export function calculateGwa(
  gradesData: StudentGradesPayload | null | undefined
) {
  if (!gradesData || !gradesData.student_grades) {
    return null;
  }

  let allGpas = [];
  let cumulativeGp = 0.0;
  let cumulativeUnitsTakenNotForGpa = 0.0;
  let cumulativeUnitsPassedNotForGpa = 0.0;
  let cumulativeUnitsTakenTowardGpa = 0.0;
  let cumulativeUnitsPassedTowardGpa = 0.0;

  let gradesRaw: StudentGradeTerm[] = Object.values(gradesData.student_grades);
  for (const term of gradesRaw) {
    if (!Array.isArray(term?.values)) {
      console.log("[GRADES] Excluded:", term?.term, term?.message);
      continue;
    }
    let termGp = 0.0;
    let unitsTowardGpa = 0;
    for (const course of term.values) {
      let course_units = getCourseUnits(course, 0);
      if (isNonNumericGrade(course.grade)) {
        let passed = String(course.grade).trim().toUpperCase() === "S";
        cumulativeUnitsTakenNotForGpa += course_units;
        if (passed) {
          cumulativeUnitsPassedNotForGpa += course_units;
        }
        continue;
      }
      let grade = parseFloat(String(course.grade));
      let passed = course.grade === "S" || grade <= 3.0;
      let parsedCourseId = parseInt(String(course.course_id));
      let nonGpaOverride = (course as GradeEntry & { is_non_gpa?: boolean })
        .is_non_gpa;
      let isNonGpa =
        typeof nonGpaOverride === "boolean"
          ? nonGpaOverride
          : isNonGpaCourse(parsedCourseId);
      if (isNonGpa || isNaN(grade)) {
        cumulativeUnitsTakenNotForGpa += course_units;
        if (passed) {
          cumulativeUnitsPassedNotForGpa += course_units;
        }
        continue;
      }
      if (passed) {
        cumulativeUnitsPassedTowardGpa += course_units;
      }
      termGp += grade * course_units;
      unitsTowardGpa += course_units;
      cumulativeUnitsTakenTowardGpa += course_units;
    }
    if (unitsTowardGpa === 0) {
      continue;
    }
    let enrollmentGpa = termGp / unitsTowardGpa;
    allGpas.push(enrollmentGpa);
    cumulativeGp += termGp;
  }
  let cumulativeGpa = cumulativeGp / cumulativeUnitsTakenTowardGpa;

  return {
    cumulativeGp,
    cumulativeUnitsTakenTowardGpa,
    cumulativeUnitsPassedTowardGpa,
    cumulativeUnitsTakenNotForGpa,
    cumulativeUnitsPassedNotForGpa,
    cumulativeGpa,
    gradesRaw,
  };
}

/**
 * Aggregates student profile metadata (name, IDs, program, college) from persisted storage.
 *
 * @returns Object containing resolved student metadata and raw storage records.
 */
export function getStudentMetadata() {
  const userInfo = getValSilent(StorageKeys.USER_INFO_V3);
  const enlistmentInfo =
    getValSilent(StorageKeys.ENLISTMENT_INFO_V3) ||
    getValSilent(StorageKeys.ENLISTMENT_INFO_V2) ||
    getValSilent(StorageKeys.ENLISTMENT_INFO_V1);
  const selectedCurriculum = getValSilent(StorageKeys.SELECTED_CURRICULUM);

  const studentName = userInfo?.user?.name || "Student";
  const campusId =
    enlistmentInfo?.student?.campus_id ||
    userInfo?.user?.student?.campus_id ||
    "N/A";
  const saisId =
    userInfo?.user?.sais_id ||
    userInfo?.user?.student?.sais_id ||
    getValSilent(StorageKeys.SAIS_ID) ||
    "N/A";

  let programTitle = "N/A";
  let collegeName = "N/A";
  if (selectedCurriculum) {
    if (selectedCurriculum.program) {
      programTitle =
        `${selectedCurriculum.program.title || ""} (${selectedCurriculum.program.acronym || ""})`.trim();
      collegeName = selectedCurriculum.program.college || "N/A";
    } else if (selectedCurriculum.name) {
      programTitle = selectedCurriculum.name;
    }
  } else {
    const programRecords = userInfo?.user?.student?.program_records;
    if (Array.isArray(programRecords) && programRecords.length > 0) {
      const lastRecord = programRecords[programRecords.length - 1];
      if (lastRecord?.program) {
        programTitle =
          `${lastRecord.program.title || ""} (${lastRecord.program.acronym || ""})`.trim();
        collegeName =
          lastRecord.program.college || lastRecord.acad_group || "N/A";
      } else if (lastRecord?.academic_program_id) {
        programTitle = lastRecord.academic_program_id;
        collegeName = lastRecord.acad_group || "N/A";
      }
    }
  }

  return {
    studentName,
    campusId,
    saisId,
    programTitle,
    collegeName,
    selectedCurriculum,
    userInfo,
    enlistmentInfo,
  };
}

export const courseUtils = {
  LATIN_HONORS_TIERS,
  getLatinHonorsStatus,
  isNonNumericGrade,
  isNonGpaCourse,
  hasGePrefix,
  cleanCourseTitle,
  isPlaceholderSlot,
  sortTermsChronologically,
  getDefaultMajorPrefix,
  pairHkCourses,
  shouldApplyGradeHiding,
  getIgnoredGradesList,
  getCourseTypeMap,
  computeTermGrades,
  prepareGradesData,
  calculateGwa,
  getStudentMetadata,
};
