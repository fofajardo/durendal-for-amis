/**
 * @file Tools dropdown menu for Plan Mode toggles, mock dataset toggle,
 * reset plan data, and clear curriculum actions.
 */

import { createDropdown, type DropdownEntry } from "#core/ui.js";

export interface ToolsMenuOptions {
  planMode: boolean;
  testGradesDataset: string;
  showCompleted: boolean;
  showFailedAttempts: boolean;
  showGradesInsteadOfUnits: boolean;
  hiddenCoursesVisible: boolean;
  applyInNonPlan: boolean;
  ignoredCount: number;
  onToggleCompleted: () => void;
  onToggleFailed: () => void;
  onToggleGrades: () => void;
  onToggleHidden: (btn: HTMLButtonElement) => void;
  onToggleApplyHidden: () => void;
  onTogglePlanMode: () => void;
  onToggleMockEmpty: () => void;
  onResetPlanData: () => void;
  onClearCurriculum: () => void;
}

/**
 * Creates the Tools dropdown button and menu for the Plan tab header.
 */
export function createToolsDropdown(opts: ToolsMenuOptions): HTMLElement {
  const items: DropdownEntry[] = [
    {
      kind: "checkbox",
      id: "damis-show-completed-checkbox",
      label: "Show completed courses",
      checked: opts.showCompleted,
      onClick: opts.onToggleCompleted,
    },
    {
      kind: "checkbox",
      id: "damis-show-failed-checkbox",
      label: "Show failed attempts",
      checked: opts.showFailedAttempts,
      onClick: opts.onToggleFailed,
    },
    {
      kind: "checkbox",
      id: "damis-show-grades-checkbox",
      label: "Show grades",
      checked: opts.showGradesInsteadOfUnits,
      onClick: opts.onToggleGrades,
    },
  ];

  if (opts.ignoredCount > 0) {
    items.push({
      kind: "checkbox",
      id: "damis-show-hidden-checkbox",
      label: `Show hidden courses taken (${opts.ignoredCount})`,
      checked: opts.hiddenCoursesVisible,
      onClick: opts.onToggleHidden,
    });
  }

  items.push(
    {
      kind: "checkbox",
      id: "damis-apply-hidden-checkbox",
      label: "Hide courses outside Plan Mode",
      checked: opts.applyInNonPlan,
      onClick: opts.onToggleApplyHidden,
    },
    {
      kind: "checkbox",
      id: "damis-plan-mode-checkbox",
      label: "Plan Mode",
      checked: opts.planMode,
      onClick: opts.onTogglePlanMode,
    }
  );

  if (opts.planMode) {
    items.push(
      { kind: "divider" },
      {
        kind: "checkbox",
        id: "damis-test-grades-empty-toggle",
        label: "Test Grades: Mock Empty",
        checked: opts.testGradesDataset === "empty",
        onClick: opts.onToggleMockEmpty,
      },
      {
        id: "damis-clear-plan-data-btn",
        label: "Reset Plan Data",
        icon: "mdi:trash-can",
        onClick: opts.onResetPlanData,
      }
    );
  }

  items.push(
    { kind: "divider" },
    {
      id: "damis-clear-curriculum-btn",
      label: "Clear Curriculum",
      icon: "mdi:book-remove-outline",
      onClick: opts.onClearCurriculum,
    }
  );

  return createDropdown({
    id: "damis-plan-tools-dropdown",
    triggerId: "damis-plan-tools-trigger",
    menuId: "damis-plan-tools-menu",
    label: "Tools",
    icon: "mdi:tools",
    items,
  });
}
