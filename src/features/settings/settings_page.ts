/**
 * @file Settings page registration and default renderer for Durendal preferences,
 * cache management, build info, and license display.
 */

import {
  getSetting,
  setSetting,
  resetSetting,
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

const { div, h1, h2, button, span, pre, p, details, summary } = van.tags;

const SETTINGS_GROUPS = [
  {
    id: "features",
    title: "Feature Patches",
    icon: "lucide:sparkles",
    note: "Changes to feature patches require a page refresh to take effect.",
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
            title: "Clear All Cache",
            body: p(
              "Are you sure you want to clear all cached storage entries? This action cannot be undone."
            ),
            footer: div(
              { class: "flex justify-end gap-2" },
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
        div(
          { style: "display: flex; gap: 0.5rem; align-items: center;" },
          clearCacheBtn,
          resetBtn
        )
      ),
      listContainer,
      div(
        { class: "damis-page-header", style: "margin-top: 2rem;" },
        div(
          h2(
            { class: "damis-page-title", style: "font-size: 1.125rem;" },
            "About Durendal"
          )
        )
      ),
      div(
        { class: "damis-card", style: "margin-top: 1rem; padding: 0;" },
        aboutContainer
      ),
      div(
        { class: "damis-page-header", style: "margin-top: 2rem;" },
        div(
          h2(
            { class: "damis-page-title", style: "font-size: 1.125rem;" },
            "License"
          )
        )
      ),
      div(
        { class: "damis-card", style: "margin-top: 1rem; padding: 1.25rem;" },
        details(
          summary(
            {
              style:
                "cursor: pointer; font-weight: 500; font-size: 0.875rem; color: #374151; user-select: none;",
            },
            "View full text"
          ),
          pre(
            {
              style:
                "margin: 1rem 0 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 0.8125rem; line-height: 1.5; color: #374151; white-space: pre-wrap; word-break: break-word;",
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
