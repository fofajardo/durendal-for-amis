/**
 * @file Injects responsive CSS overrides for small viewports when the
 * `IMPROVE_RESPONSIVE_DESIGN` setting is enabled.
 */

import { addStyleSheet } from "#core/globals.js";
import { getSetting, SettingsKeys } from "#core/settings.js";

if (getSetting(SettingsKeys.IMPROVE_RESPONSIVE_DESIGN)) {
  addStyleSheet(`
    @media (max-width: 639px) {
      /* Toolbar container */
      div.flex.justify-between:has(#num-of-items),
      div.flex.justify-between:has(select),
      div:has(> #num-of-items) {
        flex-direction: column !important;
        align-items: stretch !important;
        width: 100% !important;
        gap: 0.75rem !important;
      }

      /* Intermediate wrapper containers */
      div.flex.justify-between:has(#num-of-items) > div,
      div.flex.justify-between:has(select) > div,
      div.flex.justify-between:has(select) .flex.items-center,
      div.flex.justify-between:has(select) .my-2 {
        flex-direction: column !important;
        align-items: stretch !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
      }

      /* Filter row container */
      div.mb-2.items-end.flex,
      div.items-end.flex {
        flex-direction: column !important;
        align-items: stretch !important;
        width: 100% !important;
        max-width: 100% !important;
        gap: 0.5rem !important;
      }

      /* Filter item slots */
      div.mb-2.items-end.flex > div,
      div.items-end.flex > div,
      .damis-set-curriculum-wrapper {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
      }

      /* All child controls */
      div.items-end.flex > div > div,
      div.items-end.flex input,
      div.items-end.flex select,
      div.items-end.flex button,
      div.items-end.flex .w-52,
      div.items-end.flex .w-28,
      div.items-end.flex .v-select,
      div.items-end.flex .vs__dropdown-toggle,
      div.items-end.flex .vs__selected-options,
      #damis-set-curriculum-btn,
      select#num-of-items {
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        box-sizing: border-box !important;
      }
    }
  `);
}
