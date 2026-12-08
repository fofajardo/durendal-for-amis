/**
 * @file Term Statistics subtab renderer displaying cumulative unit totals and
 * overall GPA calculation breakdown.
 */

import van from "vanjs-core";
import type { StudentGradeTerm } from "#types/plan.js";

const { div, table, thead, tbody, tr, th, td } = van.tags;

export interface GwaDataSummary {
  cumulativeGp: number;
  cumulativeUnitsTakenTowardGpa: number;
  cumulativeUnitsPassedTowardGpa: number;
  cumulativeUnitsTakenNotForGpa: number;
  cumulativeUnitsPassedNotForGpa: number;
  cumulativeGpa: number;
  gradesRaw?: StudentGradeTerm[];
}

/**
 * Renders the cumulative units and GPA calculation summary table into `container`.
 *
 * @param container - Target element for the Term Statistics tab content.
 * @param gwaData - Cumulative grade points, units, and GWA summary.
 * @returns The rendered table wrapper element.
 */
export function renderTermStatisticsTab(
  container: HTMLElement,
  gwaData: GwaDataSummary
) {
  container.replaceChildren();

  let tableWrapper = div(
    {
      id: "damis-gwa-table-wrapper",
      class: "damis-card damis-table-scroll mb-6",
    },
    table(
      { class: "damis-table" },
      thead(
        tr(
          th("Description"),
          th({ style: "text-align: right;" }, "Cumulative Total")
        )
      ),
      tbody(
        tr(
          { class: "damis-table-header-row" },
          td({ colspan: "2" }, "Units Toward GPA")
        ),
        tr(
          td("Taken"),
          td(
            { style: "text-align: right;" },
            gwaData.cumulativeUnitsTakenTowardGpa.toFixed(3)
          )
        ),
        tr(
          td("Passed"),
          td(
            { style: "text-align: right;" },
            gwaData.cumulativeUnitsPassedTowardGpa.toFixed(3)
          )
        ),
        tr(
          { class: "damis-table-header-row" },
          td({ colspan: "2" }, "Units Not For GPA")
        ),
        tr(
          td("Taken"),
          td(
            { style: "text-align: right;" },
            gwaData.cumulativeUnitsTakenNotForGpa.toFixed(3)
          )
        ),
        tr(
          td("Passed"),
          td(
            { style: "text-align: right;" },
            gwaData.cumulativeUnitsPassedNotForGpa.toFixed(3)
          )
        ),
        tr(
          { class: "damis-table-header-row" },
          td({ colspan: "2" }, "GPA Calculation")
        ),
        tr(
          td({ style: "font-weight: 700;" }, "Total Grade Points"),
          td(
            { style: "text-align: right; font-weight: 700;" },
            gwaData.cumulativeGp.toFixed(3)
          )
        ),
        tr(
          td({ style: "font-weight: 700;" }, "/ Units Taken Toward GPA"),
          td(
            { style: "text-align: right; font-weight: 700;" },
            gwaData.cumulativeUnitsTakenTowardGpa.toFixed(3)
          )
        ),
        tr(
          { class: "damis-table-total-row" },
          td("= GPA"),
          td({ style: "text-align: right;" }, gwaData.cumulativeGpa.toFixed(3))
        )
      )
    )
  );
  container.appendChild(tableWrapper);

  return tableWrapper;
}
