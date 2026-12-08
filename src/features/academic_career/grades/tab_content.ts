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
import { renderEmptyState, Icon } from "#core/ui.js";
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
  const dropdownTrigger = button(
    { id: "damis-grades-export-trigger", class: "damis-btn damis-btn-primary" },
    Icon({ icon: "mdi:download", width: "16", height: "16" }),
    span("Export"),
    Icon({ icon: "mdi:chevron-down", width: "16", height: "16" })
  );

  const downloadCsvBtn = button(
    { id: "damis-download-csv-grades-btn", class: "damis-dropdown-item" },
    Icon({ icon: "mdi:file-delimited", width: "16", height: "16" }),
    span("Download CSV")
  );

  const downloadJsonBtn = button(
    { id: "damis-download-json-grades-btn", class: "damis-dropdown-item" },
    Icon({ icon: "mdi:code-json", width: "16", height: "16" }),
    span("Download JSON")
  );

  const printBtn = button(
    { id: "damis-print-grades-btn", class: "damis-dropdown-item" },
    Icon({ icon: "mdi:printer", width: "16", height: "16" }),
    span("Print")
  );

  const dropdownMenu = div(
    { class: "damis-dropdown-menu", id: "damis-grades-export-menu" },
    downloadCsvBtn,
    downloadJsonBtn,
    printBtn
  );

  const exportDropdown = div(
    { class: "damis-dropdown", id: "damis-grades-export-dropdown" },
    dropdownTrigger,
    dropdownMenu
  );

  let headerDiv = div(
    { class: "flex justify-between items-center mb-4 flex-wrap gap-2" },
    div(h3({ class: "damis-section-title" }, "Grades")),
    exportDropdown
  );
  container.appendChild(headerDiv);

  dropdownTrigger.addEventListener("click", function (e: MouseEvent) {
    e.stopPropagation();
    dropdownMenu.classList.toggle("damis-dropdown-open");
  });

  const closeDropdown = function (e: MouseEvent) {
    if (
      !dropdownMenu.contains(e.target as Node) &&
      e.target !== dropdownTrigger
    ) {
      dropdownMenu.classList.remove("damis-dropdown-open");
    }
  };
  document.addEventListener("click", closeDropdown);

  downloadCsvBtn.addEventListener("click", function () {
    dropdownMenu.classList.remove("damis-dropdown-open");
    exportGradesAsCsv(gradesRaw);
  });

  downloadJsonBtn.addEventListener("click", function () {
    dropdownMenu.classList.remove("damis-dropdown-open");
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(gradesRaw, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "grades.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  });

  printBtn.addEventListener("click", function () {
    dropdownMenu.classList.remove("damis-dropdown-open");
    printGrades(gradesRaw, gwaData);
  });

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

      let gradeColor = "font-medium text-gray-700";
      if (
        course.gradeStr.toUpperCase() === "S" ||
        (course.isNumeric && course.gradeNum <= 3.0)
      ) {
        gradeColor = "text-green-700 font-semibold";
      } else if (
        course.gradeStr.toUpperCase() === "U" ||
        (course.isNumeric && course.gradeNum > 3.0)
      ) {
        gradeColor = "text-red-600 font-semibold";
      } else if (
        course.gradeStr.toUpperCase() === "DRP" ||
        course.gradeStr.toUpperCase() === "INC"
      ) {
        gradeColor = "text-amber-600 font-semibold";
      }

      tableRowNodes.push(
        tr(
          td({ style: "font-weight: 700;" }, course.code),
          td(course.cleanTitle),
          td({ style: "font-size: 0.8125rem; color: #4b5563;" }, typeText),
          td(
            { style: "text-align: center; font-weight: 500;" },
            course.displayUnits
          ),
          td(
            { style: "text-align: center;", class: gradeColor },
            course.displayGrade
          )
        )
      );
    }

    // Summary row for total units
    tableRowNodes.push(
      tr(
        { class: "damis-table-total-row" },
        td({ colspan: "3" }, "Total Units"),
        td({ colspan: "2", style: "text-align: center;" }, summary.unitsDisplay)
      )
    );

    // Summary row for Term GWA
    tableRowNodes.push(
      tr(
        { class: "damis-table-total-row" },
        td({ colspan: "3" }, "Term GWA"),
        td({ colspan: "2", style: "text-align: center;" }, summary.gwaDisplay)
      )
    );
  }

  let tableWrapper = div(
    { class: "overflow-x-auto mb-6" },
    div(
      { class: "damis-card damis-table-scroll" },
      table(
        { class: "damis-table" },
        thead(
          tr(
            th({ style: "width: 160px;" }, "Course Code"),
            th("Title"),
            th({ style: "width: 130px;" }, "Type"),
            th({ style: "width: 100px; text-align: center;" }, "Units"),
            th({ style: "width: 100px; text-align: center;" }, "Grade")
          )
        ),
        tbody(...tableRowNodes)
      )
    )
  );

  container.appendChild(tableWrapper);
  return tableWrapper;
}
