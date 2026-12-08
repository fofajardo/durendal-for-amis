/**
 * @file Renders the "About Durendal" section displaying branding and build metadata.
 */

import {
  DURENDAL_VERSION,
  DURENDAL_COMMIT,
  DURENDAL_BUILD_TIME,
  DURENDAL_LOGO_DATA_URL,
  IS_WEB_EXTENSION,
} from "#core/config.js";
import van from "vanjs-core";

const { div, img, p, table, tbody, tr, td } = van.tags;

/**
 * Renders the About section with the Durendal logo, description, and build metadata table.
 *
 * @param container - Target element whose children will be replaced with the About UI.
 * @param extraRows - Optional additional label/value rows appended to the metadata table.
 */
export function renderAboutSection(
  container: HTMLElement,
  extraRows: Array<{ label: string; value: string }> = []
) {
  const buildDate = DURENDAL_BUILD_TIME
    ? new Date(DURENDAL_BUILD_TIME).toLocaleString()
    : "Unknown";

  const rows = [
    { label: "Version", value: `v${DURENDAL_VERSION || "1.0.0"}` },
    { label: "Commit", value: DURENDAL_COMMIT || "Unknown" },
    {
      label: "Build Target",
      value: IS_WEB_EXTENSION ? "WebExtension" : "Userscript",
    },
    { label: "Build Date", value: buildDate },
    ...extraRows,
  ];

  const logoSrc = DURENDAL_LOGO_DATA_URL;

  const rowNodes = rows.map((r) =>
    tr(
      td({ class: "damis-about-key" }, r.label),
      td({ class: "damis-about-value" }, r.value)
    )
  );

  container.replaceChildren(
    div(
      div(
        { class: "damis-about-hero" },
        img({
          src: logoSrc,
          alt: "Durendal Logo",
          class: "damis-about-logo",
        }),
        div(
          { class: "damis-about-copy" },
          p({ class: "damis-font-semibold" }, "Why is it named “Durendal”?"),
          p(
            "The name was derived from one of SystemOne’s test servers back in the day."
          ),
          p("And yeah, it sounds awesome too.")
        )
      ),
      div(
        { class: "damis-table-scroll" },
        table({ class: "damis-table" }, tbody(...rowNodes))
      )
    )
  );
}
