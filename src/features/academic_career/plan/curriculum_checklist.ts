/**
 * @file Curriculum checklist builder that reconciles required courses, group
 * options, elective placeholders, planned courses, and student grade history.
 */

import { getValSilent } from "#core/globals.js";
import { getPlanData, getPlanSlotKey, isGradeIgnored } from "./plan_storage.js";
import {
  isPlaceholderSlot,
  pairHkCourses,
  getDefaultMajorPrefix,
  shouldApplyGradeHiding,
  getIgnoredGradesList,
  sortTermsChronologically,
  getCourseUnits,
} from "#core/course_utils.js";
import type {
  ChecklistTermGroup,
  Curriculum,
  StudentGradeTerm,
  GradeEntry,
  ChecklistCourseStandalone,
  ChecklistCourseGroup,
  CurriculumCourseItem,
} from "#types/plan.js";

function buildPassedGradePool(
  gradesRaw: StudentGradeTerm[],
  shouldApplyHiding: boolean,
  ignoredList: string[]
) {
  let passedPool: Record<string, GradeEntry[]> = {};
  for (const term of gradesRaw) {
    if (!Array.isArray(term?.values)) {
      continue;
    }
    for (const gradeRec of term.values) {
      let courseId =
        (gradeRec.course && gradeRec.course.course_id) || gradeRec.course_id;
      let termCode = gradeRec.term;
      if (
        shouldApplyHiding &&
        isGradeIgnored(ignoredList, courseId, termCode, gradeRec.grade)
      ) {
        continue;
      }
      let grade = parseFloat(String(gradeRec.grade));
      let passed = gradeRec.grade === "S" || grade <= 3.0;
      if (passed && courseId) {
        let cidStr = String(courseId);
        if (!passedPool[cidStr]) {
          passedPool[cidStr] = [];
        }
        gradeRec.termName = term.term;
        passedPool[cidStr].push(gradeRec);
      }
    }
  }

  let availablePool: Record<string, GradeEntry[]> = {};
  for (let key in passedPool) {
    if (passedPool.hasOwnProperty(key)) {
      availablePool[key] = [...passedPool[key]];
    }
  }
  return { passedPool, availablePool };
}

function annotateOutOfOrderCourses(checklist: ChecklistCourseStandalone[]) {
  let minTerm: number | null = null;
  for (let item of checklist) {
    if (item.isCompleted && item.termCode) {
      let tCode = parseInt(String(item.termCode));
      if (!isNaN(tCode) && tCode > 0) {
        if (minTerm === null || tCode < minTerm) {
          minTerm = tCode;
        }
      }
    }
  }

  if (minTerm === null) {
    return;
  }

  let minAcadYear = Math.floor((minTerm % 1000) / 10);
  for (let item of checklist) {
    if (item.isCompleted && item.termCode) {
      let T = parseInt(String(item.termCode)) || 0;
      let acadYear = Math.floor((T % 1000) / 10);
      let actualYear = acadYear - minAcadYear + 1;
      let actualSem = T % 10;

      let recYear = parseInt(String(item.cc?.year)) || 0;
      let recSem = parseInt(String(item.cc?.sem)) || 0;

      if (recYear > 0 && recSem > 0 && recSem !== 5) {
        let actualRank = actualYear * 10 + actualSem;
        let recRank = recYear * 10 + recSem;
        if (actualRank < recRank) {
          item.isOutOfOrder = true;
          item.outOfOrderReason = "early";
        }
      }
    }
  }
}

function attachFailedTakes(
  checklist: ChecklistCourseStandalone[],
  gradesRaw: StudentGradeTerm[]
) {
  for (const item of checklist) {
    let courseId = item.courseId || item.cc?.course?.course_id;
    if (!courseId) {
      item.failedTakes = [];
      continue;
    }

    let failedTakes = [];
    for (const term of gradesRaw) {
      if (!term.values) {
        continue;
      }
      for (const rec of term.values) {
        let recId = (rec.course && rec.course.course_id) || rec.course_id;
        if (String(recId) === String(courseId)) {
          let grade = parseFloat(rec.grade);
          let passed = rec.grade === "S" || grade <= 3.0;
          if (!passed && !isNaN(grade)) {
            failedTakes.push({
              grade: rec.grade,
              termCode: rec.term,
              termName: term.term,
              courseId: recId,
            });
          }
        }
      }
    }
    item.failedTakes = failedTakes;
  }
}

/**
 * Matches a student's raw grade history and planned courses against the selected
 * curriculum's required courses, equivalent groups, and elective/major slots,
 * flagging out-of-order completions and failed attempts.
 *
 * @param selectedCurriculum - Active curriculum definition.
 * @param gradesRaw - Raw student grade records grouped by term.
 * @returns Flat list of checklist entries representing required, placeholder, and unaccounted courses.
 */
export function getCurriculumChecklist(
  selectedCurriculum: Curriculum | null | undefined,
  gradesRaw: StudentGradeTerm[]
) {
  if (!selectedCurriculum || !selectedCurriculum.curriculum_courses) {
    return [];
  }

  let curriculumId = selectedCurriculum.curriculum_id || 0;

  // Deep clone selectedCurriculum to avoid mutating the cached object across calls
  selectedCurriculum = JSON.parse(JSON.stringify(selectedCurriculum));

  // Sort gradesRaw chronologically based on the term code of their grades
  gradesRaw = sortTermsChronologically(gradesRaw);

  let planMode = Boolean(getValSilent("plan_mode"));
  let shouldApplyHiding = shouldApplyGradeHiding();
  let ignoredList = getIgnoredGradesList(curriculumId);

  let { availablePool } = buildPassedGradePool(
    gradesRaw,
    shouldApplyHiding,
    ignoredList
  );
  const planData = planMode ? getPlanData(curriculumId) : {};

  // Keep only non-placeholder required courses scheduled for valid years/semesters
  let specificRequiredCourses: CurriculumCourseItem[] = [];
  for (const cc of selectedCurriculum.curriculum_courses) {
    if (!cc.course) {
      continue;
    }
    let yr = parseInt(String(cc.year)) || 0;
    let sm = parseInt(String(cc.sem)) || 0;
    if (
      cc.course_type === "REQUIRED" &&
      !isPlaceholderSlot(cc) &&
      yr > 0 &&
      sm > 0
    ) {
      specificRequiredCourses.push(cc);
    }
  }

  // Sort specific required courses chronologically by year and semester
  specificRequiredCourses.sort((a, b) => {
    let yrA = parseInt(String(a.year)) || 0;
    let smA = parseInt(String(a.sem)) || 0;
    let yrB = parseInt(String(b.year)) || 0;
    let smB = parseInt(String(b.sem)) || 0;
    return yrA * 10 + smA - (yrB * 10 + smB);
  });

  // Automatically pair HK 12 and HK 13 courses in the same year and semester
  pairHkCourses(specificRequiredCourses);

  // Keep track of specific required course IDs
  let specificRequiredIds = new Set();
  for (const cc of specificRequiredCourses) {
    if (cc.course && cc.course.course_id) {
      specificRequiredIds.add(cc.course.course_id);
    }
  }

  let defaultMajorPrefix = getDefaultMajorPrefix(selectedCurriculum, "");

  let checklist: ChecklistCourseStandalone[] = [];
  let unmatchedSpecificRequired: CurriculumCourseItem[] = [];

  // Match non-group specific required courses
  for (const cc of specificRequiredCourses) {
    if (cc.group_id === null || cc.group_id === undefined) {
      let courseId = parseInt(String(cc.course?.course_id)) || 0;
      let matchedRec = null;

      if (courseId === 2642 || courseId === 821) {
        if (availablePool[2642] && availablePool[2642].length > 0) {
          matchedRec = availablePool[2642].shift();
        } else if (availablePool[821] && availablePool[821].length > 0) {
          matchedRec = availablePool[821].shift();
        }
      } else if (
        courseId === 814 ||
        courseId === 815 ||
        courseId === 20051 ||
        courseId === 20052
      ) {
        if (
          (availablePool[814] && availablePool[814].length > 0) ||
          (availablePool[20051] && availablePool[20051].length > 0)
        ) {
          matchedRec =
            (availablePool[814] && availablePool[814].shift()) ||
            availablePool[20051].shift();
        } else if (
          (availablePool[815] && availablePool[815].length > 0) ||
          (availablePool[20052] && availablePool[20052].length > 0)
        ) {
          matchedRec =
            (availablePool[815] && availablePool[815].shift()) ||
            availablePool[20052].shift();
        }
      } else {
        if (availablePool[courseId] && availablePool[courseId].length > 0) {
          matchedRec = availablePool[courseId].shift();
        }
      }

      if (matchedRec) {
        checklist.push({
          cc: cc,
          isCompleted: true,
          completedWith:
            matchedRec.course?.course_code || cc.course?.course_code,
          grade: matchedRec.grade,
          termCode: matchedRec.term,
          termName: matchedRec.termName,
          gradeUnits: getCourseUnits(matchedRec, 3),
          courseId: matchedRec.course?.course_id || matchedRec.course_id,
        });
      } else {
        unmatchedSpecificRequired.push(cc);
      }
    }
  }

  // Match group requirements (grouping by group_id AND semester to handle separate slots)
  let groupsMap: Record<string, CurriculumCourseItem[]> = {};
  for (const cc of specificRequiredCourses) {
    if (cc.group_id !== null && cc.group_id !== undefined) {
      let uniqueKey = cc.year + "-" + cc.sem + "-" + cc.group_id;
      if (!groupsMap[uniqueKey]) {
        groupsMap[uniqueKey] = [];
      }
      groupsMap[uniqueKey].push(cc);
    }
  }

  for (let uniqueKey in groupsMap) {
    if (groupsMap.hasOwnProperty(uniqueKey)) {
      let groupCourses = groupsMap[uniqueKey];
      let matchedRec: GradeEntry | null = null;
      let matchedCourseCode: string | null = null;

      for (const cc of groupCourses) {
        let courseId = parseInt(String(cc.course?.course_id)) || 0;
        if (courseId === 2642 || courseId === 821) {
          if (availablePool[2642] && availablePool[2642].length > 0) {
            matchedRec = availablePool[2642].shift();
            matchedCourseCode = "HIST 1";
            break;
          } else if (availablePool[821] && availablePool[821].length > 0) {
            matchedRec = availablePool[821].shift();
            matchedCourseCode = "KAS 1";
            break;
          }
        } else if (
          courseId === 814 ||
          courseId === 815 ||
          courseId === 20051 ||
          courseId === 20052
        ) {
          if (
            (availablePool[814] && availablePool[814].length > 0) ||
            (availablePool[20051] && availablePool[20051].length > 0)
          ) {
            matchedRec =
              (availablePool[814] && availablePool[814].shift()) ||
              availablePool[20051].shift();
            matchedCourseCode = "HK 12";
            break;
          } else if (
            (availablePool[815] && availablePool[815].length > 0) ||
            (availablePool[20052] && availablePool[20052].length > 0)
          ) {
            matchedRec =
              (availablePool[815] && availablePool[815].shift()) ||
              availablePool[20052].shift();
            matchedCourseCode = "HK 13";
            break;
          }
        } else {
          if (availablePool[courseId] && availablePool[courseId].length > 0) {
            matchedRec = availablePool[courseId].shift();
            matchedCourseCode = cc.course?.course_code;
            break;
          }
        }
      }

      if (matchedRec) {
        let matchedCc = groupCourses[0];
        let targetId =
          (matchedRec.course && matchedRec.course.course_id) ||
          matchedRec.course_id;
        for (const cc of groupCourses) {
          if (cc.course && String(cc.course.course_id) === String(targetId)) {
            matchedCc = cc;
            break;
          }
        }
        checklist.push({
          cc: matchedCc,
          isCompleted: true,
          completedWith: matchedCourseCode,
          completedTitle: matchedRec.course?.title || matchedCc.course?.title,
          grade: matchedRec.grade,
          termCode: matchedRec.term,
          termName: matchedRec.termName,
          gradeUnits: getCourseUnits(matchedRec, 3),
          courseId: matchedRec.course?.course_id || matchedRec.course_id,
        });
      } else {
        for (const cc of groupCourses) {
          let cId = cc.course?.course_id || cc.course_id;
          let plannedGrade = planMode
            ? planData[getPlanSlotKey(cId, cc.year, cc.sem)]?.grade
            : undefined;
          checklist.push({
            cc: cc,
            isCompleted: false,
            completedWith: undefined,
            grade: plannedGrade || undefined,
            plannedGrade: plannedGrade || undefined,
            courseId: cId,
          });
        }
      }
    }
  }

  for (const cc of unmatchedSpecificRequired) {
    let courseId = cc.course?.course_id || cc.course_id;
    let slotKey = getPlanSlotKey(courseId, cc.year, cc.sem);
    let plannedGrade = planMode ? planData[slotKey]?.grade || null : null;

    checklist.push({
      cc: cc,
      isCompleted: false,
      completedWith: undefined,
      grade: plannedGrade || undefined,
      plannedGrade: plannedGrade || undefined,
      courseId: courseId,
    });
  }

  // Construct virtual placeholder slots from curriculum_structures and MAJOR/SPECIALIZED courses
  interface PlaceholderSlot {
    cc: CurriculumCourseItem;
    type: string;
    slotIndex: number;
    plannedCourseCode?: string;
    plannedGrade?: string;
    matchedRec?: GradeEntry | null;
    isMatched?: boolean;
    unmatchedPlannedCode?: string;
    unmatchedPlannedGrade?: string;
  }
  let placeholderRequiredSlots: PlaceholderSlot[] = [];
  let typeSlotCounters: Record<string, number> = {};
  /**
   * Returns and increments the sequential slot index for a given year, semester,
   * and placeholder course type.
   *
   * @param year - Curriculum year level.
   * @param sem - Semester number.
   * @param type - Placeholder slot type.
   * @returns Zero-based slot index.
   */
  const getNextSlotIndex = function (
    year: string | number,
    sem: string | number,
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
    // GE Electives first
    for (const struct of selectedCurriculum.curriculum_structures) {
      let geCount = parseInt(String(struct.ge_elective_count)) || 0;
      for (let i = 0; i < geCount; i++) {
        placeholderRequiredSlots.push({
          cc: {
            year: struct.year,
            sem: struct.sem,
            course_type: "REQUIRED",
            course: {
              course_code: "GE ELECTIVE",
              title: "General Education Elective",
              units: 3,
            },
          },
          type: "GE_ELECTIVE",
          slotIndex: getNextSlotIndex(
            struct.year || 0,
            struct.sem || 0,
            "GE_ELECTIVE"
          ),
        });
      }
    }
    // General Electives second
    for (const struct of selectedCurriculum.curriculum_structures) {
      let elCount = parseInt(String(struct.elective_count)) || 0;
      for (let i = 0; i < elCount; i++) {
        placeholderRequiredSlots.push({
          cc: {
            year: struct.year,
            sem: struct.sem,
            course_type: "REQUIRED",
            course: {
              course_code: "ELECTIVE",
              title: "Elective Course",
              units: 3,
            },
          },
          type: "ELECTIVE",
          slotIndex: getNextSlotIndex(
            struct.year || 0,
            struct.sem || 0,
            "ELECTIVE"
          ),
        });
      }
    }
    // MAJOR Electives third
    for (const struct of selectedCurriculum.curriculum_structures) {
      let majorCount = parseInt(String(struct.major_count)) || 0;
      for (let i = 0; i < majorCount; i++) {
        placeholderRequiredSlots.push({
          cc: {
            year: struct.year,
            sem: struct.sem,
            course_type: "MAJOR",
            course: {
              course_code: "MAJOR",
              title: "Major Course",
              units: 3,
            },
          },
          type: "MAJOR",
          slotIndex: getNextSlotIndex(
            struct.year || 0,
            struct.sem || 0,
            "MAJOR"
          ),
        });
      }
    }
    // SPECIALIZED Electives fourth
    for (const struct of selectedCurriculum.curriculum_structures) {
      let specializedCount = parseInt(String(struct.specialized_count)) || 0;
      for (let i = 0; i < specializedCount; i++) {
        placeholderRequiredSlots.push({
          cc: {
            year: struct.year,
            sem: struct.sem,
            course_type: "SPECIALIZED",
            course: {
              course_code: "SPECIALIZED",
              title: "Specialized Course",
              units: 3,
            },
          },
          type: "SPECIALIZED",
          slotIndex: getNextSlotIndex(
            struct.year || 0,
            struct.sem || 0,
            "SPECIALIZED"
          ),
        });
      }
    }
  }

  // Add MAJOR, SPECIALIZED, GE, and ELECTIVE placeholders from curriculum_courses
  for (const cc of selectedCurriculum.curriculum_courses) {
    if (!cc.course) {
      continue;
    }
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

      placeholderRequiredSlots.push({
        cc: {
          year: cc.year,
          sem: cc.sem,
          course_type: cc.course_type,
          course: {
            course_code: cc.course.course_code,
            title: cc.course.title,
            units: cc.course.units || 3,
          },
        },
        type: slotType,
        slotIndex: getNextSlotIndex(cc.year || 0, cc.sem || 0, slotType),
      });
    }
  }

  // Sort placeholder slots chronologically by year and semester
  placeholderRequiredSlots.sort((a, b) => {
    let yrA = parseInt(String(a.cc.year)) || 0;
    let smA = parseInt(String(a.cc.sem)) || 0;
    let yrB = parseInt(String(b.cc.year)) || 0;
    let smB = parseInt(String(b.cc.sem)) || 0;
    return yrA * 10 + smA - (yrB * 10 + smB);
  });

  // Load planned courses from storage based on slot index coordinates
  curriculumId = selectedCurriculum.curriculum_id || 0;
  if (planMode) {
    for (const slot of placeholderRequiredSlots) {
      if (slot.slotIndex !== undefined && slot.slotIndex !== null) {
        let slotKey = getPlanSlotKey(
          "",
          slot.cc.year,
          slot.cc.sem,
          slot.type,
          slot.slotIndex
        );
        let entry = planData[slotKey];
        if (entry?.courseCode) {
          slot.plannedCourseCode = entry.courseCode;
        }
        if (entry?.grade) {
          slot.plannedGrade = entry.grade;
        }
      }
    }
  }

  // Build coursesMap to lookup course titles for planned courses
  let coursesMap: Record<string, string | undefined> = {};
  if (gradesRaw) {
    for (const term of gradesRaw) {
      if (term.values) {
        for (const gradeRec of term.values) {
          if (gradeRec.course && gradeRec.course.course_code) {
            coursesMap[
              gradeRec.course.course_code.toUpperCase().replace(/\s+/g, "")
            ] = gradeRec.course.title;
          }
        }
      }
    }
  }
  if (selectedCurriculum.curriculum_courses) {
    for (const cc of selectedCurriculum.curriculum_courses) {
      if (cc.course && cc.course.course_code) {
        coursesMap[cc.course.course_code.toUpperCase().replace(/\s+/g, "")] =
          cc.course.title;
      }
    }
  }

  /**
   * Determines whether a passed grade record `rec` can satisfy a curriculum
   * placeholder `slot` (GE elective, elective, major, or specialized).
   *
   * @param slot - Placeholder slot descriptor and optional planned course code.
   * @param rec - Candidate passed grade record.
   * @returns `true` if `rec` satisfies `slot`.
   */
  const matchesPlaceholder = function (
    slot: {
      type: string;
      plannedCourseCode?: string;
      cc?: CurriculumCourseItem;
    },
    rec: GradeEntry
  ): boolean {
    if (!rec || !rec.course) {
      return false;
    }
    let slotType = slot.type;
    let passedCode = (rec.course.course_code || "")
      .toUpperCase()
      .replace(/\s+/g, "");
    let passedTitle = (rec.course.title || "").toUpperCase();
    let passedTitleRaw = rec.course.title || "";
    let passedId = (rec.course && rec.course.course_id) || rec.course_id;

    if (passedCode.startsWith("HK") || passedCode.startsWith("NSTP")) {
      return false;
    }

    if (slot.plannedCourseCode) {
      let plannedCodeNorm = slot.plannedCourseCode
        .toUpperCase()
        .replace(/\s+/g, "");
      if (passedCode === plannedCodeNorm) {
        if (
          slotType === "ELECTIVE" &&
          (passedTitleRaw.includes("(GE).") || passedTitle.includes("(GE)."))
        ) {
          return false;
        }
        return true;
      }
      return false;
    }

    if (slotType === "GE_ELECTIVE") {
      // Check if title contains "(GE)." and it is not a specific required course
      if (passedTitleRaw.includes("(GE).") || passedTitle.includes("(GE).")) {
        if (!specificRequiredIds.has(passedId)) {
          return true;
        }
      }
      return false;
    }

    if (slotType === "ELECTIVE") {
      // It is an elective if it is not a specific required course and is NOT a GE elective
      if (passedTitleRaw.includes("(GE).") || passedTitle.includes("(GE).")) {
        return false;
      }
      if (!specificRequiredIds.has(passedId)) {
        return true;
      }
      return false;
    }

    if (slotType === "MAJOR" || slotType === "SPECIALIZED") {
      let slotCourseCode = slot.cc?.course?.course_code || "";
      let slotCode = slotCourseCode.toUpperCase().replace(/\s+/g, "");
      let slotPrefixMatch = slotCourseCode.match(/^[A-Za-z]+/);
      let slotPrefix = slotPrefixMatch ? slotPrefixMatch[0] : "";
      if (
        slotPrefix === "MAJOR" ||
        slotPrefix === "MAJ" ||
        slotPrefix === "SPECIALIZED" ||
        slotPrefix === "SPEC" ||
        !slotPrefix
      ) {
        slotPrefix = defaultMajorPrefix;
      }
      if (slotPrefix) {
        let prefixUpper = slotPrefix.toUpperCase();
        if (passedCode.startsWith(prefixUpper)) {
          if (!specificRequiredIds.has(passedId)) {
            return true;
          }
        }
      }
      return false;
    }

    return false;
  };

  // Load all planned courses from storage for this curriculum
  let allPlanned = [];
  if (planMode) {
    for (const [slotKey, entry] of Object.entries(planData)) {
      if (slotKey.startsWith("slot:") && entry?.courseCode) {
        let parts = slotKey.slice("slot:".length).split(":");
        if (parts.length >= 4) {
          let year = parts[0];
          let sem = parts[1];
          let type = parts[2];
          let slotIndex = parseInt(parts[3]);
          allPlanned.push({
            year: year,
            sem: sem,
            type: type,
            slotIndex: slotIndex,
            courseCode: String(entry.courseCode).trim(),
          });
        }
      }
    }
  }

  let plannedByType: Record<string, any[]> = {};
  for (const p of allPlanned) {
    if (!plannedByType[p.type]) {
      plannedByType[p.type] = [];
    }
    plannedByType[p.type].push(p);
  }

  // Match each slot type
  let slotTypes = ["GE_ELECTIVE", "ELECTIVE", "MAJOR", "SPECIALIZED"];
  for (const type of slotTypes) {
    let typeSlots = placeholderRequiredSlots.filter((s) => s.type === type);
    let typePlanned = plannedByType[type] || [];

    // Pass 1: Match planned courses that are actually taken (grades)
    for (const p of typePlanned) {
      let normPlanned = p.courseCode.toUpperCase().replace(/\s+/g, "");
      let matchedRec = null;
      for (let norm in availablePool) {
        if (
          availablePool.hasOwnProperty(norm) &&
          availablePool[norm] &&
          availablePool[norm].length > 0
        ) {
          for (let i = 0; i < availablePool[norm].length; i++) {
            let rec = availablePool[norm][i];
            let passedCode = (rec.course?.course_code || "")
              .toUpperCase()
              .replace(/\s+/g, "");
            if (passedCode === normPlanned) {
              let passedTitle = (rec.course?.title || "").toUpperCase();
              let passedTitleRaw = rec.course?.title || "";
              if (
                type === "ELECTIVE" &&
                (passedTitleRaw.includes("(GE).") ||
                  passedTitle.includes("(GE)."))
              ) {
                continue;
              }
              matchedRec = availablePool[norm].splice(i, 1)[0];
              break;
            }
          }
        }
        if (matchedRec) {
          break;
        }
      }

      if (matchedRec) {
        // Find target slot matching p's coordinates
        let targetSlot = typeSlots.find(
          (s) =>
            String(s.cc.year) === String(p.year) &&
            String(s.cc.sem) === String(p.sem) &&
            Number(s.slotIndex) === Number(p.slotIndex)
        );
        if (targetSlot && !targetSlot.matchedRec) {
          targetSlot.matchedRec = matchedRec;
          targetSlot.plannedCourseCode = p.courseCode;
          targetSlot.isMatched = true;
        } else {
          let emptySlot = typeSlots.find((s) => !s.isMatched);
          if (emptySlot) {
            emptySlot.matchedRec = matchedRec;
            emptySlot.plannedCourseCode = p.courseCode;
            emptySlot.isMatched = true;
          }
        }
        p.isConsumed = true;
      }
    }

    // Pass 2: Match any remaining actual grades in availablePool to slots of this type
    for (const slot of typeSlots) {
      if (!slot.isMatched) {
        let matchedRec = null;
        for (let norm in availablePool) {
          if (
            availablePool.hasOwnProperty(norm) &&
            availablePool[norm] &&
            availablePool[norm].length > 0
          ) {
            for (let i = 0; i < availablePool[norm].length; i++) {
              let rec = availablePool[norm][i];
              if (matchesPlaceholder(slot, rec)) {
                matchedRec = availablePool[norm].splice(i, 1)[0];
                break;
              }
            }
          }
          if (matchedRec) {
            break;
          }
        }

        if (matchedRec) {
          slot.matchedRec = matchedRec;
          slot.isMatched = true;
        }
      }
    }

    // Pass 3: Assign remaining planned courses to remaining unmatched slots of this type
    let unconsumedPlanned = typePlanned.filter((p) => !p.isConsumed);
    for (const slot of typeSlots) {
      if (!slot.isMatched) {
        let pIndex = unconsumedPlanned.findIndex(
          (p) =>
            String(p.year) === String(slot.cc.year) &&
            String(p.sem) === String(slot.cc.sem) &&
            Number(p.slotIndex) === Number(slot.slotIndex)
        );
        if (pIndex !== -1) {
          let p = unconsumedPlanned.splice(pIndex, 1)[0];
          slot.plannedCourseCode = p.courseCode;
        } else {
          slot.plannedCourseCode = undefined;
        }
      }
    }
  }

  // Now push all placeholderRequiredSlots to checklist
  for (const slot of placeholderRequiredSlots) {
    if (slot.matchedRec) {
      let matchedRec = slot.matchedRec;
      checklist.push({
        cc: slot.cc,
        isCompleted: true,
        completedWith:
          matchedRec.course?.course_code || slot.cc.course?.course_code,
        completedTitle: matchedRec.course?.title || slot.cc.course?.title,
        grade: matchedRec.grade,
        isPlaceholder: true,
        placeholderType: slot.type,
        termCode: matchedRec.term,
        termName: matchedRec.termName,
        gradeUnits: getCourseUnits(matchedRec, 3),
        slotIndex: slot.slotIndex,
        plannedCourseCode: slot.plannedCourseCode,
        courseId: matchedRec.course?.course_id || matchedRec.course_id,
      });
    } else {
      if (slot.plannedCourseCode) {
        let normPlanned = slot.plannedCourseCode
          .toUpperCase()
          .replace(/\s+/g, "");
        let plannedTitle =
          coursesMap[normPlanned] ||
          slot.cc.course?.title ||
          slot.plannedCourseCode;
        checklist.push({
          cc: slot.cc,
          isCompleted: false,
          completedWith: slot.plannedCourseCode,
          completedTitle: plannedTitle,
          grade: slot.plannedGrade || undefined,
          isPlaceholder: true,
          placeholderType: slot.type,
          slotIndex: slot.slotIndex,
          plannedCourseCode: slot.plannedCourseCode,
          isPlannedOnly: true,
          plannedGrade: slot.plannedGrade || undefined,
        });
      } else {
        checklist.push({
          cc: slot.cc,
          isCompleted: false,
          completedWith: null,
          grade: null,
          isPlaceholder: true,
          placeholderType: slot.type,
          slotIndex: slot.slotIndex,
          plannedCourseCode: null,
        });
      }
    }
  }

  for (let norm in availablePool) {
    if (availablePool.hasOwnProperty(norm)) {
      for (const rec of availablePool[norm]) {
        let fakeCc = {
          year: 0,
          sem: "5",
          course_type: "ELECTIVE",
          course: {
            course_id: rec.course?.course_id || rec.course_id,
            course_code: rec.course?.course_code || norm,
            title: rec.course?.title || "Passed Course",
            units: rec.unit_taken || (rec.course && rec.course.units) || 3,
          },
        };
        checklist.push({
          cc: fakeCc,
          isCompleted: true,
          completedWith: fakeCc.course.course_code,
          grade: rec.grade,
          termCode: rec.term,
          termName: rec.termName,
          gradeUnits: getCourseUnits(rec, 3),
          courseId: rec.course?.course_id || rec.course_id,
        });
      }
    }
  }

  let representedCourseIds = new Set();
  for (let item of checklist) {
    let cId = item.courseId || item.cc?.course?.course_id;
    if (cId) {
      representedCourseIds.add(String(cId));
    }
  }

  for (const term of gradesRaw) {
    if (term.values) {
      for (const rec of term.values) {
        let recId = (rec.course && rec.course.course_id) || rec.course_id;
        let termCode = rec.term;
        if (
          shouldApplyHiding &&
          recId &&
          termCode &&
          (ignoredList.includes(
            recId + "_" + termCode + "_" + (rec.grade || "")
          ) ||
            ignoredList.includes(recId + "_" + termCode))
        ) {
          continue;
        }
        if (recId && !representedCourseIds.has(String(recId))) {
          let fakeCc = {
            year: 0,
            sem: "5",
            course_type: "ELECTIVE",
            course: {
              course_id: typeof recId === "number" ? recId : parseInt(recId),
              course_code:
                rec.course?.course_code || rec.course_code || "Unknown",
              title: rec.course?.title || "Course",
              units: getCourseUnits(rec, 3),
            },
          };
          checklist.push({
            cc: fakeCc,
            isCompleted: false,
            completedWith: undefined,
            grade: undefined,
            gradeUnits: getCourseUnits(rec, 3),
            courseId: recId,
          });
          representedCourseIds.add(String(recId));
        }
      }
    }
  }

  annotateOutOfOrderCourses(checklist);
  attachFailedTakes(checklist, gradesRaw);

  return checklist;
}

/**
 * Groups a flat curriculum checklist into chronologically sorted year/semester
 * buckets, consolidating courses that share a `group_id` into equivalent groups.
 *
 * @param checklistList - Flat checklist entries produced by `getCurriculumChecklist`.
 * @returns Term-grouped checklist sorted by year and semester.
 */
export function groupChecklistCourses(
  checklistList: ChecklistCourseStandalone[]
) {
  let terms: Record<
    string,
    {
      year: string | number;
      sem: string | number;
      standalone: ChecklistCourseStandalone[];
      groups: Record<string, ChecklistCourseGroup>;
    }
  > = {};

  for (let item of checklistList) {
    let cc = item.cc;
    if (!cc) {
      continue;
    }
    let termKey = cc.year + "-" + cc.sem;
    if (!terms[termKey]) {
      terms[termKey] = {
        year: cc.year || 0,
        sem: cc.sem || 0,
        standalone: [],
        groups: {},
      };
    }

    if (cc.group_id !== null && cc.group_id !== undefined) {
      let gid = String(cc.group_id);
      if (!terms[termKey].groups[gid]) {
        terms[termKey].groups[gid] = {
          courses: [],
          isCompleted: false,
          completedWith: null,
          completedTitle: null,
          grade: null,
          termCode: null,
          termName: null,
          isOutOfOrder: false,
          outOfOrderReason: null,
          completedCourseId: null,
          gradeUnits: null,
          courseId: null,
          failedTakes: [],
        };
      }
      terms[termKey].groups[gid].courses!.push(cc);

      if (item.isCompleted && !terms[termKey].groups[gid].isCompleted) {
        let g = terms[termKey].groups[gid];
        g.isCompleted = true;
        g.completedWith = item.completedWith;
        g.completedTitle = item.completedTitle;
        g.grade = item.grade;
        g.termCode = item.termCode;
        g.termName = item.termName;
        g.isOutOfOrder = item.isOutOfOrder;
        g.outOfOrderReason = item.outOfOrderReason;
        g.completedCourseId = item.cc?.course?.course_id || null;
        g.gradeUnits = item.gradeUnits;
        g.courseId = item.courseId;
      } else if (!terms[termKey].groups[gid].isCompleted) {
        let g = terms[termKey].groups[gid];
        g.completedWith = item.completedWith;
        g.completedTitle = item.completedTitle;
        g.grade = item.grade;
        g.termCode = item.termCode;
        g.termName = item.termName;
        g.isOutOfOrder = item.isOutOfOrder;
        g.outOfOrderReason = item.outOfOrderReason;
        g.gradeUnits = item.gradeUnits;
        g.courseId = item.courseId;
        if (item.plannedGrade) {
          g.plannedGrade = item.plannedGrade;
          g.plannedCourseId = item.courseId;
        }
      }

      if (item.failedTakes && item.failedTakes.length > 0) {
        terms[termKey].groups[gid].failedTakes!.push(...item.failedTakes);
      }
    } else {
      terms[termKey].standalone.push(item);
    }
  }

  let sortedTerms: ChecklistTermGroup[] = (
    Object.values(terms) as ChecklistTermGroup[]
  ).sort((a, b) => {
    let yA = parseInt(String(a.year)) || 0;
    let yB = parseInt(String(b.year)) || 0;
    if (yA !== yB) {
      return yA - yB;
    }
    let sA = parseInt(String(a.sem)) || 0;
    let sB = parseInt(String(b.sem)) || 0;
    return sA - sB;
  });

  return sortedTerms;
}
