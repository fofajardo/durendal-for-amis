/**
 * @file Tools dropdown menu for Plan Mode toggles, mock dataset toggle,
 * reset plan data, and clear curriculum actions.
 */

import { Icon } from "#core/ui.js";
import van from "vanjs-core";

const { div, span, button } = van.tags;

export interface ToolsMenuOptions {
  planMode: boolean;
  testGradesDataset: string;
  showCompleted: boolean;
  showFailedAttempts: boolean;
  showGradesInsteadOfUnits: boolean;
  hiddenCoursesVisible: boolean;
  applyInNonPlan: boolean;
  ignoredCount: number;
}

function checkableMenuItem(id: string, text: string, checked: boolean) {
  return button(
    {
      type: "button",
      id,
      role: "menuitemcheckbox",
      "aria-checked": String(checked),
      class: "damis-dropdown-item",
    },
    span(
      { class: "damis-dropdown-check" },
      checked ? Icon({ icon: "lucide:check", width: "16", height: "16" }) : ""
    ),
    span(text)
  );
}

/**
 * Creates the Tools dropdown button and menu for the Plan tab header.
 */
export function createToolsDropdown(opts: ToolsMenuOptions): HTMLElement {
  const dropdownTrigger = button(
    {
      type: "button",
      id: "damis-plan-tools-trigger",
      class: "damis-btn damis-btn-primary",
    },
    Icon({ icon: "mdi:tools", width: "16", height: "16" }),
    span("Tools"),
    Icon({ icon: "mdi:chevron-down", width: "16", height: "16" })
  );

  const menuItems: HTMLElement[] = [
    checkableMenuItem(
      "damis-show-completed-checkbox",
      "Show completed courses",
      opts.showCompleted
    ),
    checkableMenuItem(
      "damis-show-failed-checkbox",
      "Show failed attempts",
      opts.showFailedAttempts
    ),
    checkableMenuItem(
      "damis-show-grades-checkbox",
      "Show grades",
      opts.showGradesInsteadOfUnits
    ),
  ];

  if (opts.ignoredCount > 0) {
    menuItems.push(
      checkableMenuItem(
        "damis-show-hidden-checkbox",
        `Show hidden courses taken (${opts.ignoredCount})`,
        opts.hiddenCoursesVisible
      )
    );
  }

  menuItems.push(
    checkableMenuItem(
      "damis-apply-hidden-checkbox",
      "Hide courses outside Plan Mode",
      opts.applyInNonPlan
    ),
    checkableMenuItem("damis-plan-mode-checkbox", "Plan Mode", opts.planMode)
  );

  if (opts.planMode) {
    menuItems.push(
      div({ class: "damis-dropdown-divider" }),
      checkableMenuItem(
        "damis-test-grades-empty-toggle",
        "Test Grades: Mock Empty",
        opts.testGradesDataset === "empty"
      ),
      button(
        {
          type: "button",
          id: "damis-clear-plan-data-btn",
          class: "damis-dropdown-item",
        },
        Icon({ icon: "mdi:trash-can", width: "16", height: "16" }),
        span("Reset Plan Data")
      )
    );
  }

  menuItems.push(
    div({ class: "damis-dropdown-divider" }),
    button(
      {
        type: "button",
        id: "damis-clear-curriculum-btn",
        class: "damis-dropdown-item damis-dropdown-item--danger",
      },
      Icon({ icon: "mdi:book-remove-outline", width: "16", height: "16" }),
      span("Clear Curriculum")
    )
  );

  const dropdownMenu = div(
    { class: "damis-dropdown-menu", id: "damis-plan-tools-menu", role: "menu" },
    ...menuItems
  );

  const toolsDropdown = div(
    { class: "damis-dropdown", id: "damis-plan-tools-dropdown" },
    dropdownTrigger,
    dropdownMenu
  );

  dropdownTrigger.addEventListener("click", function (e: MouseEvent) {
    e.stopPropagation();
    dropdownMenu.classList.toggle("damis-dropdown-open");
  });

  document.addEventListener("click", function (e: MouseEvent) {
    if (
      !dropdownMenu.contains(e.target as Node) &&
      e.target !== dropdownTrigger
    ) {
      dropdownMenu.classList.remove("damis-dropdown-open");
    }
  });

  return toolsDropdown;
}
