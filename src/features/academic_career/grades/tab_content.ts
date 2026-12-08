/**
 * @file Grades subtab renderer displaying term-by-term course grades and export
 * actions (CSV, JSON, Print).
 */

import { getValSilent } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import {
  sortTermsChronologically,
  getCourseTypeMap,
  computeTermGrades,
} from "#core/course_utils.js";
import { printGrades } from "./pdf_export.js";
import { exportGradesAsCsv } from "./csv_export.js";
import { createDropdown, renderEmptyState } from "#core/ui.js";
import type { StudentGradeTerm } from "#types/plan.js";
import type { GwaDataSummary } from "../term_statistics/tab_content.js";
import van from "vanjs-core";

const { div, h3, button, span, table, thead, tbody, tr, th, td } = van.tags;

/**
 * Renders the Grades subtab into `container`, including the export dropdown
 * (CSV, JSON, Print) and a chronological table of courses with per-term unit
 * and GWA summaries.
 *
 * @param container - Target element for the Grades tab content.
 * @param gradesRaw - Raw student grade records grouped by term.
 * @param gwaData - Cumulative GWA summary passed to the print exporter.
 * @returns The rendered table wrapper element, or `undefined` if no grades exist.
 */
export function renderGradesTab(
  container: HTMLElement,
  gradesRaw: StudentGradeTerm[],
  gwaData: GwaDataSummary
) {
  container.replaceChildren();

  if (!gradesRaw || gradesRaw.length === 0) {
    container.appendChild(
      renderEmptyState({
        icon: "lucide:graduation-cap",
        title: "No grades data available.",
        subtitle:
          "Grades will appear once you've loaded your Student Grades in AMIS.",
      })
    );
    return;
  }

  // Sort terms chronologically based on term code
  let sortedTerms = sortTermsChronologically(gradesRaw);

  if (sortedTerms.length === 0) {
    container.appendChild(
      renderEmptyState({
        icon: "lucide:graduation-cap",
        title: "No term grades available.",
        subtitle: "No graded courses found across enrolled terms.",
      })
    );
    return;
  }

  // Top action header
  const exportDropdown = createDropdown({
    id: "damis-grades-export-dropdown",
    triggerId: "damis-grades-export-trigger",
    menuId: "damis-grades-export-menu",
    label: "Export",
    icon: "mdi:download",
    items: [
      {
        id: "damis-download-csv-grades-btn",
        label: "Download CSV",
        icon: "mdi:file-delimited",
        onClick: () => {
          exportGradesAsCsv(gradesRaw);
        },
      },
      {
        id: "damis-download-json-grades-btn",
        label: "Download JSON",
        icon: "mdi:code-json",
        onClick: () => {
          const dataStr =
            "data:text/json;charset=utf-8," +
            encodeURIComponent(JSON.stringify(gradesRaw, null, 2));
          const downloadAnchor = document.createElement("a");
          downloadAnchor.setAttribute("href", dataStr);
          downloadAnchor.setAttribute("download", "grades.json");
          document.body.appendChild(downloadAnchor);
          downloadAnchor.click();
          downloadAnchor.remove();
        },
      },
      {
        id: "damis-print-grades-btn",
        label: "Print",
        icon: "mdi:printer",
        onClick: () => {
          printGrades(gradesRaw, gwaData);
        },
      },
    ],
  });

  let headerDiv = div(
    { class: "damis-tab-header" },
    div(h3({ class: "damis-section-title" }, "Grades")),
    exportDropdown
  );
  container.appendChild(headerDiv);

  let selectedCurriculum = getValSilent(StorageKeys.SELECTED_CURRICULUM);
  let typeMap = getCourseTypeMap(selectedCurriculum, gradesRaw);

  let tableRowNodes = [];
  for (const term of sortedTerms) {
    let termLabel = term.term || "Term";
    if (term.values[0] && term.values[0].grade_term) {
      let gt = term.values[0].grade_term;
      if (gt.ay && gt.term) {
        termLabel = `${gt.ay} \u2013 ${gt.term}`;
      }
    }

    let summary = computeTermGrades(term);

    tableRowNodes.push(
      tr({ class: "damis-table-header-row" }, td({ colspan: "5" }, termLabel))
    );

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

      let gradeColor = "damis-text-body damis-font-medium";
      if (
        course.gradeStr.toUpperCase() === "S" ||
        (course.isNumeric && course.gradeNum <= 3.0)
      ) {
        gradeColor = "damis-text-pass damis-font-semibold";
      } else if (
        course.gradeStr.toUpperCase() === "U" ||
        (course.isNumeric && course.gradeNum > 3.0)
      ) {
        gradeColor = "damis-text-danger damis-font-semibold";
      } else if (
        course.gradeStr.toUpperCase() === "DRP" ||
        course.gradeStr.toUpperCase() === "INC"
      ) {
        gradeColor = "damis-text-warn damis-font-semibold";
      }

      tableRowNodes.push(
        tr(
          td({ class: "damis-font-bold" }, course.code),
          td(course.cleanTitle),
          td({ class: "damis-text-sm damis-text-secondary" }, typeText),
          td(
            { class: "damis-text-center damis-font-medium" },
            course.displayUnits
          ),
          td({ class: `damis-text-center ${gradeColor}` }, course.displayGrade)
        )
      );
    }

    // Summary row for total units
    tableRowNodes.push(
      tr(
        { class: "damis-table-total-row" },
        td({ colspan: "3" }, "Total Units"),
        td({ colspan: "2", class: "damis-text-center" }, summary.unitsDisplay)
      )
    );

    // Summary row for Term GWA
    tableRowNodes.push(
      tr(
        { class: "damis-table-total-row" },
        td({ colspan: "3" }, "Term GWA"),
        td({ colspan: "2", class: "damis-text-center" }, summary.gwaDisplay)
      )
    );
  }

  let tableWrapper = div(
    { class: "damis-table-container" },
    div(
      { class: "damis-card damis-table-scroll" },
      table(
        { class: "damis-table" },
        thead(
          tr(
            th({ style: "width: 160px;" }, "Course Code"),
            th("Title"),
            th({ style: "width: 130px;" }, "Type"),
            th({ class: "damis-text-center", style: "width: 100px;" }, "Units"),
            th({ class: "damis-text-center", style: "width: 100px;" }, "Grade")
          )
        ),
        tbody(...tableRowNodes)
      )
    )
  );

  container.appendChild(tableWrapper);
  return tableWrapper;
}
