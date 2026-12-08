/**
 * @file Generates Google Calendar event template URLs and opens a batch-add page for enlisted classes.
 */

import {
  getCachedTermDates,
  setTimesToDate,
  getFirstDayOfWeek,
  getFacultyName,
  dayMap,
} from "#features/enlist/ical.js";
import type { StudentEnlistmentClass } from "#types/amis.js";

/**
 * Formats a Date into a local Google Calendar datetime string (YYYYMMDDTHHMMSS).
 *
 * @param date - The date to format.
 * @returns Formatted local datetime string.
 */
function toGCalDateTimeString(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getFullYear() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

/**
 * Formats a Date into a UTC Google Calendar datetime string (YYYYMMDDTHHMMSSZ).
 *
 * @param date - The date to format.
 * @returns Formatted UTC datetime string.
 */
function toGCalUtcDateString(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    "T" +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  );
}

/**
 * Builds a Google Calendar recurring event template URL for a class or its parent lecture component.
 *
 * @param enlistment - The student enlistment class entry.
 * @param isParent - Whether to build the URL for the parent (lecture) component.
 * @param customTermDates - Optional start/end date overrides for the term.
 * @returns The Google Calendar render URL, or null if schedule data is incomplete.
 */
export function buildGoogleCalendarUrl(
  enlistment: StudentEnlistmentClass,
  isParent: boolean = false,
  customTermDates?: { startDate?: string; endDate?: string } | null
) {
  const termId = enlistment?.term_id || enlistment?.class?.term_id;
  const dates = customTermDates || getCachedTermDates(termId);

  const startTimestamp = dates.startDate
    ? new Date(dates.startDate + "T00:00:00").getTime()
    : 1737907200000;
  const endTimestamp = dates.endDate
    ? new Date(dates.endDate + "T23:59:59").getTime()
    : 1748016000000;

  const START_DATE = new Date(startTimestamp);
  const END_DATE = new Date(endTimestamp);

  const thisClass = enlistment["class"];
  if (!thisClass) {
    return null;
  }
  const thisCourse = thisClass["course"];
  const thisParent = thisClass["parent"];
  const thisFaculties = thisClass["faculties"] || [];

  const currClass = isParent ? thisParent : thisClass;
  if (!currClass) {
    return null;
  }

  const useClassDates =
    currClass["start_time"] === "" && currClass["end_time"] === "";
  const classDates = currClass["class_dates"]
    ? currClass["class_dates"][0]
    : null;

  if (useClassDates && (!classDates || classDates.length === 0)) {
    return null;
  }

  const startTime = useClassDates
    ? classDates["start_time"]
    : currClass["start_time"];
  const endTime = useClassDates
    ? classDates["end_time"]
    : currClass["end_time"];

  if (!startTime || !endTime) {
    return null;
  }

  let [startDate, endDate] = setTimesToDate(START_DATE, startTime, endTime);

  const days = [];
  let foundFirstDay = false;
  for (const [key, value] of dayMap) {
    const matched = useClassDates
      ? classDates && classDates[key] === true
      : currClass[key] === true;
    if (matched) {
      days.push(value);
      if (!foundFirstDay) {
        startDate = getFirstDayOfWeek(startDate, key);
        endDate = getFirstDayOfWeek(endDate, key);
        foundFirstDay = true;
      }
    }
  }

  if (days.length === 0) {
    return null;
  }

  const classLocation = currClass["facility_id"] || "TBA";
  const classFacultyName = getFacultyName(
    thisFaculties,
    isParent ? "Secondary" : "Primary"
  );

  const title = `${thisCourse?.["course_code"] || "Class"} - ${currClass["section"] || ""} (${currClass["type"] || "LEC"})`;
  const description = [
    `Faculty: ${classFacultyName}`,
    `Room: ${classLocation}`,
    "",
    thisCourse?.["course_code_title"] || "",
    thisCourse?.["description"] || "",
    "",
    `${thisCourse?.["units"] || ""} units`,
    thisCourse?.["acad_group"]
      ? `${thisCourse["acad_group"]} - ${thisCourse?.["acad_org"] || ""}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const datesParam = `${toGCalDateTimeString(startDate)}/${toGCalDateTimeString(endDate)}`;
  const recurParam = `RRULE:FREQ=WEEKLY;UNTIL=${toGCalUtcDateString(END_DATE)};BYDAY=${days.join(",")}`;

  const timeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Manila";

  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", title);
  url.searchParams.set("dates", datesParam);
  url.searchParams.set("details", description);
  url.searchParams.set("location", classLocation);
  url.searchParams.set("recur", recurParam);
  url.searchParams.set("ctz", timeZone);

  return url.toString();
}

/**
 * Opens a new tab displaying individual and batch "Add to Google Calendar" links for all classes.
 *
 * @param params - Class list, optional custom term dates, and display term label.
 */
export function openAddToGoogleCalendar({
  classes,
  customTermDates,
  termLabel,
}: {
  classes: StudentEnlistmentClass[];
  customTermDates?: { startDate?: string; endDate?: string } | null;
  termLabel?: string;
}) {
  const items = [];
  for (const enlistment of classes) {
    const parentUrl = buildGoogleCalendarUrl(enlistment, true, customTermDates);
    const thisClass = enlistment["class"];
    if (!thisClass) {
      continue;
    }
    const course = thisClass["course"];
    const code = course?.["course_code"] || "Course";

    if (parentUrl && thisClass["parent"]) {
      items.push({
        code,
        section: thisClass["parent"]["section"] || "",
        type: "LEC",
        url: parentUrl,
      });
    }

    const mainUrl = buildGoogleCalendarUrl(enlistment, false, customTermDates);
    if (mainUrl) {
      items.push({
        code,
        section: thisClass["section"] || "",
        type: thisClass["type"] || "LAB",
        url: mainUrl,
      });
    }
  }

  if (items.length === 0) {
    return;
  }

  const linkTreeHtml = `<!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Add to Google Calendar – ${termLabel || "Classes"}</title>
        <style>
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family:
              -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          }
          body {
            background-color: #f9fafb;
            color: #111827;
            padding: 2rem 1rem;
            display: flex;
            justify-content: center;
          }
          .container {
            max-width: 640px;
            width: 100%;
          }
          .card {
            background: #ffffff;
            border: 1px solid #e5e7eb;
            border-radius: 0.75rem;
            padding: 1.5rem;
          }
          .header {
            margin-bottom: 1.5rem;
          }
          .title {
            font-size: 1.25rem;
            font-weight: 700;
            color: #111827;
          }
          .subtitle {
            font-size: 0.875rem;
            color: #6b7280;
            margin-top: 0.25rem;
          }
          .list {
            display: flex;
            flex-direction: column;
            gap: 0.5rem;
            margin-bottom: 1.5rem;
          }
          .item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 0.75rem 1rem;
            border: 1px solid #e5e7eb;
            border-radius: 0.5rem;
            background: #ffffff;
          }
          .item-info {
            display: flex;
            flex-direction: column;
            gap: 0.15rem;
          }
          .item-code {
            font-weight: 700;
            font-size: 0.9375rem;
            color: #111827;
          }
          .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0.4rem 0.85rem;
            font-size: 0.8125rem;
            font-weight: 600;
            text-decoration: none;
            border-radius: 0.375rem;
            cursor: pointer;
            border: none;
          }
          .btn-primary {
            background-color: #1a73e8;
            color: #ffffff;
          }
          .btn-primary:hover {
            background-color: #1557b0;
          }
          .btn-secondary {
            background-color: #e5e7eb;
            color: #374151;
          }
          .btn-secondary:hover {
            background-color: #d1d5db;
          }
          .btn-disabled {
            background-color: #e5e7eb !important;
            color: #9ca3af !important;
            pointer-events: none;
            cursor: default;
          }
          .actions {
            display: flex;
            justify-content: flex-end;
            gap: 0.5rem;
            padding-top: 1rem;
            border-top: 1px solid #f3f4f6;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="header">
              <h1 class="title">Add to Google Calendar</h1>
              <p class="subtitle">${termLabel || "Classes"}</p>
            </div>

            <div class="list">
              ${items
                .map(
                  (item) => `
                    <div class="item">
                      <div class="item-info">
                        <span class="item-code"
                          >${item.code} - ${item.section}</span
                        >
                        <span class="item-meta">Component: ${item.type}</span>
                      </div>
                      <a
                        href="${item.url}"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="btn btn-primary gcal-link"
                      >
                        Add Event
                      </a>
                    </div>
                  `
                )
                .join("")}
            </div>

            <div class="actions">
              <button id="open-all-btn" class="btn btn-secondary">
                Open All Courses in Tabs
              </button>
            </div>
          </div>
        </div>

        <script>
          const links = document.querySelectorAll(".gcal-link");
          links.forEach((link) => {
            link.addEventListener("click", () => {
              link.classList.add("btn-disabled");
              link.textContent = "Added";
            });
          });

          const urls = ${JSON.stringify(items.map((i) => i.url))};
          const openAllBtn = document.getElementById("open-all-btn");
          openAllBtn.addEventListener("click", () => {
            urls.forEach((url) => {
              window.open(url, "_blank", "noopener,noreferrer");
            });
            links.forEach((link) => {
              link.classList.add("btn-disabled");
              link.textContent = "Added";
            });
            openAllBtn.classList.add("btn-disabled");
            openAllBtn.textContent = "All Opened";
          });
        </script>
      </body>
    </html>`;

  const blob = new Blob([linkTreeHtml], { type: "text/html;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);
  window.open(blobUrl, "_blank", "noopener,noreferrer");
}
