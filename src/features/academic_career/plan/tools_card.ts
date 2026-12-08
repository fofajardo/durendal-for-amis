/**
 * @file Tools card for Plan Mode toggles, mock dataset selector, and reset button.
 */

import { Icon } from "#core/ui.js";
import van from "vanjs-core";

const { div, span, label, input, select, option, button } = van.tags;

export interface ToolsCardOptions {
  planMode: boolean;
  testGradesDataset: string;
  showCompleted: boolean;
  showFailedAttempts: boolean;
  showGradesInsteadOfUnits: boolean;
  hiddenCoursesVisible: boolean;
  applyInNonPlan: boolean;
  ignoredCount: number;
}

function toolCheckbox(id: string, text: string, checked: boolean) {
  return label(
    { class: "damis-plan-tool-label" },
    input({
      type: "checkbox",
      id,
      class: "damis-plan-checkbox",
      checked,
    }),
    text
  );
}

/**
 * Renders the Tools card containing display toggles, Plan Mode switch,
 * mock dataset selector, and reset button into `target`.
 */
export function renderToolsCard(
  target: HTMLElement,
  opts: ToolsCardOptions
): void {
  let planModeControls = null;
  if (opts.planMode) {
    const resetIcon = Icon({
      icon: "mdi:trash-can",
      width: "16",
      height: "16",
      class: "damis-icon-shrink",
    });

    const selectOpts = [
      { value: "default", label: "Disabled" },
      { value: "empty", label: "Mock: Empty" },
    ];

    planModeControls = div(
      { class: "damis-plan-controls" },
      div(
        { class: "damis-plan-code-row" },
        span(
          { class: "damis-form-label damis-form-label--tight" },
          "Test Grades:"
        ),
        select(
          {
            id: "damis-test-grades-select",
            class: "damis-plan-select",
          },
          ...selectOpts.map((opt) => {
            const props: Record<string, string> = { value: opt.value };
            if (opts.testGradesDataset === opt.value) {
              props.selected = "selected";
            }
            return option(props, opt.label);
          })
        )
      ),
      div(
        { class: "damis-plan-control-row" },
        button(
          {
            type: "button",
            id: "damis-clear-plan-data-btn",
            class: "damis-btn damis-btn-danger",
          },
          resetIcon,
          "Reset"
        )
      )
    );
  }

  const toolLabels = [
    toolCheckbox(
      "damis-show-completed-checkbox",
      "Show completed courses",
      opts.showCompleted
    ),
    toolCheckbox(
      "damis-show-failed-checkbox",
      "Show failed attempts",
      opts.showFailedAttempts
    ),
    toolCheckbox(
      "damis-show-grades-checkbox",
      "Show grades instead of units",
      opts.showGradesInsteadOfUnits
    ),
  ];

  if (opts.ignoredCount > 0) {
    toolLabels.push(
      toolCheckbox(
        "damis-show-hidden-checkbox",
        `Show hidden courses taken (${opts.ignoredCount})`,
        opts.hiddenCoursesVisible
      )
    );
  }

  toolLabels.push(
    toolCheckbox(
      "damis-apply-hidden-checkbox",
      "Hide courses outside Plan Mode",
      opts.applyInNonPlan
    ),
    toolCheckbox("damis-plan-mode-checkbox", "Plan Mode", opts.planMode)
  );

  const toolsCardElements = [
    div({ class: "damis-plan-tools-heading" }, "Tools"),
    div({ class: "damis-plan-tools-list" }, ...toolLabels),
  ];

  if (planModeControls) {
    toolsCardElements.push(planModeControls);
  }

  target.replaceChildren(div(...toolsCardElements));
}
