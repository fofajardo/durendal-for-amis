/**
 * @file Injects a stylesheet to keep collapsible class info panels expanded in the enlistments module.
 */

import { addStyleSheet } from "#core/globals.js";
import { getSetting, SettingsKeys } from "#core/settings.js";

// Regression: always show class info in the enlistments module.
if (getSetting(SettingsKeys.ENLIST_ALWAYS_SHOW_INFO)) {
  addStyleSheet(`
    button[aria-controls^="collapse"] ~ div[id^="collapse"] {
      display: block !important;
    }
  `);
}
