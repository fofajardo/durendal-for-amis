/**
 * @file Generates RFC 5545 iCalendar (.ics) events and provides schedule time/date utilities.
 */

import { showAlert } from "#core/modals.js";
import { AMIS_DOMAIN } from "#core/config.js";
import { getValSilent, setVal } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { DEFAULT_ACADEMIC_TERMS } from "#data/academic_calendar_defaults.js";
import type { StudentEnlistmentClass, FacultyAssignment } from "#types/amis.js";

/**
 * Formats a Date as a UTC iCalendar timestamp (YYYYMMDDTHHMMSSZ).
 *
 * @param aDate - The date to format.
 * @returns UTC iCalendar timestamp string.
 */
function toICSDateString(aDate: Date): string {
  return (
    aDate.toISOString().replaceAll(":", "").replaceAll("-", "").split(".")[0] +
    "Z"
  );
}

/**
 * Formats a Date as a floating local iCalendar timestamp (YYYYMMDDTHHMMSS).
 *
 * @param aDate - The date to format.
 * @returns Local iCalendar timestamp string.
 */
function toICSLocalDateString(aDate: Date): string {
  var tzo = -aDate.getTimezoneOffset(),
    dif = tzo >= 0 ? "+" : "-",
    pad = function (num: number) {
      return (num < 10 ? "0" : "") + num;
    };

  return (
    aDate.getFullYear() +
    "" +
    pad(aDate.getMonth() + 1) +
    "" +
    pad(aDate.getDate()) +
    "T" +
    pad(aDate.getHours()) +
    "" +
    pad(aDate.getMinutes()) +
    "" +
    pad(aDate.getSeconds())
  );
}

/**
 * Escapes commas in a string for iCalendar text property values.
 *
 * @param aString - Raw text value.
 * @returns Escaped iCalendar text string.
 */
function toICSString(aString: string): string {
  return aString.replace(/,/g, "\\,");
}

/**
 * Parses a 12-hour time string (e.g. "1:30 PM") into minutes since midnight.
 *
 * @param timeString - The time string to parse.
 * @returns Total minutes since midnight, or null if invalid.
 */
export function parseTimeToMinutes(
  timeString: string | null | undefined
): number | null {
  if (!timeString || typeof timeString !== "string") {
    return null;
  }
  const timeStringTrimmed = timeString.replace(/\s+/g, "");
  const modifier = timeStringTrimmed.slice(-2).toLowerCase();
  const time = timeStringTrimmed.slice(0, -2);
  let [hours, minutes] = time.split(":").map(Number);
  if (isNaN(hours) || isNaN(minutes)) {
    return null;
  }
  if (modifier === "pm" && hours < 12) {
    hours += 12;
  }
  if (modifier === "am" && hours === 12) {
    hours = 0;
  }
  return hours * 60 + minutes;
}

/**
 * Applies 12-hour start and end time strings to a base date, returning a [startDate, endDate] tuple.
 *
 * @param date - The base date.
 * @param startTime - Start time string (e.g. "9:00 AM").
 * @param endTime - End time string (e.g. "10:30 AM").
 * @returns Tuple of [startDate, endDate] with hours and minutes set.
 */
export function setTimesToDate(
  date: Date | string | number,
  startTime: string,
  endTime: string
): [Date, Date] {
  function parseTime(timeString: string) {
    const timeStringTrimmed = timeString.replace(/\s+/g, "");
    const modifier = timeStringTrimmed.slice(-2).toLowerCase();
    const time = timeStringTrimmed.slice(0, -2);

    let [hours, minutes] = time.split(":").map(Number);

    if (modifier === "pm" && hours < 12) {
      hours += 12;
    }
    if (modifier === "am" && hours === 12) {
      hours = 0;
    }

    return {
      hours,
      minutes,
    };
  }

  const start = parseTime(startTime);
  const end = parseTime(endTime);

  const startDate = new Date(date);
  startDate.setHours(start.hours, start.minutes, 0, 0);

  const endDate = new Date(date);
  endDate.setHours(end.hours, end.minutes, 0, 0);

  return [startDate, endDate];
}

/**
 * Finds the first occurrence of the specified weekday on or after the given start date.
 *
 * @param startDate - The starting date.
 * @param dayOfWeek - Three-letter weekday abbreviation ("mon" through "sun").
 * @returns Date adjusted to the first matching weekday.
 */
export function getFirstDayOfWeek(
  startDate: Date | string | number,
  dayOfWeek: string
): Date {
  const days: Record<string, number> = {
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
    sun: 0,
  };

  const targetDayIndex = days[dayOfWeek.toLowerCase()];

  if (targetDayIndex === undefined) {
    throw new Error(
      'Invalid day of the week. Please use "mon", "tue", "wed", "thu", "fri", "sat", or "sun".'
    );
  }

  const date = new Date(startDate);
  const currentDayIndex = date.getDay();
  const diff = targetDayIndex - currentDayIndex;
  const offset = diff >= 0 ? diff : diff + 7;

  date.setDate(date.getDate() + offset);

  return date;
}

/**
 * Extracts the formatted faculty name ("Last, First") matching the given assignment type.
 *
 * @param aFaculties - List of faculty assignments for a class.
 * @param aType - Assignment type to match (e.g. "Primary" or "Secondary").
 * @returns Formatted faculty name, or "TBA" if unavailable.
 */
export function getFacultyName(
  aFaculties: FacultyAssignment[],
  aType: string
): string {
  let classFacultyName = "TBA";
  if (!aFaculties || !Array.isArray(aFaculties)) {
    return classFacultyName;
  }
  let classFaculty = aFaculties.find((faculty) => faculty["type"] === aType);
  if (
    classFaculty != null &&
    classFaculty["faculty"] &&
    classFaculty["faculty"]["user"]
  ) {
    let facultyUser = classFaculty["faculty"]["user"];
    classFacultyName =
      facultyUser["last_name"] + ", " + facultyUser["first_name"];
  }
  return classFacultyName;
}

export const DAY_NAMES = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
};

export const dayMap = Object.entries({
  mon: "MO",
  tue: "TU",
  wed: "WE",
  thu: "TH",
  fri: "FR",
  sat: "SA",
});

export const dayKeys = ["mon", "tue", "wed", "thu", "fri", "sat"];

/**
 * Retrieves start and end dates for an academic term from user cache, defaults, or active term data.
 *
 * @param termId - The academic term identifier.
 * @returns Object containing startDate and endDate strings (empty if unknown).
 */
export function getCachedTermDates(
  termId: number | string | null | undefined
): { startDate: string; endDate: string } {
  if (!termId) {
    return { startDate: "", endDate: "" };
  }
  const cacheKey = `term_dates_${termId}`;
  try {
    const stored = getValSilent(cacheKey);
    if (stored) {
      const parsed = typeof stored === "string" ? JSON.parse(stored) : stored;
      if (parsed && (parsed.startDate || parsed.endDate)) {
        return parsed;
      }
    }
  } catch (e) {
    // ignore parse error
  }

  // Check pre-configured defaults from official Academic Calendars
  const defaultInfo = (DEFAULT_ACADEMIC_TERMS as Record<string, any>)[
    String(termId)
  ];
  if (defaultInfo && defaultInfo.startDate && defaultInfo.endDate) {
    return {
      startDate: defaultInfo.startDate,
      endDate: defaultInfo.endDate,
    };
  }

  // Default fallback from GET_ACTIVE_TERM if available
  const activeTermData = getValSilent(StorageKeys.GET_ACTIVE_TERM);
  if (
    activeTermData &&
    activeTermData.active_term &&
    String(activeTermData.active_term.term_id) === String(termId)
  ) {
    return {
      startDate: activeTermData.active_term.start_date || "",
      endDate: activeTermData.active_term.end_date || "",
    };
  }

  return { startDate: "", endDate: "" };
}

/**
 * Persists custom start and end dates for an academic term in storage.
 *
 * @param termId - The academic term identifier.
 * @param startDate - Term start date (YYYY-MM-DD).
 * @param endDate - Term end date (YYYY-MM-DD).
 */
export function setCachedTermDates(
  termId: number | string,
  startDate: string,
  endDate: string
): void {
  if (!termId) {
    return;
  }
  const cacheKey = `term_dates_${termId}`;
  setVal(cacheKey, JSON.stringify({ startDate, endDate }));
}

/**
 * Builds an iCalendar VEVENT block for an enlisted class or its parent lecture component.
 *
 * @param aEnlistment - The student enlistment class entry.
 * @param aIsParent - Whether to generate the event for the parent component.
 * @param customTermDates - Optional start/end date overrides for the term.
 * @returns The VEVENT string, or an empty string if schedule data is missing.
 */
export function createEventFrom(
  aEnlistment: StudentEnlistmentClass,
  aIsParent: boolean,
  customTermDates?: { startDate?: string; endDate?: string } | null
): string {
  let termId = aEnlistment?.term_id || aEnlistment?.class?.term_id;
  let dates = customTermDates || getCachedTermDates(termId);

  let startTimestamp = dates.startDate
    ? new Date(dates.startDate + "T00:00:00").getTime()
    : 1737907200000;
  let endTimestamp = dates.endDate
    ? new Date(dates.endDate + "T23:59:59").getTime()
    : 1748016000000;

  var START_DATE = new Date(startTimestamp);
  var END_DATE = new Date(endTimestamp);

  let thisClass = aEnlistment["class"];
  if (!thisClass) {
    return "";
  }
  let thisCourse = thisClass["course"];
  let thisParent = thisClass["parent"];
  let thisFaculties = thisClass["faculties"] || [];

  let currClass = aIsParent ? thisParent : thisClass;
  if (currClass == null) {
    return "";
  }

  let classLocation = toICSString(currClass["facility_id"] ?? "TBA");
  let classFacultyName = getFacultyName(
    thisFaculties,
    aIsParent ? "Secondary" : "Primary"
  );

  let uid =
    (currClass["term_id"] || termId) +
    "-" +
    (currClass["course_id"] || thisCourse?.["id"]) +
    "-" +
    currClass["id"] +
    "@" +
    AMIS_DOMAIN;

  let useClassDates =
    currClass["start_time"] === "" && currClass["end_time"] === "";
  let classDates = currClass["class_dates"]
    ? currClass["class_dates"][0]
    : null;

  if (useClassDates && !classDates) {
    return "";
  }

  let startTime = useClassDates
    ? classDates["start_time"]
    : currClass["start_time"];
  let endTime = useClassDates ? classDates["end_time"] : currClass["end_time"];

  if (!startTime || !endTime) {
    return "";
  }

  let [startDate, endDate] = setTimesToDate(START_DATE, startTime, endTime);

  let days = [];
  let foundFirstDay = false;
  for (const [key, value] of dayMap) {
    let matched = useClassDates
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
    return "";
  }
  let daysString = days.join(",");
  let description =
    classFacultyName +
    "\\n" +
    classLocation +
    "\\n\\n" +
    (thisCourse?.["course_code_title"] || "") +
    "\\n" +
    (thisCourse?.["description"] || "") +
    "\\n\\n" +
    (thisCourse?.["units"] || "") +
    " units" +
    "\\n" +
    (thisCourse?.["contact_hours"] || "") +
    "\\n" +
    (thisCourse?.["acad_group"] || "") +
    " - " +
    (thisCourse?.["acad_org"] || "");
  description = description.replace(/[,;]/g, "\\$&");

  let createdDate = toICSDateString(new Date());
  let timeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Manila";

  return `
BEGIN:VEVENT
CREATED:${createdDate}
LAST-MODIFIED:${createdDate}
DTSTAMP:${createdDate}
UID:${uid}
SUMMARY:${thisCourse?.["course_code"] || "Class"} - ${currClass["section"] || ""} (${currClass["type"] || "LEC"})
STATUS:CONFIRMED
TRANSP:OPAQUE
DESCRIPTION:${description}
LOCATION:${classLocation}
SEQUENCE:0
DTSTART;TZID=${timeZone}:${toICSLocalDateString(startDate)}
DTEND;TZID=${timeZone}:${toICSLocalDateString(endDate)}
RRULE:FREQ=WEEKLY;UNTIL=${toICSDateString(END_DATE)};WKST=SU;BYDAY=${daysString}
END:VEVENT`;
}

/**
 * Generates a complete iCalendar (.ics) document for all provided enlisted classes.
 *
 * @param aEnlistments - List of student enlistment class entries.
 * @param customTermDates - Optional start/end date overrides for the term.
 * @returns CRLF-delimited VCALENDAR string, or null if no classes were provided.
 */
export async function createCalendarFrom(
  aEnlistments: StudentEnlistmentClass[],
  customTermDates?: { startDate?: string; endDate?: string } | null
): Promise<string | null> {
  if (!aEnlistments || aEnlistments.length === 0) {
    await showAlert(
      "No enlisted classes found for this term.",
      "Nothing to export"
    );
    return null;
  }

  let events = "";
  for (let i = 0; i < aEnlistments.length; i++) {
    let enlistment = aEnlistments[i];
    events += createEventFrom(enlistment, true, customTermDates);
    events += createEventFrom(enlistment, false, customTermDates);
  }

  let output = `BEGIN:VCALENDAR
PRODID:-//durendal at mudspring dot uplb dot edu dot ph//NONSGML Durendal for AMIS V1.0//EN
VERSION:2.0
CALSCALE:GREGORIAN
BEGIN:VTIMEZONE
TZID:Asia/Manila
BEGIN:STANDARD
TZOFFSETFROM:+0800
TZOFFSETTO:+0800
TZNAME:GMT+8
DTSTART:19700101T000000
END:STANDARD
END:VTIMEZONE${events}
END:VCALENDAR`;

  return output.replace(/\n/g, "\r\n");
}
