/**
 * @file Settings page registration and default renderer for Durendal preferences,
 * cache management, build info, and license display.
 */

import {
  getSetting,
  setSetting,
  resetSetting,
  getGradeDecimalPlaces,
  setGradeDecimalPlaces,
  getSetDecimalPlaces,
  setSetDecimalPlaces,
  SettingsKeys,
} from "#core/settings.js";
import { DURENDAL_LICENSE } from "#core/config.js";
import { clearAllStorage } from "#core/globals.js";
import { openModal } from "#core/modals.js";
import { registerCustomPage } from "#core/router.js";
import van from "vanjs-core";
import { renderAboutSection } from "./about_section.js";
import { renderSettingsGroups } from "./settings_row.js";
import { Icon } from "#core/ui.js";
import type { SettingGroup } from "#types/settings.js";

const { div, h1, h2, button, span, pre, p, details, summary } = van.tags;

const SETTINGS_GROUPS: SettingGroup[] = [
  {
    id: "features",
    title: "Patches",
    icon: "lucide:sparkles",
    note: "Changes to patches require a page refresh to take effect.",
    settings: [
      {
        key: SettingsKeys.PATCH_STUDENT_TERMS_SEMESTRAL_ONLY,
        title: "Semestral Terms Only",
        description: "Limit student terms to semesters and midyear terms only.",
      },
      {
        key: SettingsKeys.ENLIST_ALWAYS_SHOW_INFO,
        title: "Always Show Enlistment Info",
        description:
          "Always display enlistment info panels without accordion collapse.",
      },
      {
        key: SettingsKeys.IMPROVE_RESPONSIVE_DESIGN,
        title: "Improve Responsive Layout",
        description:
          "Automatically wrap overflowing controls on smaller screens and mobile devices.",
      },
      {
        key: SettingsKeys.SESSION_EXPIRED_ALERT,
        title: "Session Expired Alert",
        description:
          "Show a prompt to log in again when your AMIS session expires.",
      },
      {
        key: SettingsKeys.SET_DECIMAL_PLACES,
        title: "SET Results Decimal Places",
        description:
          "Number of decimal places shown for SET summary cards and mean scores.",
        options: [
          { value: "2", label: "2" },
          { value: "3", label: "3" },
          { value: "4", label: "4" },
        ],
        getValue: () => String(getSetDecimalPlaces()),
        onValueChange: (val: string) => {
          setSetDecimalPlaces(Number(val));
        },
      },
    ],
  },
  {
    id: "grades",
    title: "Grades",
    icon: "lucide:graduation-cap",
    settings: [
      {
        key: SettingsKeys.GWA_INCLUDE_SATISFACTORY_190,
        title: "Include Satisfactory 190 Courses in GWA",
        description:
          "Count 190-coded courses with an S grade as units toward GPA using their numeric grade.",
      },
      {
        key: SettingsKeys.GRADE_DECIMAL_PLACES,
        title: "Decimal Places",
        description: "Number of decimal places shown for grades and GWA.",
        options: [
          { value: "2", label: "2" },
          { value: "3", label: "3" },
          { value: "4", label: "4" },
        ],
        getValue: () => String(getGradeDecimalPlaces()),
        onValueChange: (val: string) => {
          setGradeDecimalPlaces(Number(val));
        },
      },
      {
        key: SettingsKeys.GRADE_TRUNCATE_DECIMALS,
        title: "Truncate Decimals",
        description: "Truncate displayed grades and GWA instead of rounding.",
      },
    ],
  },
];

const SETTINGS = SETTINGS_GROUPS.flatMap((g) => g.settings);

/**
 * Renders all configured settings groups into the given container.
 *
 * @param container - Target element for the settings group cards.
 */
function renderSettingsRows(container: HTMLElement) {
  renderSettingsGroups({
    container: container,
    groups: SETTINGS_GROUPS,
    getSettingVal: getSetting,
    setSettingVal: setSetting,
  });
}

/**
 * Renders or refreshes the Durendal settings page layout, including settings rows,
 * cache/reset controls, About section, and license text.
 *
 * @param pageEl - Root element of the settings page.
 */
function renderSettingsPage(pageEl: HTMLElement) {
  let contentContainer = pageEl.querySelector("#damis-settings-content");
  let listContainer: HTMLElement | undefined;
  let aboutContainer: HTMLElement | undefined;

  if (!contentContainer) {
    const licenseText = DURENDAL_LICENSE || "No license information available.";

    pageEl.replaceChildren();

    const clearCacheBtn = button(
      {
        id: "damis-settings-clear-cache-btn",
        class: "damis-btn damis-btn-primary",
        onclick: () => {
          const cancelBtn = button(
            {
              class: "damis-btn damis-btn-secondary",
              id: "damis-settings-clear-modal-cancel",
            },
            "Cancel"
          );
          const confirmBtn = button(
            {
              class: "damis-btn damis-btn-danger",
              id: "damis-settings-clear-modal-confirm",
            },
            "Clear All"
          );

          openModal({
            title: "Clear all cache?",
            body: p(
              "This deletes all cached storage entries. This can't be undone."
            ),
            footer: div(
              { class: "damis-modal-actions" },
              cancelBtn,
              confirmBtn
            ),
            onMount: ({ close }) => {
              cancelBtn.addEventListener("click", close);
              confirmBtn.addEventListener("click", () => {
                clearAllStorage();
                close();
              });
            },
          });
        },
      },
      Icon({ icon: "mdi:trash-can", width: "16", height: "16" }),
      span("Clear Cache")
    );

    listContainer = div({ id: "damis-settings-list-container" });
    aboutContainer = div({ id: "damis-settings-about-container" });

    const resetBtn = button(
      {
        id: "damis-settings-reset-btn",
        class: "damis-btn damis-btn-secondary",
        onclick: () => {
          for (const setting of SETTINGS) {
            resetSetting(setting.key);
          }
          renderSettingsRows(listContainer);
        },
      },
      "Reset"
    );

    contentContainer = div(
      { class: "damis-page-container", id: "damis-settings-content" },
      div(
        { class: "damis-page-header" },
        div(h1({ class: "damis-page-title" }, "Settings")),
        div({ class: "damis-settings-actions" }, clearCacheBtn, resetBtn)
      ),
      listContainer,
      div(
        { class: "damis-page-header damis-settings-section-header" },
        div(
          h2(
            { class: "damis-page-title damis-settings-section-title" },
            "About Durendal"
          )
        )
      ),
      div({ class: "damis-card damis-settings-card" }, aboutContainer),
      div(
        { class: "damis-page-header damis-settings-section-header" },
        div(
          h2(
            { class: "damis-page-title damis-settings-section-title" },
            "License"
          )
        )
      ),
      div(
        { class: "damis-card damis-settings-license-card" },
        details(
          summary(
            {
              class: "damis-settings-license-summary",
            },
            "View full text"
          ),
          pre(
            {
              class: "damis-settings-license-pre",
            },
            licenseText
          )
        )
      )
    );

    pageEl.appendChild(div({ class: "damis-page-wrapper" }, contentContainer));
  } else {
    listContainer = pageEl.querySelector("#damis-settings-list-container");
    aboutContainer = pageEl.querySelector("#damis-settings-about-container");
  }

  if (listContainer) {
    renderSettingsRows(listContainer);
  }

  if (aboutContainer) {
    renderAboutSection(aboutContainer);
  }
}

let activeSettingsRenderer: (pageEl: HTMLElement) => void = renderSettingsPage;

/**
 * Overrides the active renderer used when navigating to the settings page.
 *
 * @param renderer - Callback invoked with the settings page root element.
 */
export function setSettingsPageRenderer(
  renderer: (pageEl: HTMLElement) => void
): void {
  activeSettingsRenderer = renderer;
}

registerCustomPage({
  hash: "#/student/settings",
  pageId: "damis-settings-page",
  sidebarId: "damis-sidebar-settings",
  linkId: "damis-settings-link",
  title: "Settings",
  icon: "mdi:settings",
  render: (pageEl: HTMLElement) => {
    activeSettingsRenderer(pageEl);
  },
});
