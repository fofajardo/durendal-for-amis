/**
 * @file Latin honors standing card for the Term Statistics subtab.
 */

import { getLatinHonorsStatus } from "#core/course_utils.js";
import van from "vanjs-core";

const { div, table, thead, tbody, tr, th, td, p, span } = van.tags;

/**
 * Creates a card displaying Latin honors eligibility tiers and residence/load
 * requirements based on the student's cumulative GPA.
 *
 * @param cumulativeGpa - Student's cumulative GWA.
 * @returns The honors card element, or `null` if honors status cannot be computed.
 */
export function createLatinHonorsCard(cumulativeGpa: number) {
  let honorsList = getLatinHonorsStatus(cumulativeGpa);
  if (!honorsList) {
    return null;
  }

  let tableEl = div(
    { class: "damis-card damis-table-scroll" },
    table(
      { class: "damis-table" },
      thead(tr(th("Honor Standing"), th("GWA Range"), th("Status"))),
      tbody(
        honorsList.map((item) => {
          const statusClass = item.isMet
            ? "damis-text-pass damis-font-bold"
            : "damis-text-danger damis-font-bold";
          return tr(
            td({ class: "damis-font-semibold" }, item.title),
            td({ class: "damis-text-secondary" }, item.rangeStr),
            td({ class: statusClass }, item.statusText)
          );
        })
      )
    )
  );

  let noteEl = p(
    { class: "damis-honors-note" },
    "You also need to have completed in the university at least 75% of the total number of academic units or hours for graduation, and must have been in residence in the semester of graduation. Only resident credits will be included in the computation of the final average of candidates for graduation with honor. In addition, you must not have taken less than 15 units of credit during each semester or the normal load prescribed in the curriculum ",
    span(
      { class: "damis-font-semibold damis-text-secondary" },
      "(UPLB Student Handbook 2025 Edition)."
    )
  );

  let container = div({ class: "damis-honors-section" }, tableEl, noteEl);

  return container;
}
