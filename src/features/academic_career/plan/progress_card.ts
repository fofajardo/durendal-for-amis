/**
 * @file Curriculum completion progress card and collapsible honors calculator shell.
 */

import { getValSilent } from "#core/globals.js";
import { Icon } from "#core/ui.js";
import { groupChecklistCourses } from "./curriculum_checklist.js";
import van from "vanjs-core";
import type {
  ChecklistCourseStandalone,
  ChecklistTermGroup,
} from "#types/plan.js";

const { div, span } = van.tags;

/**
 * Renders the curriculum completion progress bar and (in Plan Mode) the
 * collapsible honors calculator container into `target`.
 */
export function renderProgressCard(
  target: HTMLElement,
  checklist: ChecklistCourseStandalone[],
  planMode: boolean
): void {
  let grouped: ChecklistTermGroup[] = groupChecklistCourses(checklist);
  let reqsLeft = 0;
  let total = 0;
  for (let term of grouped) {
    for (let standalone of term.standalone) {
      total++;
      if (!standalone.isCompleted) {
        reqsLeft++;
      }
    }
    for (let groupId in term.groups) {
      total++;
      if (!term.groups[groupId].isCompleted) {
        reqsLeft++;
      }
    }
  }

  let completed = total - reqsLeft;
  let pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  let allDone = reqsLeft === 0;

  let barColor = allDone
    ? "green"
    : pct >= 75
      ? "green"
      : pct >= 40
        ? "yellow"
        : "red";

  let honorsHiddenClass = "damis-hidden";
  let chevronClass = "";
  if (planMode) {
    let isExpanded = Boolean(getValSilent("honors_calc_expanded"));
    chevronClass = isExpanded ? "damis-chevron--open" : "";
    honorsHiddenClass = isExpanded ? "" : "damis-hidden";
  }

  const countSpan = span();
  if (allDone) {
    countSpan.appendChild(
      span(
        { class: "damis-text-green damis-font-bold" },
        `All ${total} courses completed!`
      )
    );
  } else {
    countSpan.appendChild(
      span({ class: "damis-text-heading damis-font-bold" }, String(completed))
    );
    countSpan.appendChild(document.createTextNode(" of "));
    countSpan.appendChild(
      span({ class: "damis-text-heading damis-font-bold" }, String(total))
    );
    countSpan.appendChild(document.createTextNode(" courses taken • "));
    countSpan.appendChild(
      span({ class: "damis-text-heading damis-font-bold" }, String(reqsLeft))
    );
    countSpan.appendChild(document.createTextNode(" remaining"));
  }

  const rightHeaderChildren: Node[] = [countSpan];
  if (planMode) {
    rightHeaderChildren.push(
      Icon({
        icon: "lucide:chevron-down",
        width: "20",
        height: "20",
        id: "damis-honors-calc-chevron",
        class: `damis-chevron ${chevronClass}`.trim(),
      })
    );
  }

  const progressHeader = div(
    {
      id: "damis-progress-header",
      class: `damis-progress-header ${planMode ? "clickable" : ""}`.trim(),
    },
    div(
      { class: "damis-progress-header-row" },
      div(
        span({ class: "damis-progress-pct" }, `${pct}%`),
        span({ class: "damis-progress-label" }, "complete")
      ),
      div({ class: "damis-progress-meta" }, ...rightHeaderChildren)
    ),
    div(
      { class: "damis-progress-track" },
      div({
        class: `damis-progress-bar ${barColor}`,
        style: `width: ${pct}%`,
      })
    )
  );

  const progressCardChildren = [progressHeader];
  if (planMode) {
    const isExpanded = Boolean(getValSilent("honors_calc_expanded"));
    if (isExpanded) {
      honorsHiddenClass = "";
    }

    progressCardChildren.push(
      div(
        {
          id: "damis-honors-calc-content",
          class: `damis-honors-body ${honorsHiddenClass}`.trim(),
        },
        div({
          id: "damis-honors-calc-inner",
          class: "damis-honors-inner",
        })
      )
    );
  }

  target.replaceChildren(
    div({ class: "damis-progress-card" }, ...progressCardChildren)
  );
}
