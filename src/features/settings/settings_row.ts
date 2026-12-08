/**
 * @file Reusable UI helpers for rendering individual setting toggle rows and
 * grouped settings cards.
 */

import { Icon } from "#core/ui.js";
import van from "vanjs-core";
import type {
  SettingRowOptions,
  SettingGroupCardOptions,
  RenderSettingsGroupsOptions,
} from "#types/settings.js";

const { div, span, label, input, h2, p } = van.tags;

/**
 * Renders a single setting row with a title, description, and toggle switch.
 *
 * @param options - Configuration for the setting row and its change handler.
 * @returns The constructed setting row element.
 */
export function renderSettingRow({
  key,
  title,
  description,
  isChecked,
  isDisabled = false,
  onChange = null,
}: SettingRowOptions) {
  const rowClass = isDisabled
    ? "damis-settings-row damis-settings-row-disabled"
    : "damis-settings-row";

  const inputProps: {
    type: string;
    "data-setting-key": string;
    checked?: string;
    disabled?: string;
    onchange?: (e: Event) => void;
  } = {
    type: "checkbox",
    "data-setting-key": key,
  };
  if (isChecked) {
    inputProps.checked = "checked";
  }
  if (isDisabled) {
    inputProps.disabled = "disabled";
  }
  if (onChange) {
    inputProps.onchange = (e) => {
      const target = e.target as HTMLInputElement | null;
      if (target) {
        onChange(key, target.checked);
      }
    };
  }

  return div(
    { class: rowClass },
    div(
      { class: "damis-settings-info" },
      span({ class: "damis-settings-name" }, title),
      span({ class: "damis-settings-desc" }, description)
    ),
    label(
      { class: "damis-switch" },
      input(inputProps),
      span({ class: "damis-slider" })
    )
  );
}

/**
 * Renders a titled card container wrapping a list of setting row nodes and an optional note.
 *
 * @param options - Group heading, icon, child row nodes, and optional footer note.
 * @returns The constructed settings group card element.
 */
export function renderSettingsGroupCard({
  title,
  icon,
  contentNodes,
  note = "",
}: SettingGroupCardOptions) {
  const cardChildren = [
    div(
      { class: "damis-page-header damis-settings-group-header" },
      h2(
        {
          class: "damis-page-title damis-settings-group-title",
        },
        Icon({ icon, width: "16", height: "16" }),
        span(title)
      )
    ),
    div(
      { class: "damis-card" },
      div({ class: "damis-settings-list" }, ...contentNodes)
    ),
  ];

  if (note) {
    cardChildren.push(
      p(
        {
          class: "damis-settings-group-note",
        },
        note
      )
    );
  }

  return div({ class: "damis-settings-group" }, ...cardChildren);
}

/**
 * Renders all visible settings groups into the provided container element.
 *
 * @param options - Container, group definitions, storage accessors, and visibility/disable callbacks.
 */
export function renderSettingsGroups({
  container,
  groups,
  getSettingVal,
  setSettingVal,
  isWebExtension = false,
  onSettingChange = null,
  isSettingDisabled = null,
}: RenderSettingsGroupsOptions) {
  container.replaceChildren();

  const handleSettingChange = (key: string, val: boolean) => {
    setSettingVal(key, val);
    if (onSettingChange) {
      onSettingChange(key, val);
    }
  };

  for (const group of groups) {
    const visibleSettings = group.settings.filter(
      (setting) => !setting.webExtensionOnly || isWebExtension
    );

    if (visibleSettings.length === 0) {
      continue;
    }

    const rowNodes = visibleSettings.map((setting) => {
      const isChecked = getSettingVal(setting.key);
      const isDisabled = isSettingDisabled ? isSettingDisabled(setting) : false;

      return renderSettingRow({
        key: setting.key,
        title: setting.title,
        description: setting.description,
        isChecked: isChecked,
        isDisabled: isDisabled,
        onChange: handleSettingChange,
      });
    });

    const card = renderSettingsGroupCard({
      title: group.title,
      icon: group.icon,
      contentNodes: rowNodes,
      note: group.note,
    });

    container.appendChild(card);
  }
}
