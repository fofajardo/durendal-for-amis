/**
 * Disclaimer footer module.
 */

import van from "vanjs-core";

const { div, p, strong } = van.tags;

let showDisclaimer = true;

/**
 * Controls whether the disclaimer footer is appended to custom pages.
 *
 * @param show - `true` to display the disclaimer, `false` to omit it.
 */
export function setShowDisclaimer(show: boolean): void {
  showDisclaimer = show;
}

/**
 * Appends the disclaimer footer to `pageEl` if enabled and not already present.
 *
 * @param pageEl - Target custom page root element.
 */
export function appendDisclaimer(pageEl: HTMLElement): void {
  if (!showDisclaimer) {
    return;
  }
  let disclaimerEl = pageEl.querySelector(".damis-disclaimer");
  if (!disclaimerEl) {
    disclaimerEl = div(
      {
        class: "damis-disclaimer",
      },
      p(
        strong(
          "This page is rendered by Durendal, an unofficial third-party browser extension not affiliated with or endorsed by the University of the Philippines or the DX AMIS Team."
        ),
        ' All displayed data and calculations are unofficial, provided "as is" for personal reference only, and should be verified against official university records.'
      )
    );
    pageEl.appendChild(disclaimerEl);
  }
}
