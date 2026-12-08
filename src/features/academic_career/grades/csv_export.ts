/**
 * @file CSV export utility for student grades across enrolled terms.
 */

import {
  sortTermsChronologically,
  getCourseTypeMap,
  computeTermGrades,
} from "#core/course_utils.js";
/**
 * @file CSV export utility for student grades across enrolled terms.
 */

import { getValSilent } from "#core/globals.js";
/**
 * @file CSV export utility for student grades across enrolled terms.
 */

import { StorageKeys } from "#core/storage_keys.js";
import type { StudentGradeTerm } from "#types/plan.js";

/**
 * Escapes a single CSV field value, wrapping it in quotes if it contains
 * commas, quotes, or newlines.
 *
 * @param field - Raw cell value to escape.
 * @returns RFC 4180-safe CSV field string.
 */
function escapeCsvField(field: string | number | null | undefined): string {
  let str = String(field ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates a CSV file of all graded courses sorted chronologically by term
 * and triggers a browser download (`grades.csv`).
 *
 * @param gradesRaw - Raw student grade records grouped by term.
 */
export function exportGradesAsCsv(gradesRaw: StudentGradeTerm[]) {
  let csvRows = [["Term", "Course Code", "Title", "Type", "Units", "Grade"]];

  let selectedCurriculum = getValSilent(StorageKeys.SELECTED_CURRICULUM);
  let sortedTerms = sortTermsChronologically(gradesRaw);
  let typeMap = getCourseTypeMap(selectedCurriculum, gradesRaw);

  for (const term of sortedTerms) {
    let termLabel = term.term || "Term";
    if (term.values[0] && term.values[0].grade_term) {
      let gt = term.values[0].grade_term;
      if (gt.ay && gt.term) {
        termLabel = `${gt.ay} - ${gt.term}`;
      }
    }

    let summary = computeTermGrades(term);
    for (const course of summary.courses) {
      let termCode = course.term || "";
      let normCode = course.code.toUpperCase().replace(/\s+/g, "");

      let typeText =
        typeMap[`${course.courseId}_${termCode}`] ||
        typeMap[course.courseId] ||
        typeMap[`CODE_${normCode}_${termCode}`] ||
        typeMap[`CODE_${normCode}`] ||
        "";

      if (!typeText) {
        if (course.isGe) {
          typeText = "GE";
        } else {
          typeText = (course.raw.course && course.raw.course.type) || "";
        }
      }

      csvRows.push([
        termLabel,
        course.code,
        course.cleanTitle,
        typeText,
        String(course.displayUnits),
        String(course.displayGrade),
      ]);
    }
  }

  const csvContent = csvRows
    .map((row) => row.map(escapeCsvField).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const downloadAnchor = document.createElement("a");
  downloadAnchor.setAttribute("href", url);
  downloadAnchor.setAttribute("download", "grades.csv");
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  URL.revokeObjectURL(url);
}
