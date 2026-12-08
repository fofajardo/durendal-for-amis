/**
 * @file Hidden/ignored courses table renderer for Plan Mode.
 */

import { cleanCourseTitle } from "#core/course_utils.js";
import { getGradeDecimalPlaces } from "#core/settings.js";
import { Icon } from "#core/ui.js";
import { findGradeRecord } from "./plan_storage.js";
import van from "vanjs-core";

const { div, table, thead, tbody, tr, th, td, button } = van.tags;

/**
 * Renders the table of hidden/ignored grade records with per-row restore
 * buttons when the hidden-courses toggle is enabled.
 */
export function renderHiddenCoursesTable(
  headingEl: HTMLElement,
  containerEl: HTMLElement,
  ignoredList: string[],
  visible: boolean,
  planMode: boolean
): void {
  containerEl.replaceChildren();
  if (!visible || ignoredList.length === 0) {
    headingEl.classList.add("damis-hidden");
    return;
  }
  headingEl.classList.remove("damis-hidden");

  const rowNodes = [];

  for (const key of ignoredList) {
    let parts = key.split("_");
    let cId = parts[0];
    let tCode = parts[1];
    let gradeFromKey = parts[2] || "";
    let rec = findGradeRecord(planMode, cId, tCode, gradeFromKey);
    let code = rec?.course?.course_code || "Unknown";
    let title = cleanCourseTitle(rec?.course?.title || "Unknown Course");
    let baseTerm = String(
      rec?.termName || rec?.grade_term?.term || rec?.term || "Unknown Term"
    );
    let termName = baseTerm;
    if (rec?.grade_term?.ay) {
      if (!termName.includes("AY") && !termName.includes(rec.grade_term.ay)) {
        termName += ` AY ${rec.grade_term.ay}`;
      }
    }
    let grade = rec?.grade || gradeFromKey || "N/A";
    let gradeNum = parseFloat(grade);
    let gradeDisplay = isNaN(gradeNum)
      ? grade
      : gradeNum.toFixed(getGradeDecimalPlaces());

    const restoreBtn = button(
      {
        class: "damis-restore-grade-btn damis-icon-btn damis-icon-btn--primary",
        "data-course-id": cId,
        "data-term-code": tCode,
        "data-grade": gradeFromKey,
        title: "Restore course",
      },
      Icon({ icon: "mdi:eye", width: "16", height: "16" })
    );

    rowNodes.push(
      tr(
        { class: "damis-hidden-row" },
        td({ class: "damis-hidden-cell" }, code),
        td({ class: "damis-hidden-cell" }, title),
        td({ class: "damis-hidden-cell" }, termName),
        td({ class: "damis-hidden-cell damis-text-center" }, gradeDisplay),
        td({ class: "damis-hidden-cell damis-text-center" }, restoreBtn)
      )
    );
  }

  containerEl.replaceChildren(
    div(
      { class: "damis-card damis-table-scroll damis-hidden-courses-card" },
      table(
        { class: "damis-table" },
        thead(
          tr(
            th("Code"),
            th("Title"),
            th("Term"),
            th({ class: "damis-text-center" }, "Grade"),
            th({ class: "damis-text-center" }, "Actions")
          )
        ),
        tbody(...rowNodes)
      )
    )
  );
}
