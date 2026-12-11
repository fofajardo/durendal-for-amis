/**
 * Alerts the user with a re-login modal when an AMIS API response is unauthorized.
 */

import { AMIS_DOMAIN } from "#core/config.js";
import { openModal } from "#core/modals.js";
import { registerResponseOverride } from "#core/response_interceptor.js";
import { getSetting, SettingsKeys } from "#core/settings.js";
import type { XhookRequest, XhookResponse } from "xhook";
import van from "vanjs-core";

let enabled = true;

/**
 * Enables or disables the default session-expired modal.
 * @param value - `false` when another module handles 401 responses.
 */
export function setSessionExpiredEnabled(value: boolean): void {
  enabled = value;
}

/**
 * Opens a "Session expired" modal linking to AMIS when the response status is 401.
 * @param _request - The original xhook request.
 * @param response - The received xhook response.
 */
export function applySessionExpired(
  _request: XhookRequest,
  response: XhookResponse
): void {
  if (
    !enabled ||
    response.status !== 401 ||
    !getSetting(SettingsKeys.SESSION_EXPIRED_ALERT)
  ) {
    return;
  }

  const loginLink = van.tags.a(
    {
      href: `https://${AMIS_DOMAIN}/`,
      class: "damis-btn damis-btn-primary",
      id: "damis-session-login-btn",
    },
    "Go to AMIS"
  );

  openModal({
    title: "Session expired",
    body: van.tags.p(
      "Your AMIS session may have expired. Log in again to refresh it."
    ),
    footer: loginLink,
    onMount: ({ close }) => {
      loginLink.addEventListener("click", close);
    },
  });
}

registerResponseOverride(applySessionExpired);
