/**
 * @file Synthetic student grades generator for testing Plan Mode scenarios
 * against the selected curriculum.
 */

import {
  isPlaceholderSlot,
  pairHkCourses,
  getDefaultMajorPrefix,
} from "#core/course_utils.js";
import type { Curriculum, StudentGradeTerm } from "#types/plan.js";

/**
 * Generates a mock `student_grades` payload derived from `selectedCurriculum`
 * for the requested test dataset (`"completed"`, `"half"`, `"failed"`, or `"empty"`).
 *
 * @param datasetType - Scenario preset controlling which courses and grades are generated.
 * @param selectedCurriculum - Active curriculum used to source courses and elective slots.
 * @returns Object containing the generated `student_grades` map keyed by term code.
 */
export function generateMockGrades(
  datasetType: string,
  selectedCurriculum: Curriculum
): { student_grades: Record<string, StudentGradeTerm> } {
  if (!selectedCurriculum) {
    return { student_grades: {} };
  }

  let defaultMajorPrefix = getDefaultMajorPrefix(selectedCurriculum, "CMSC");

  let student_grades: Record<string, StudentGradeTerm> = {};
  /**
   * Appends a single synthetic course grade record into `student_grades` under
   * the term bucket corresponding to `yr` and `sem`.
   *
   * @param courseId - Numeric or string course identifier.
   * @param code - Course code.
   * @param title - Course title.
   * @param units - Credit units.
   * @param yr - Curriculum year level.
   * @param sem - Semester number (`1`, `2`, or midyear).
   * @param grade - Assigned grade value.
   */
  const addGrade = function (
    courseId: number | string,
    code: string,
    title: string,
    units: number | string,
    yr: number | string,
    sem: number | string,
    grade: string | number
  ) {
    let termVal = 1000 + parseInt(String(yr)) * 10 + parseInt(String(sem));
    let termStr = String(termVal);
    if (!student_grades[termStr]) {
      let termName = "";
      if (String(sem) === "1") {
        termName = "First Semester";
      } else if (String(sem) === "2") {
        termName = "Second Semester";
      } else {
        termName = "Midyear";
      }
      student_grades[termStr] = {
        term: termName,
        values: [],
      };
    }
    student_grades[termStr].values!.push({
      course_id: typeof courseId === "number" ? courseId : parseInt(courseId),
      unit_taken: String(units),
      grade: String(grade),
      term: termVal,
      course: {
        sais_course_id:
          typeof courseId === "number" ? courseId : parseInt(courseId),
        course_id: typeof courseId === "number" ? courseId : parseInt(courseId),
        course_code: code,
        title: title,
        units: units,
      },
      grade_term: {
        term_id: String(termVal),
        term:
          String(sem) === "1"
            ? "First Semester"
            : String(sem) === "2"
              ? "Second Semester"
              : "Midyear",
        ay: `20${21 + parseInt(String(yr))}-20${22 + parseInt(String(yr))}`,
      },
    });
  };

  let candidateCourses = [];
  if (selectedCurriculum.curriculum_courses) {
    for (const cc of selectedCurriculum.curriculum_courses) {
      if (cc.course) {
        let yr = parseInt(String(cc.year)) || 0;
        let sm = parseInt(String(cc.sem)) || 0;
        if (yr > 0 && sm > 0 && !isPlaceholderSlot(cc)) {
          let ccCopy = JSON.parse(JSON.stringify(cc));
          candidateCourses.push(ccCopy);
        }
      }
    }
  }

  pairHkCourses(candidateCourses);

  let coursesToGenerate = [];
  let generatedCodes = new Set();
  let generatedGroups = new Set();

  for (const cc of candidateCourses) {
    let code = (cc.course.course_code || "").toUpperCase().replace(/\s+/g, "");
    let yr = parseInt(String(cc.year)) || 0;
    let sm = parseInt(String(cc.sem)) || 0;

    let termCodeKey = yr + "_" + sm + "_" + code;
    if (generatedCodes.has(termCodeKey)) {
      continue;
    }

    if (cc.group_id !== null && cc.group_id !== undefined) {
      let groupKey = yr + "_" + sm + "_" + cc.group_id;
      if (generatedGroups.has(groupKey)) {
        continue;
      }
      generatedGroups.add(groupKey);
    }

    generatedCodes.add(termCodeKey);

    coursesToGenerate.push({
      cc: cc,
      isPlaceholder: false,
      yr: yr,
      sem: sm,
    });
  }

  let typeSlotCounters: Record<string, number> = {};
  /**
   * Returns and increments the sequential slot index for a given year, semester,
   * and placeholder course type.
   *
   * @param year - Curriculum year level.
   * @param sem - Semester number.
   * @param type - Placeholder slot type (e.g. `"GE_ELECTIVE"`, `"ELECTIVE"`).
   * @returns Zero-based slot index.
   */
  const getNextSlotIndex = function (
    year: number | string,
    sem: number | string,
    type: string
  ) {
    let key = year + "_" + sem + "_" + type;
    if (typeSlotCounters[key] === undefined) {
      typeSlotCounters[key] = 0;
    }
    let current = typeSlotCounters[key];
    typeSlotCounters[key] = current + 1;
    return current;
  };

  if (selectedCurriculum.curriculum_structures) {
    for (const struct of selectedCurriculum.curriculum_structures) {
      let yr = parseInt(String(struct.year)) || 0;
      let sm = parseInt(String(struct.sem)) || 0;
      if (yr > 0 && sm > 0) {
        let geCount = parseInt(String(struct.ge_elective_count)) || 0;
        for (let i = 0; i < geCount; i++) {
          coursesToGenerate.push({
            isPlaceholder: true,
            type: "GE_ELECTIVE",
            slotIndex: getNextSlotIndex(yr, sm, "GE_ELECTIVE"),
            yr: yr,
            sem: sm,
          });
        }
        let elCount = parseInt(String(struct.elective_count)) || 0;
        for (let i = 0; i < elCount; i++) {
          coursesToGenerate.push({
            isPlaceholder: true,
            type: "ELECTIVE",
            slotIndex: getNextSlotIndex(yr, sm, "ELECTIVE"),
            yr: yr,
            sem: sm,
          });
        }
        let majorCount = parseInt(String(struct.major_count)) || 0;
        for (let i = 0; i < majorCount; i++) {
          coursesToGenerate.push({
            isPlaceholder: true,
            type: "MAJOR",
            slotIndex: getNextSlotIndex(yr, sm, "MAJOR"),
            yr: yr,
            sem: sm,
          });
        }
        let specializedCount = parseInt(String(struct.specialized_count)) || 0;
        for (let i = 0; i < specializedCount; i++) {
          coursesToGenerate.push({
            isPlaceholder: true,
            type: "SPECIALIZED",
            slotIndex: getNextSlotIndex(yr, sm, "SPECIALIZED"),
            yr: yr,
            sem: sm,
          });
        }
      }
    }
  }

  if (selectedCurriculum.curriculum_courses) {
    for (const cc of selectedCurriculum.curriculum_courses) {
      if (cc.course) {
        let yr = parseInt(String(cc.year)) || 0;
        let sm = parseInt(String(cc.sem)) || 0;
        if (yr > 0 && sm > 0 && isPlaceholderSlot(cc)) {
          let typeUpper = (cc.course_type || "").toUpperCase();
          let codeUpper = (cc.course.course_code || "").toUpperCase();
          let titleUpper = (cc.course.title || "").toUpperCase();

          let slotType = "ELECTIVE";
          if (typeUpper.includes("MAJOR")) {
            slotType = "MAJOR";
          } else if (
            typeUpper.includes("SPECIALIZED") ||
            codeUpper.includes("SPECIALIZED") ||
            codeUpper.includes("SPEC") ||
            titleUpper.includes("SPECIALIZED")
          ) {
            slotType = "SPECIALIZED";
          } else if (
            typeUpper.includes("GE") ||
            codeUpper.includes("GE") ||
            titleUpper.includes("GE")
          ) {
            slotType = "GE_ELECTIVE";
          }

          coursesToGenerate.push({
            isPlaceholder: true,
            type: slotType,
            slotIndex: getNextSlotIndex(yr, sm, slotType),
            yr: yr,
            sem: sm,
          });
        }
      }
    }
  }

  coursesToGenerate.sort(function (a, b) {
    return a.yr * 10 + a.sem - (b.yr * 10 + b.sem);
  });

  let filtered: typeof coursesToGenerate = [];
  if (datasetType === "completed") {
    filtered = coursesToGenerate;
  } else if (datasetType === "half") {
    filtered = coursesToGenerate.filter(function (c) {
      return c.yr <= 2;
    });
  } else if (datasetType === "failed") {
    filtered = coursesToGenerate;
  } else if (datasetType === "empty") {
    filtered = [];
  }

  let geIndex = 1;
  let elIndex = 1;
  let majIndex = 1;
  let specIndex = 1;
  let courseIdCounter = 90000;

  for (const item of filtered) {
    if (!item.isPlaceholder) {
      let cc = item.cc;
      let courseId = cc.course.course_id || courseIdCounter++;
      let code = cc.course.course_code;
      let title = cc.course.title;
      let units = cc.course.units || 3;

      if (datasetType === "failed") {
        if (code.includes("56") || code.includes("MATH")) {
          addGrade(courseId, code, title, units, 1, 1, "5.0");
          addGrade(courseId, code, title, units, 1, 2, "5.0");
          addGrade(courseId, code, title, units, 2, 1, "5.0");
          addGrade(courseId, code, title, units, 2, 2, "1.75");
        } else if (code.includes("11") || code.includes("HIST")) {
          addGrade(courseId, code, title, units, 1, 1, "5.0");
          addGrade(courseId, code, title, units, 1, 2, "5.0");
          addGrade(courseId, code, title, units, 2, 1, "5.0");
        } else {
          addGrade(courseId, code, title, units, item.yr, item.sem, "1.75");
        }
      } else {
        addGrade(courseId, code, title, units, item.yr, item.sem, "1.75");
      }
    } else {
      let courseId = courseIdCounter++;
      let code = "";
      let title = "";
      let units = 3;

      if (item.type === "GE_ELECTIVE") {
        code = `GE MOCK ${geIndex++}`;
        title = `${code} (GE).`;
      } else if (item.type === "ELECTIVE") {
        code = `ELECTIVE MOCK ${elIndex++}`;
        title = `${code}`;
      } else if (item.type === "MAJOR") {
        code = `${defaultMajorPrefix} MOCK ${majIndex++}`;
        title = `${code}`;
      } else if (item.type === "SPECIALIZED") {
        code = `SPECIALIZED MOCK ${specIndex++}`;
        title = `${code}`;
      }

      if (
        datasetType === "failed" &&
        (item.type === "MAJOR" || item.type === "SPECIALIZED")
      ) {
        addGrade(courseId, code, title, units, item.yr, item.sem, "5.0");
      } else {
        addGrade(courseId, code, title, units, item.yr, item.sem, "2.0");
      }
    }
  }

  return { student_grades };
}
