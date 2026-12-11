/**
 * @file Printable HTML / PDF report generator for student grades, overall GPA,
 * and Latin honors standing.
 */

import {
  sortTermsChronologically,
  getCourseTypeMap,
  computeTermGrades,
  getLatinHonorsStatus,
  getStudentMetadata,
} from "#core/course_utils.js";
import { getPrintDisclaimerText } from "#core/disclaimer.js";
import { formatGradeNumber } from "#core/settings.js";
import type { StudentGradeTerm } from "#types/plan.js";
import type { GwaDataSummary } from "../term_statistics/tab_content.js";

/**
 * Builds a printable HTML grades report containing student metadata, term-by-term
 * grades, cumulative GPA summary, and Latin honors standing, then opens a print
 * dialog via a new window (or a hidden iframe fallback if popups are blocked).
 *
 * @param gradesRaw - Raw student grade records grouped by term.
 * @param gwaData - Cumulative GWA and unit summary data.
 */
export function printGrades(
  gradesRaw: StudentGradeTerm[],
  gwaData: GwaDataSummary
) {
  const {
    studentName,
    campusId,
    saisId,
    programTitle,
    collegeName,
    selectedCurriculum,
  } = getStudentMetadata();

  let now = new Date();
  let dateStr =
    now.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }) +
    " " +
    now.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });

  let sortedTerms = sortTermsChronologically(gradesRaw);
  let typeMap = getCourseTypeMap(selectedCurriculum, gradesRaw);

  let termRowsHtml = "";
  for (const term of sortedTerms) {
    let termLabel = term.term || "Term";
    if (term.values[0] && term.values[0].grade_term) {
      let gt = term.values[0].grade_term;
      if (gt.ay && gt.term) {
        termLabel = `${gt.ay} \u2013 ${gt.term}`;
      }
    }

    let summary = computeTermGrades(term);

    termRowsHtml += `<tbody class="term-group"></tbody>`;
    termRowsHtml += `
      <tr style="background-color: #f0f0f0; font-weight: bold;">
        <td
          colspan="5"
          style="padding: 5px 6px; text-align: left; font-size: 11px;"
        >
          ${termLabel}
        </td>
      </tr>
    `;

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

      termRowsHtml += `
        <tr>
          <td style="font-weight: bold; font-size: 10.5px;">${course.code}</td>
          <td style="font-size: 10.5px;">${course.cleanTitle}</td>
          <td style="font-size: 10px;">${typeText}</td>
          <td style="font-size: 10.5px; text-align: center;">
            ${course.displayUnits}
          </td>
          <td style="font-size: 10.5px; text-align: center; font-weight: bold;">
            ${course.displayGrade}
          </td>
        </tr>
      `;
    }

    termRowsHtml += `
      <tr style="font-weight: bold; font-size: 10.5px;">
        <td colspan="3" style="text-align: left;">Total Units</td>
        <td colspan="2" style="text-align: center;">${summary.unitsDisplay}</td>
      </tr>
    `;

    termRowsHtml += `
      <tr style="font-weight: bold; font-size: 10.5px;">
        <td colspan="3" style="text-align: left;">Term GWA</td>
        <td colspan="2" style="text-align: center;">${summary.gwaDisplay}</td>
      </tr>
    `;
    termRowsHtml += `</tbody>`;
  }

  let honorsRowsHtml = "";
  if (gwaData && !isNaN(gwaData.cumulativeGpa) && gwaData.cumulativeGpa > 0) {
    let honorsList = getLatinHonorsStatus(gwaData.cumulativeGpa) || [];
    honorsRowsHtml = honorsList
      .map(function (item) {
        return `
          <tr>
            <td style="font-weight: bold;">${item.title}</td>
            <td>${item.rangeStr}</td>
            <td style="text-align: center; font-weight: bold;">
              ${item.statusText}
            </td>
          </tr>
        `;
      })
      .join("");
  }

  let printableHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Grades Report Export</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 18mm 15mm 24mm 15mm;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            font-size: 11px;
            line-height: 1.35;
            margin: 0;
            padding: 0;
            padding-bottom: 20px;
          }
          .watermark {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            font-size: 110px;
            font-weight: bold;
            letter-spacing: 8px;
            color: rgba(0, 0, 0, 0.12);
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            white-space: nowrap;
            pointer-events: none;
            user-select: none;
            z-index: 0;
          }
          .no-print {
            margin-bottom: 16px;
            display: flex;
            justify-content: flex-end;
            gap: 8px;
          }
          .no-print button {
            background-color: #fff;
            color: #000;
            border: 1px solid #000;
            padding: 6px 14px;
            border-radius: 3px;
            font-weight: bold;
            font-size: 11px;
            cursor: pointer;
          }
          .disclaimer {
            font-size: 10px;
            margin-bottom: 12px;
            text-align: center;
            border-bottom: 1px solid #000;
            padding-bottom: 6px;
          }
          .meta-table {
            width: 100%;
            margin-bottom: 16px;
            border-collapse: collapse;
          }
          .meta-table td {
            padding: 4px 6px;
            font-size: 11px;
            vertical-align: top;
          }
          .section-heading {
            font-size: 12px;
            font-weight: bold;
            padding-bottom: 3px;
            margin-top: 18px;
            margin-bottom: 8px;
            text-transform: uppercase;
          }
          table.data-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            margin-bottom: 14px;
          }
          table.data-table thead {
            display: table-header-group;
          }
          table.data-table tbody {
            page-break-inside: avoid;
          }
          table.data-table tr {
            page-break-inside: avoid;
          }
          table.data-table th,
          table.data-table td {
            padding: 4px 6px;
            border-bottom: 1px solid #000;
            border-right: 1px solid #000;
            box-sizing: border-box;
          }
          table.data-table thead th {
            background-color: #f0f0f0;
            color: #000;
            font-weight: bold;
            font-size: 10.5px;
            text-align: left;
            border-top: 1px solid #000;
          }
          table.data-table th:first-child,
          table.data-table td:first-child {
            border-left: 1px solid #000;
          }
          @media print {
            .no-print {
              display: none !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="watermark">UNOFFICIAL</div>
        <div class="no-print">
          <button onclick="window.print()">Print</button>
          <button onclick="window.close()">Close</button>
        </div>

        <div class="disclaimer">
          ${getPrintDisclaimerText()}
        </div>

        <table class="meta-table">
          <tr>
            <td style="width: 50%;">
              <strong>Student Name:</strong> ${studentName}
            </td>
            <td style="width: 50%;">
              <strong>Student No.:</strong> ${campusId}
            </td>
          </tr>
          <tr>
            <td><strong>Degree Program:</strong> ${programTitle}</td>
            <td><strong>SAIS ID:</strong> ${saisId}</td>
          </tr>
          <tr>
            <td><strong>College:</strong> ${collegeName}</td>
            <td><strong>Date Generated:</strong> ${dateStr}</td>
          </tr>
        </table>

        <div class="section-heading">1. Grades</div>
        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 140px;">Course Code</th>
              <th>Title</th>
              <th style="width: 70px;">Type</th>
              <th style="width: 60px; text-align: center;">Units</th>
              <th style="width: 60px; text-align: center;">Grade</th>
            </tr>
          </thead>
          ${termRowsHtml}
        </table>

        ${
          gwaData
            ? `
                <div class="section-heading" style="page-break-before: auto;">
                  2. Overall Grades and GPA Calculation
                </div>
                <table class="data-table" style="margin-bottom: 14px;">
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th style="width: 140px; text-align: right;">
                        Cumulative Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style="background-color: #f0f0f0; font-weight: bold;">
                      <td colspan="2">Units Toward GPA</td>
                    </tr>
                    <tr>
                      <td style="padding-left: 18px;">Taken</td>
                      <td style="text-align: right;">
                        ${gwaData.cumulativeUnitsTakenTowardGpa.toFixed(3)}
                      </td>
                    </tr>
                    <tr>
                      <td style="padding-left: 18px;">Passed</td>
                      <td style="text-align: right;">
                        ${gwaData.cumulativeUnitsPassedTowardGpa.toFixed(3)}
                      </td>
                    </tr>
                    <tr style="background-color: #f0f0f0; font-weight: bold;">
                      <td colspan="2">Units Not For GPA</td>
                    </tr>
                    <tr>
                      <td style="padding-left: 18px;">Taken</td>
                      <td style="text-align: right;">
                        ${gwaData.cumulativeUnitsTakenNotForGpa.toFixed(3)}
                      </td>
                    </tr>
                    <tr>
                      <td style="padding-left: 18px;">Passed</td>
                      <td style="text-align: right;">
                        ${gwaData.cumulativeUnitsPassedNotForGpa.toFixed(3)}
                      </td>
                    </tr>
                    <tr style="background-color: #f0f0f0; font-weight: bold;">
                      <td colspan="2">GPA Calculation</td>
                    </tr>
                    <tr>
                      <td style="padding-left: 18px; font-weight: bold;">
                        Total Grade Points
                      </td>
                      <td style="text-align: right; font-weight: bold;">
                        ${formatGradeNumber(gwaData.cumulativeGp)}
                      </td>
                    </tr>
                    <tr>
                      <td style="padding-left: 18px; font-weight: bold;">
                        / Units Taken Toward GPA
                      </td>
                      <td style="text-align: right; font-weight: bold;">
                        ${gwaData.cumulativeUnitsTakenTowardGpa.toFixed(3)}
                      </td>
                    </tr>
                    <tr>
                      <td style="font-size: 11px; font-weight: bold;">
                        = GPA (Overall GWA)
                      </td>
                      <td
                        style="text-align: right; font-size: 11px; font-weight: bold;"
                      >
                        ${formatGradeNumber(gwaData.cumulativeGpa)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              `
            : ""
        }
        ${
          honorsRowsHtml
            ? `
                <div class="section-heading">3. Latin Honors Standing</div>
                <table class="data-table" style="margin-bottom: 6px;">
                  <thead>
                    <tr>
                      <th>Honor Standing</th>
                      <th style="width: 150px;">GWA Range</th>
                      <th style="text-align: center; width: 100px;">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${honorsRowsHtml}
                  </tbody>
                </table>
                <p
                  style="font-size: 9px; color: #444; margin-bottom: 14px; line-height: 1.35;"
                >
                  * You also need to have completed in the university at least
                  75% of the total number of academic units or hours for
                  graduation, and must have been in residence in the semester of
                  graduation. Only resident credits will be included in the
                  computation of the final average of candidates for graduation
                  with honor. In addition, you must not have taken less than 15
                  units of credit during each semester or the normal load
                  prescribed in the curriculum (UPLB Student Handbook 2025
                  Edition).
                </p>
              `
            : ""
        }

        <script>
          window.addEventListener("load", function () {
            window.focus();
            setTimeout(function () {
              try {
                window.print();
              } catch (err) {
                console.error(err);
              }
            }, 200);
          });
        </script>
      </body>
    </html>
  `;

  let blob = new Blob([printableHtml], { type: "text/html;charset=utf-8" });
  let blobUrl = URL.createObjectURL(blob);

  try {
    let printWindow = window.open(blobUrl, "_blank");
    if (printWindow) {
      setTimeout(function () {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch (e) {
          // Ignore revoke error
        }
      }, 60000);
      return;
    }
  } catch (e) {
    console.error("Window open error:", e);
  }

  // Fallback if window.open is blocked
  let iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "1px";
  iframe.style.height = "1px";
  iframe.style.opacity = "0.01";
  iframe.style.border = "0";
  iframe.src = blobUrl;
  iframe.onload = function () {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (e) {
      console.error("Iframe print error:", e);
    }
    setTimeout(function () {
      URL.revokeObjectURL(blobUrl);
      if (iframe.parentNode) {
        document.body.removeChild(iframe);
      }
    }, 10000);
  };
  document.body.appendChild(iframe);
}
