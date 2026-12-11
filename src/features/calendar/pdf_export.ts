/**
 * @file Generates a printable HTML view of the student's weekly timetable and enlisted courses table.
 */

import {
  isNonGpaCourse,
  getCourseUnits,
  getStudentMetadata,
} from "#core/course_utils.js";
import {
  parseTimeToMinutes,
  dayKeys,
  DAY_NAMES,
} from "#features/enlist/ical.js";
import type { StudentEnlistmentClass, FacultyAssignment } from "#types/amis.js";

/**
 * Builds a print-ready HTML document with student metadata, weekly timetable, and enlisted courses,
 * then opens it in a new window (or hidden iframe fallback) to trigger the browser print dialog.
 *
 * @param classes - The list of enlisted classes to include.
 * @param termLabel - The formatted academic term label.
 * @param hasStudentClasses - Whether any enlisted student classes are included; hides program/college when `false`.
 */
export function printCalendar(
  classes: StudentEnlistmentClass[],
  termLabel: string,
  hasStudentClasses = true
) {
  if (!classes || classes.length === 0) {
    return;
  }

  const { studentName, programTitle, collegeName } = getStudentMetadata();

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  interface ParsedSlot {
    courseCode: string;
    section: string;
    type: string;
    room: string;
    day: string;
    startTime: string;
    endTime: string;
    startMin: number;
    endMin: number;
  }

  const parsedSlots: ParsedSlot[] = [];
  const tableRows = [];
  let termGpaUnits = 0;
  let termNonGpaUnits = 0;

  for (const item of classes) {
    const thisClass = item["class"];
    if (!thisClass) {
      continue;
    }
    const course = thisClass["course"];
    const courseCode = course?.["course_code"] || "";
    const courseTitle =
      course?.["course_code_title"] || course?.["title"] || "";
    const courseId = course?.["course_id"] || course?.["id"] || 0;
    const isNonGpa = isNonGpaCourse(courseId);

    const u = getCourseUnits(item, 0);

    if (isNonGpa) {
      termNonGpaUnits += u;
    } else {
      termGpaUnits += u;
    }

    const displayUnits = isNonGpa ? `(${u})` : `${u}`;

    const faculties = thisClass["faculties"] || [];

    const components = [];
    if (thisClass["parent"]) {
      components.push({ comp: thisClass["parent"], isParent: true });
      components.push({ comp: thisClass, isParent: false });
    } else {
      components.push({ comp: thisClass, isParent: false });
    }

    for (let index = 0; index < components.length; index++) {
      const compObj = components[index];
      const comp = compObj.comp;
      const isParent = compObj.isParent;
      const section = comp["section"] || "";
      const type = comp["type"] || (isParent ? "LEC" : "LAB");
      const room = comp["facility_id"] || "TBA";

      let facultyName = "TBA";
      const targetType = isParent ? "Secondary" : "Primary";
      const f = faculties.find(
        (fac: FacultyAssignment) => fac["type"] === targetType
      );
      if (f && f["faculty"] && f["faculty"]["user"]) {
        const uObj = f["faculty"]["user"];
        facultyName =
          `${uObj.last_name || ""}, ${uObj.first_name || ""}`.trim();
      }

      const useClassDates =
        comp["start_time"] === "" && comp["end_time"] === "";
      const classDates = comp["class_dates"] ? comp["class_dates"][0] : null;

      const startTime = useClassDates
        ? classDates?.["start_time"]
        : comp["start_time"];
      const endTime = useClassDates
        ? classDates?.["end_time"]
        : comp["end_time"];

      const matchedDays = [];
      if (startTime && endTime) {
        for (const day of dayKeys) {
          const matched = useClassDates
            ? classDates && classDates[day] === true
            : comp[day] === true;
          if (matched) {
            matchedDays.push(
              (DAY_NAMES as Record<string, string>)[day] || day.toUpperCase()
            );
            const startMin = parseTimeToMinutes(startTime);
            const endMin = parseTimeToMinutes(endTime);
            if (startMin !== null && endMin !== null) {
              parsedSlots.push({
                courseCode,
                section,
                type,
                room,
                day,
                startTime,
                endTime,
                startMin,
                endMin,
              });
            }
          }
        }
      }

      const daysDisplay = matchedDays.join(", ");
      const timeDisplay =
        startTime && endTime ? `${startTime} \u2013 ${endTime}` : "";
      const schedDisplay =
        daysDisplay && timeDisplay
          ? `${daysDisplay} ${timeDisplay}`.trim()
          : daysDisplay || timeDisplay || "TBA";

      tableRows.push({
        courseCode,
        courseTitle,
        section,
        type,
        units: displayUnits,
        schedDisplay,
        room,
        facultyName,
        isFirst: index === 0,
        isLast: index === components.length - 1,
        spanCount: components.length,
      });
    }
  }

  const totalUnitsDisplay =
    termGpaUnits + (termNonGpaUnits > 0 ? ` (${termNonGpaUnits})` : "");

  const START_HOUR = 7;
  const END_HOUR = 19;
  const TOTAL_HOURS = END_HOUR - START_HOUR;
  const HOUR_HEIGHT = 28;

  const printableHtml = `<!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Class Schedule Export</title>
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
            border-collapse: collapse;
            border-spacing: 0;
            margin-bottom: 0;
            table-layout: fixed;
          }
          table.data-table thead {
            display: table-header-group;
          }
          .keep-together + .keep-together {
            margin-top: -1px;
          }
          .keep-together {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          table.data-table th,
          table.data-table td {
            padding: 4px 6px;
            border: 1px solid #000;
            box-sizing: border-box;
          }
          table.data-table thead th {
            background-color: #f0f0f0;
            color: #000;
            font-weight: bold;
            font-size: 10.5px;
            text-align: left;
          }
          .timetable-wrapper {
            border: 1px solid #000;
            display: flex;
            margin-bottom: 14px;
            background: #fff;
          }
          .time-sidebar {
            width: 44px;
            flex-shrink: 0;
            border-right: 1px solid #000;
          }
          .time-header-cell {
            height: 22px;
            border-bottom: 1px solid #000;
            background-color: #f0f0f0;
          }
          .time-slot-cell {
            height: ${HOUR_HEIGHT}px;
            border-bottom: 1px solid #ddd;
            font-size: 8.5px;
            font-weight: bold;
            text-align: right;
            padding-right: 3px;
            padding-top: 1px;
            box-sizing: border-box;
          }
          .days-grid {
            display: flex;
            flex: 1;
          }
          .day-column {
            flex: 1;
            border-right: 1px solid #000;
            position: relative;
          }
          .day-column:last-child {
            border-right: none;
          }
          .day-header-cell {
            height: 22px;
            background-color: #f0f0f0;
            border-bottom: 1px solid #000;
            text-align: center;
            font-size: 9.5px;
            font-weight: bold;
            line-height: 22px;
          }
          .day-body-cell {
            position: relative;
            height: ${TOTAL_HOURS * HOUR_HEIGHT}px;
          }
          .hour-divider {
            position: absolute;
            left: 0;
            right: 0;
            height: ${HOUR_HEIGHT}px;
            border-bottom: 1px solid #eee;
            box-sizing: border-box;
          }
          .schedule-block {
            position: absolute;
            left: 2px;
            right: 2px;
            border: 1px solid #000;
            background-color: #f9fafb;
            padding: 2px 3px;
            font-size: 8px;
            line-height: 1.2;
            overflow: hidden;
            box-sizing: border-box;
          }
          .schedule-block-title {
            font-weight: bold;
          }
          @media print {
            .no-print {
              display: none !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="no-print">
          <button onclick="window.print()">Print</button>
          <button onclick="window.close()">Close</button>
        </div>

        <table class="meta-table">
          <tr>
            <td style="width: 50%;">
              <strong>Name:</strong> ${studentName}
            </td>
            <td style="width: 50%;">
              <strong>Academic Term:</strong> ${termLabel}
            </td>
          </tr>
          ${
            hasStudentClasses
              ? `<tr>
            <td><strong>Degree Program:</strong> ${programTitle}</td>
            <td><strong>College:</strong> ${collegeName}</td>
          </tr>`
              : ""
          }
          <tr>
            <td><strong>Date Generated:</strong> ${dateStr}</td>
            <td></td>
          </tr>
        </table>

        <div class="section-heading">1. Class Schedule Timetable</div>
        <div class="timetable-wrapper">
          <div class="time-sidebar">
            <div class="time-header-cell"></div>
            ${Array.from({ length: TOTAL_HOURS }, (_, i) => {
              const h = START_HOUR + i;
              const displayH =
                h > 12 ? `${h - 12} PM` : h === 12 ? "12 PM" : `${h} AM`;
              return `<div class="time-slot-cell">${displayH}</div>`;
            }).join("")}
          </div>
          <div class="days-grid">
            ${dayKeys
              .map((day) => {
                const daySlots = parsedSlots.filter((s) => s.day === day);
                return `
                  <div class="day-column">
                    <div class="day-header-cell">${(DAY_NAMES as Record<string, string>)[day]}</div>
                    <div class="day-body-cell">
                      ${Array.from(
                        { length: TOTAL_HOURS },
                        (_, i) =>
                          `<div class="hour-divider" style="top: ${i * HOUR_HEIGHT}px;"></div>`
                      ).join("")}
                      ${daySlots
                        .map((slot) => {
                          const top =
                            ((slot.startMin - START_HOUR * 60) / 60) *
                            HOUR_HEIGHT;
                          const height = Math.max(
                            ((slot.endMin - slot.startMin) / 60) * HOUR_HEIGHT -
                              2,
                            16
                          );
                          return `
                  <div class="schedule-block" style="top: ${top}px; height: ${height}px;">
                    <div class="schedule-block-title">${slot.courseCode} - ${slot.section}</div>
                    <div>${slot.room}</div>
                  </div>
                `;
                        })
                        .join("")}
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>

        <div class="section-heading">
          2. Enlisted Courses
        </div>
        ${(() => {
          const colgroup = `<colgroup>
            <col style="width: 110px;" />
            <col />
            <col style="width: 50px;" />
            <col style="width: 50px;" />
            <col style="width: 140px;" />
            <col style="width: 90px;" />
            <col style="width: 120px;" />
            <col style="width: 45px;" />
          </colgroup>`;
          const groups: (typeof tableRows)[] = [];
          for (const r of tableRows) {
            if (r.isFirst || groups.length === 0) {
              groups.push([]);
            }
            groups[groups.length - 1].push(r);
          }
          const header = `<div class="keep-together"><table class="data-table">${colgroup}<thead>
            <tr>
              <th>Course Code</th>
              <th>Course Title</th>
              <th style="text-align: center;">Section</th>
              <th style="text-align: center;">Type</th>
              <th>Schedule</th>
              <th>Room</th>
              <th>Instructor</th>
              <th style="text-align: center;">Units</th>
            </tr>
          </thead></table></div>`;
          const body = groups
            .map(
              (group) =>
                `<div class="keep-together"><table class="data-table">${colgroup}<tbody>${group
                  .map(
                    (r) => `
                  <tr>
                    ${r.isFirst ? `<td rowspan="${r.spanCount}" style="font-weight: bold; vertical-align: middle;">${r.courseCode}</td>` : ""}
                    ${r.isFirst ? `<td rowspan="${r.spanCount}" style="vertical-align: middle;">${r.courseTitle}</td>` : ""}
                    <td style="text-align: center;">${r.section}</td>
                    <td style="text-align: center;">${r.type}</td>
                    <td>${r.schedDisplay}</td>
                    <td>${r.room}</td>
                    <td>${r.facultyName}</td>
                    ${r.isFirst ? `<td rowspan="${r.spanCount}" style="text-align: center; vertical-align: middle;">${r.units}</td>` : ""}
                  </tr>`
                  )
                  .join("")}</tbody></table></div>`
            )
            .join("");
          const total = `<div class="keep-together"><table class="data-table">${colgroup}<tbody>
            <tr style="font-weight: bold; font-size: 10.5px;">
              <td colspan="7">Total Units</td>
              <td style="text-align: center;">${totalUnitsDisplay}</td>
            </tr></tbody></table></div>`;
          return header + body + total;
        })()}

        <script>
          window.addEventListener("load", function () {
            setTimeout(function () {
              try {
                window.print();
              } catch (e) {
                console.error(e);
              }
            }, 200);
          });
        </script>
      </body>
    </html>`;

  const blob = new Blob([printableHtml], { type: "text/html;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);

  try {
    const printWindow = window.open(blobUrl, "_blank");
    if (printWindow) {
      setTimeout(function () {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch (e) {
          // ignore
        }
      }, 60000);
      return;
    }
  } catch (e) {
    console.error("Window open error:", e);
  }

  const iframe = document.createElement("iframe");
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
