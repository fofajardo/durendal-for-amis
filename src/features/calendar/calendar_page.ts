/**
 * @file Renders the custom student Calendar page with weekly timetable, class list, and export actions.
 */

import { getValSilent, setVal, getAllEntries } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { showAlert } from "#core/modals.js";
import { renderEmptyState, Icon } from "#core/ui.js";
import {
  createCalendarFrom,
  getCachedTermDates,
  setCachedTermDates,
  parseTimeToMinutes,
  dayKeys,
  DAY_NAMES,
} from "#features/enlist/ical.js";
import { DEFAULT_ACADEMIC_TERMS } from "#data/academic_calendar_defaults.js";
import van from "vanjs-core";

import ColorHash from "color-hash";

import { exportCalendarAsPng } from "./calendar_export_png.js";
import { printCalendar } from "./pdf_export.js";
import { openAddToGoogleCalendar } from "./google_calendar.js";
import { getCourseUnits } from "#core/course_utils.js";
import type {
  AcademicTerm,
  FacultyClassItem,
  StudentEnlistment,
  StudentEnlistmentClass,
  EnlistedClassDetail,
  FacultyAssignment,
} from "#types/amis.js";

const {
  div,
  h1,
  button,
  span,
  label,
  select,
  option,
  input,
  table,
  thead,
  tbody,
  tr,
  th,
  td,
} = van.tags;

const colorHash = new ColorHash({
  lightness: [0.38, 0.42, 0.46],
  saturation: [0.65, 0.75, 0.85],
});

/**
 * Generates a deterministic hex color for a given course code.
 *
 * @param str - The course code or identifier string.
 * @returns An object containing the generated hex color string.
 */
function generateCourseColor(str: string) {
  return {
    hex: colorHash.hex(str),
  };
}

/**
 * Collects and deduplicates available academic terms from defaults, cached student
 * terms, active term, enlistments, and faculty class storage, sorted descending by term ID.
 *
 * @returns Array of term metadata objects.
 */
function getAvailableTerms() {
  const termsMap = new Map();

  // 1. Add terms from DEFAULT_ACADEMIC_TERMS
  for (const [tId, tInfo] of Object.entries(DEFAULT_ACADEMIC_TERMS)) {
    termsMap.set(String(tId), {
      term_id: String(tId),
      label: `${tInfo.ay} – ${tInfo.term}`,
      ay: tInfo.ay,
      term: tInfo.term,
    });
  }

  // 2. Add terms from STUDENT_TERMS if loaded
  const studentTerms = getValSilent(StorageKeys.STUDENT_TERMS);
  if (studentTerms && Array.isArray(studentTerms.terms)) {
    for (const st of studentTerms.terms) {
      const idStr = String(st.term_id || st.id);
      if (idStr && !termsMap.has(idStr)) {
        termsMap.set(idStr, {
          term_id: idStr,
          label: `${st.ay || ""} – ${st.term || ""}`.trim() || `Term ${idStr}`,
          ay: st.ay,
          term: st.term,
        });
      }
    }
  }

  // 3. Add active term if available
  const activeTermData = getValSilent(StorageKeys.GET_ACTIVE_TERM);
  if (activeTermData?.active_term?.term_id) {
    const at = activeTermData.active_term;
    const idStr = String(at.term_id);
    if (!termsMap.has(idStr)) {
      termsMap.set(idStr, {
        term_id: idStr,
        label: `${at.ay || ""} – ${at.term || ""}`.trim() || `Term ${idStr}`,
        ay: at.ay,
        term: at.term,
      });
    }
  }

  // 4. Add term from current ENLISTED_CLASSES if present
  const rawEnlistment = getValSilent(StorageKeys.ENLISTED_CLASSES);
  const parentList = rawEnlistment?.enlistments;
  if (parentList && parentList.length > 0 && parentList[0].term_id) {
    const idStr = String(parentList[0].term_id);
    if (!termsMap.has(idStr)) {
      termsMap.set(idStr, {
        term_id: idStr,
        label: `Term ${idStr}`,
        ay: "",
        term: "",
      });
    }
  }

  // 5. Add terms from facultyClasses keys or faculty URLs
  const allEntries = getAllEntries();
  for (const entry of allEntries) {
    const key = entry.key || entry.rawKey;
    if (key && key.startsWith(`${StorageKeys.FACULTY_CLASSES}_`)) {
      const idStr = key.replace(`${StorageKeys.FACULTY_CLASSES}_`, "");
      if (idStr && !termsMap.has(idStr)) {
        termsMap.set(idStr, {
          term_id: idStr,
          label: `Term ${idStr}`,
          ay: "",
          term: "",
        });
      }
    }
  }

  // Sort terms descending by term_id
  return Array.from(termsMap.values()).sort(function (a, b) {
    return Number(b.term_id) - Number(a.term_id);
  });
}

/**
 * Converts a faculty class item into the StudentEnlistmentClass shape used by the timetable.
 *
 * @param fc - The raw faculty class item.
 * @returns Normalized StudentEnlistmentClass object.
 */
function normalizeFacultyClass(fc: FacultyClassItem): StudentEnlistmentClass {
  return {
    id: fc.class_id,
    class_id: fc.class_id,
    class: {
      id: fc.class_id,
      course_id: fc.course_id,
      term_id: fc.class_term_id,
      type: fc.classes_type || "LEC",
      credit: fc.credit,
      section: fc.section,
      facility_id: fc.facility_id || "TBA",
      start_time: fc.start_time || "",
      end_time: fc.end_time || "",
      date: fc.class_date || "",
      mon: Boolean(fc.mon),
      tue: Boolean(fc.tue),
      wed: Boolean(fc.wed),
      thu: Boolean(fc.thu),
      fri: Boolean(fc.fri),
      sat: Boolean(fc.sat),
      class_dates: [],
      course: {
        id: fc.course_id,
        course_code: fc.course_code || "",
        course_code_title: fc.course_code || "",
        title: fc.course_code || "",
        units: fc.credit,
      },
      faculties: [],
    },
  };
}

/**
 * Retrieves and normalizes cached faculty classes for a specific academic term.
 *
 * @param termId - The academic term identifier.
 * @returns Normalized list of faculty classes for the term.
 */
function getFacultyClassesForTerm(
  termId: number | string
): StudentEnlistmentClass[] {
  const raw = getValSilent(`${StorageKeys.FACULTY_CLASSES}_${termId}`);
  let classList: FacultyClassItem[] = [];
  if (Array.isArray(raw?.classes)) {
    classList = raw.classes;
  } else if (Array.isArray(raw?.classes?.data)) {
    classList = raw.classes.data;
  }
  return classList.map(normalizeFacultyClass);
}

/**
 * Looks up the student's enlistment record for a given term across cached storage keys.
 *
 * @param termId - The academic term identifier.
 * @returns The matching StudentEnlistment, or null if not found.
 */
function getEnlistmentForTerm(
  termId: number | string
): StudentEnlistment | null {
  // 1. Try term-specific ENLISTED_CLASSES storage key
  let data = getValSilent(`${StorageKeys.ENLISTED_CLASSES}_${termId}`);
  if (data && data.enlistments && data.enlistments.length > 0) {
    return data.enlistments[0];
  }

  // 2. Try generic ENLISTED_CLASSES if it matches termId
  let genericClasses = getValSilent(StorageKeys.ENLISTED_CLASSES);
  if (
    genericClasses &&
    genericClasses.enlistments &&
    genericClasses.enlistments.length > 0
  ) {
    let match = genericClasses.enlistments.find(function (
      e: StudentEnlistment
    ) {
      return String(e.term_id) === String(termId);
    });
    if (match) {
      return match;
    }
  }

  // 3. Try ENLISTMENT_INFO keys
  let genericInfo =
    getValSilent(StorageKeys.ENLISTMENT_INFO_V3) ||
    getValSilent(StorageKeys.ENLISTMENT_INFO_V2) ||
    getValSilent(StorageKeys.ENLISTMENT_INFO_V1);
  if (
    genericInfo &&
    genericInfo.enlistments &&
    genericInfo.enlistments.length > 0
  ) {
    let match = genericInfo.enlistments.find(function (e: StudentEnlistment) {
      return String(e.term_id) === String(termId);
    });
    if (match) {
      return match;
    }
  }

  // 4. Search persisted URL keys in storage for this term_id
  const allEntries = getAllEntries();
  for (const entry of allEntries) {
    let key = entry.key || entry.rawKey;
    if (
      key &&
      key.includes("/api/students/enlistments") &&
      key.includes(`term_id=${termId}`) &&
      key.includes("enlistedClasses=true")
    ) {
      try {
        let parsed =
          typeof entry.value === "string"
            ? JSON.parse(entry.value)
            : entry.value;
        if (parsed && parsed.enlistments && parsed.enlistments.length > 0) {
          return parsed.enlistments[0];
        }
      } catch (e) {
        // ignore
      }
    }
  }

  return null;
}

/**
 * Renders the calendar page contents (controls, export menu, weekly timetable, and class table)
 * into the given container element.
 *
 * @param container - The DOM container element to populate.
 */
export function renderCalendarContent(container: HTMLElement) {
  container.replaceChildren();

  const availableTerms = getAvailableTerms();
  const defaultTermId = String(
    getValSilent(StorageKeys.GET_ACTIVE_TERM)?.active_term?.term_id ||
      availableTerms[0]?.term_id ||
      "1252"
  );

  let rawSelected = getValSilent("calendar_selected_term");
  let selectedTermId =
    rawSelected !== null &&
    rawSelected !== undefined &&
    String(rawSelected).trim() !== ""
      ? String(rawSelected)
      : defaultTermId;
  if (
    !availableTerms.some(function (t) {
      return String(t.term_id) === String(selectedTermId);
    })
  ) {
    selectedTermId = defaultTermId;
  }

  const rawFilter = getValSilent("calendar_schedule_filter");
  const scheduleFilter =
    rawFilter === "student" || rawFilter === "faculty" ? rawFilter : "all";

  const enlistmentData = getEnlistmentForTerm(selectedTermId);
  const studentClasses = enlistmentData?.student_enlistment_classes || [];
  const facultyClasses = getFacultyClassesForTerm(selectedTermId);

  // Merge student enlisted classes and faculty classes based on active filter, avoiding duplicates by class id
  const seenClassIds = new Set<string>();
  const classes: StudentEnlistmentClass[] = [];

  if (scheduleFilter === "all" || scheduleFilter === "student") {
    for (const item of studentClasses) {
      const cid = item?.class?.id;
      if (cid) {
        seenClassIds.add(String(cid));
      }
      classes.push(item);
    }
  }

  if (scheduleFilter === "all" || scheduleFilter === "faculty") {
    for (const item of facultyClasses) {
      const cid = item?.class?.id;
      if (!cid || !seenClassIds.has(String(cid))) {
        if (cid) {
          seenClassIds.add(String(cid));
        }
        classes.push(item);
      }
    }
  }

  let termDates = getCachedTermDates(selectedTermId);

  const dropdownTrigger = button(
    { id: "damis-cal-export-trigger", class: "damis-btn damis-btn-primary" },
    Icon({ icon: "mdi:download", width: "16", height: "16" }),
    span("Export"),
    Icon({ icon: "mdi:chevron-down", width: "16", height: "16" })
  );

  const downloadPngBtn = button(
    { id: "damis-download-png-btn", class: "damis-dropdown-item" },
    Icon({ icon: "mdi:image", width: "16", height: "16" }),
    span("Download PNG")
  );

  const downloadIcalBtn = button(
    { id: "damis-download-ical-btn", class: "damis-dropdown-item" },
    Icon({ icon: "mdi:calendar", width: "16", height: "16" }),
    span("Download iCal (.ics)")
  );

  const addToGcalBtn = button(
    { id: "damis-export-gcal-btn", class: "damis-dropdown-item" },
    Icon({ icon: "mdi:calendar-plus", width: "16", height: "16" }),
    span("Add to Google Calendar")
  );

  const printCalBtn = button(
    { id: "damis-print-cal-btn", class: "damis-dropdown-item" },
    Icon({ icon: "mdi:printer", width: "16", height: "16" }),
    span("Print")
  );

  const dropdownMenu = div(
    { class: "damis-dropdown-menu", id: "damis-cal-export-menu" },
    downloadPngBtn,
    downloadIcalBtn,
    addToGcalBtn,
    printCalBtn
  );

  const headerWrapper = div(
    { class: "damis-page-header", style: "margin-bottom: 1.5rem;" },
    div(h1({ class: "damis-page-title" }, "Calendar")),
    div(
      { class: "damis-dropdown", id: "damis-cal-export-dropdown" },
      dropdownTrigger,
      dropdownMenu
    )
  );
  container.appendChild(headerWrapper);

  const termOptionNodes = availableTerms.map(function (t) {
    const optProps: Record<string, any> = { value: String(t.term_id) };
    if (String(t.term_id) === String(selectedTermId)) {
      optProps.selected = "selected";
    }
    return option(optProps, t.label);
  });

  const termSelect = select(
    { id: "damis-term-switcher", class: "damis-cal-select" },
    ...termOptionNodes
  );

  const filterOptions = [
    { value: "all", label: "All" },
    { value: "student", label: "Student schedule" },
    { value: "faculty", label: "Faculty schedule" },
  ];
  const filterSelect = select(
    { id: "damis-schedule-filter", class: "damis-cal-select" },
    ...filterOptions.map(function (opt) {
      const optProps: Record<string, any> = { value: opt.value };
      if (opt.value === scheduleFilter) {
        optProps.selected = "selected";
      }
      return option(optProps, opt.label);
    })
  );

  const startInput = input({
    type: "date",
    id: "damis-term-start",
    value: termDates.startDate || "",
    class: "damis-cal-date-input",
  });

  const endInput = input({
    type: "date",
    id: "damis-term-end",
    value: termDates.endDate || "",
    class: "damis-cal-date-input",
  });

  const saveDatesBtn = button(
    { id: "damis-save-term-dates-btn", class: "damis-cal-btn-save" },
    "Save"
  );

  const controlsBar = div(
    { class: "damis-cal-controls" },
    div(
      { class: "damis-cal-term-group" },
      div(
        { style: "display: flex; align-items: center; gap: 0.375rem;" },
        label(
          { for: "damis-term-switcher", class: "damis-cal-label" },
          "Term:"
        ),
        termSelect
      ),
      div(
        { style: "display: flex; align-items: center; gap: 0.375rem;" },
        label(
          { for: "damis-schedule-filter", class: "damis-cal-label" },
          "Show:"
        ),
        filterSelect
      )
    ),
    div(
      { class: "damis-cal-dates-group" },
      div(
        { style: "display: flex; align-items: center; gap: 0.375rem;" },
        label(
          { for: "damis-term-start", class: "damis-cal-label-sub" },
          "Start:"
        ),
        startInput
      ),
      div(
        { style: "display: flex; align-items: center; gap: 0.375rem;" },
        label({ for: "damis-term-end", class: "damis-cal-label-sub" }, "End:"),
        endInput
      ),
      saveDatesBtn
    )
  );
  container.appendChild(controlsBar);

  // Term Switcher Change Event
  termSelect.addEventListener("change", function () {
    setVal("calendar_selected_term", termSelect.value);
    renderCalendarContent(container);
  });

  // Schedule Filter Change Event
  filterSelect.addEventListener("change", function () {
    setVal("calendar_schedule_filter", filterSelect.value);
    renderCalendarContent(container);
  });

  // Save Term Dates event
  saveDatesBtn.addEventListener("click", function () {
    setCachedTermDates(selectedTermId, startInput.value, endInput.value);
    termDates = { startDate: startInput.value, endDate: endInput.value };
    saveDatesBtn.innerText = "Saved ✓";
    setTimeout(function () {
      saveDatesBtn.innerText = "Save";
    }, 1500);
  });

  // Dropdown Toggle and outside click handling
  dropdownTrigger.addEventListener("click", function (e: MouseEvent) {
    e.stopPropagation();
    dropdownMenu.classList.toggle("damis-dropdown-open");
  });

  const closeDropdown = function (e: MouseEvent) {
    if (
      !dropdownMenu.contains(e.target as Node) &&
      e.target !== dropdownTrigger
    ) {
      dropdownMenu.classList.remove("damis-dropdown-open");
    }
  };
  document.addEventListener("click", closeDropdown);

  // Download PNG event
  downloadPngBtn.addEventListener("click", async function () {
    dropdownMenu.classList.remove("damis-dropdown-open");
    if (!classes || classes.length === 0) {
      await showAlert(
        "No enlisted classes found for this term to export.",
        "Warning"
      );
      return;
    }
    const timetableElement = container.querySelector<HTMLElement>(
      ".damis-cal-timetable-card"
    );
    const termInfo = availableTerms.find((t) => t.term_id === selectedTermId);
    const termLabel = termInfo ? termInfo.label : `Term ${selectedTermId}`;
    await exportCalendarAsPng({
      timetableElement,
      termLabel,
    });
  });

  // Print event
  printCalBtn.addEventListener("click", async function () {
    dropdownMenu.classList.remove("damis-dropdown-open");
    if (!classes || classes.length === 0) {
      await showAlert(
        "No enlisted classes found for this term to export.",
        "Warning"
      );
      return;
    }
    const termInfo = availableTerms.find((t) => t.term_id === selectedTermId);
    const termLabel = termInfo ? termInfo.label : `Term ${selectedTermId}`;
    printCalendar(classes, termLabel);
  });

  // Add to Google Calendar event
  addToGcalBtn.addEventListener("click", async function () {
    dropdownMenu.classList.remove("damis-dropdown-open");
    if (!classes || classes.length === 0) {
      await showAlert(
        "No enlisted classes found for this term to export.",
        "Warning"
      );
      return;
    }
    const currentDates = {
      startDate: startInput.value || termDates.startDate,
      endDate: endInput.value || termDates.endDate,
    };
    const termInfo = availableTerms.find((t) => t.term_id === selectedTermId);
    const termLabel = termInfo ? termInfo.label : `Term ${selectedTermId}`;
    openAddToGoogleCalendar({
      classes,
      customTermDates: currentDates,
      termLabel,
    });
  });

  // Download iCal event
  downloadIcalBtn.addEventListener("click", async function () {
    dropdownMenu.classList.remove("damis-dropdown-open");
    if (!classes || classes.length === 0) {
      await showAlert(
        "No enlisted classes found for this term to export.",
        "Warning"
      );
      return;
    }
    const currentDates = {
      startDate: startInput.value || termDates.startDate,
      endDate: endInput.value || termDates.endDate,
    };
    const icsContent = await createCalendarFrom(classes, currentDates);
    if (!icsContent) {
      return;
    }
    const filename = `schedule-${selectedTermId}.ics`;
    const blob = new Blob([icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const downloadHref = document.createElement("a");
    downloadHref.href = URL.createObjectURL(blob);
    downloadHref.download = filename;
    document.body.appendChild(downloadHref);
    downloadHref.click();
    document.body.removeChild(downloadHref);
  });

  if (!classes || classes.length === 0) {
    container.appendChild(
      renderEmptyState({
        icon: "lucide:calendar-x",
        title: "No classes found for this term.",
        subtitle:
          "Classes will appear once you've loaded this term in the Enlistment or Classes module.",
      })
    );
    return;
  }

  // 3. Process Class Slots for Timetable and List
  const parsedSlots = [];
  const colorMap = new Map();

  for (const item of classes) {
    const thisClass = item["class"];
    if (!thisClass) {
      continue;
    }
    const course = thisClass["course"];
    const courseCode = course?.["course_code"] || "Class";
    if (!colorMap.has(courseCode)) {
      colorMap.set(courseCode, generateCourseColor(courseCode));
    }
    const color = colorMap.get(courseCode);

    const components = [];
    if (thisClass["parent"]) {
      components.push({ comp: thisClass["parent"], isParent: true });
      components.push({ comp: thisClass, isParent: false });
    } else {
      components.push({ comp: thisClass, isParent: false });
    }

    for (const compObj of components) {
      const comp = compObj.comp;
      const isParent = compObj.isParent;
      const section = comp["section"] || "";
      const type = comp["type"] || (isParent ? "LEC" : "LAB");
      const room = comp["facility_id"] || "TBA";
      const faculties = thisClass["faculties"] || [];
      let facultyName = "TBA";
      const facultyObj = faculties.find(function (f: FacultyAssignment) {
        return f["type"] === (isParent ? "Secondary" : "Primary");
      });
      if (facultyObj && facultyObj.faculty && facultyObj.faculty.user) {
        facultyName = `${facultyObj.faculty.user.last_name}, ${facultyObj.faculty.user.first_name}`;
      }

      const useClassDates =
        comp["start_time"] === "" && comp["end_time"] === "";
      const classDates = comp["class_dates"] ? comp["class_dates"][0] : null;

      const startTime = useClassDates
        ? classDates?.["start_time"]
        : comp["start_time"];
      const endTime = useClassDates
        ? classDates?.["end_time"]
        : comp["end_time"];

      if (startTime && endTime) {
        for (const day of dayKeys) {
          const matched = useClassDates
            ? classDates && classDates[day] === true
            : comp[day] === true;
          if (matched) {
            const startMin = parseTimeToMinutes(startTime);
            const endMin = parseTimeToMinutes(endTime);
            if (startMin !== null && endMin !== null) {
              parsedSlots.push({
                courseCode,
                courseTitle:
                  course?.["course_code_title"] || course?.["title"] || "",
                section,
                type,
                room,
                facultyName,
                day,
                startTime,
                endTime,
                startMin,
                endMin,
                color,
              });
            }
          }
        }
      }
    }
  }

  // 4. Timetable Weekly View
  const START_HOUR = 7;
  const END_HOUR = 19;
  const TOTAL_HOURS = END_HOUR - START_HOUR;
  const ROW_HEIGHT = 64;
  const GRID_HEIGHT = TOTAL_HOURS * ROW_HEIGHT;

  const dayColNodes = [];
  for (const day of dayKeys) {
    const daySlots = parsedSlots.filter(function (s) {
      return s.day === day;
    });

    const slotCardNodes = [];
    for (const slot of daySlots) {
      const topOffset = ((slot.startMin - START_HOUR * 60) / 60) * ROW_HEIGHT;
      const slotHeight = Math.max(
        ((slot.endMin - slot.startMin) / 60) * ROW_HEIGHT - 3,
        28
      );
      const style = `top: ${topOffset}px; height: ${slotHeight}px; background-color: ${slot.color.hex};`;

      slotCardNodes.push(
        div(
          { class: "damis-cal-event-card", style: style },
          div(
            { class: "damis-cal-event-title" },
            `${slot.courseCode} - ${slot.section} (${slot.type})`
          ),
          div(
            { class: "damis-cal-event-time" },
            `${slot.startTime} – ${slot.endTime}`
          ),
          div({ class: "damis-cal-event-meta" }, slot.room)
        )
      );
    }

    const gridLines = [];
    for (let i = 0; i < TOTAL_HOURS; i++) {
      gridLines.push(
        div({
          class: "damis-cal-half-hour-line",
          style: `top: ${i * ROW_HEIGHT + ROW_HEIGHT / 2}px;`,
        }),
        div({
          class: "damis-cal-hour-line",
          style: `top: ${i * ROW_HEIGHT}px;`,
        })
      );
    }

    dayColNodes.push(
      div(
        { class: "damis-cal-day-col" },
        div(
          { class: "damis-cal-day-header" },
          (DAY_NAMES as Record<string, string>)[day]
        ),
        div(
          { class: "damis-cal-day-body", style: `height: ${GRID_HEIGHT}px;` },
          ...gridLines,
          ...slotCardNodes
        )
      )
    );
  }

  const timeSidebarNodes = [];
  for (let h = START_HOUR; h < END_HOUR; h++) {
    // Half-hour mark for current hour (e.g. 7:30 AM, 8:30 AM)
    const halfTopPos = (h - START_HOUR) * ROW_HEIGHT + ROW_HEIGHT / 2;
    const displayHalf =
      h > 12 ? `${h - 12}:30` : h === 12 ? "12:30" : `${h}:30`;
    timeSidebarNodes.push(
      div({
        class: "damis-cal-time-tick-half",
        style: `top: ${halfTopPos}px;`,
      }),
      div(
        { class: "damis-cal-time-slot-half", style: `top: ${halfTopPos}px;` },
        displayHalf
      )
    );

    // Full hour mark for next hour if not first / last (e.g. 8 AM ... 6 PM)
    if (h + 1 < END_HOUR) {
      const nextH = h + 1;
      const fullTopPos = (nextH - START_HOUR) * ROW_HEIGHT;
      const displayFull =
        nextH > 12
          ? `${nextH - 12} PM`
          : nextH === 12
            ? "12 PM"
            : `${nextH} AM`;
      timeSidebarNodes.push(
        div({
          class: "damis-cal-time-tick",
          style: `top: ${fullTopPos - 1}px;`,
        }),
        div(
          { class: "damis-cal-time-slot", style: `top: ${fullTopPos}px;` },
          displayFull
        )
      );
    }
  }

  const showHalfHour = Boolean(getValSilent("calendar_show_half_hour"));
  const timetableCardClass = showHalfHour
    ? "damis-cal-timetable-card"
    : "damis-cal-timetable-card damis-hide-half-hour";

  const timetableCard = div(
    { class: timetableCardClass },
    div(
      { class: "damis-cal-timetable-scroll" },
      div(
        { class: "damis-cal-timetable-wrapper" },
        div(
          { class: "damis-cal-time-sidebar" },
          div({ class: "damis-cal-time-header" }),
          div(
            { style: `position: relative; height: ${GRID_HEIGHT}px;` },
            ...timeSidebarNodes
          )
        ),
        div({ class: "damis-cal-days-container" }, ...dayColNodes)
      )
    )
  );
  container.appendChild(timetableCard);

  // Options Bar (Toggle Half-Hour Intervals)
  const halfHourCheckbox = input({
    type: "checkbox",
    id: "damis-toggle-half-hour",
    checked: showHalfHour,
    onchange: function () {
      const isChecked = halfHourCheckbox.checked;
      setVal("calendar_show_half_hour", isChecked);
      if (isChecked) {
        timetableCard.classList.remove("damis-hide-half-hour");
      } else {
        timetableCard.classList.add("damis-hide-half-hour");
      }
    },
  });

  const optionsBar = div(
    { class: "damis-cal-options-bar" },
    label(
      { class: "damis-cal-checkbox-label" },
      halfHourCheckbox,
      span("Show half-hour intervals")
    )
  );
  container.appendChild(optionsBar);

  // 5. Detailed Enlisted Classes List Breakdown
  const listRowNodes: HTMLElement[] = [];
  for (const item of classes) {
    const thisClass = item["class"];
    if (!thisClass) {
      continue;
    }
    const course = thisClass["course"];
    const courseCode = course?.["course_code"] || "Class";
    const color = colorMap.get(courseCode) || generateCourseColor(courseCode);

    const components = [];
    if (thisClass["parent"]) {
      components.push({ comp: thisClass["parent"], isParent: true });
      components.push({ comp: thisClass, isParent: false });
    } else {
      components.push({ comp: thisClass, isParent: false });
    }

    const units = getCourseUnits(item, "-");
    let rawTitle =
      course?.["course_code_title"] ||
      course?.["title"] ||
      course?.["description"] ||
      "-";
    let cleanTitle = rawTitle;
    if (courseCode && cleanTitle.startsWith(courseCode)) {
      cleanTitle = cleanTitle
        .slice(courseCode.length)
        .replace(/^[\s\-–—:]+/, "")
        .trim();
    }
    cleanTitle = cleanTitle.replace(/^\(GE\)\.?\s*/i, "").trim() || rawTitle;
    const courseTitle = cleanTitle;

    components.forEach(function (itemObj, index) {
      const comp = itemObj.comp;
      const isParent = itemObj.isParent;
      const isFirst = index === 0;
      const section = comp["section"] || "";
      const type = comp["type"] || (isParent ? "LEC" : "LAB");
      const room = comp["facility_id"] || "TBA";

      const faculties = thisClass["faculties"] || [];
      let facultyName = "TBA";
      const facultyObj = faculties.find(function (f: FacultyAssignment) {
        return f["type"] === (isParent ? "Secondary" : "Primary");
      });
      if (facultyObj && facultyObj.faculty && facultyObj.faculty.user) {
        facultyName = `${facultyObj.faculty.user.last_name}, ${facultyObj.faculty.user.first_name}`;
      }

      const useClassDates =
        comp["start_time"] === "" && comp["end_time"] === "";
      const classDates = comp["class_dates"] ? comp["class_dates"][0] : null;

      const startTime = useClassDates
        ? classDates?.["start_time"]
        : comp["start_time"];
      const endTime = useClassDates
        ? classDates?.["end_time"]
        : comp["end_time"];

      const days = [];
      for (const [key, value] of Object.entries(DAY_NAMES)) {
        const matched = useClassDates
          ? classDates && classDates[key] === true
          : comp[key] === true;
        if (matched) {
          days.push(value);
        }
      }
      const scheduleStr =
        days.length > 0 && startTime && endTime
          ? `${days.join(", ")} ${startTime} – ${endTime}`
          : "TBA";

      const trProps: Record<string, any> = {};
      if (index === components.length - 1) {
        trProps.class = "damis-row-border-strong";
      }

      const courseCell = td(
        { style: "font-weight: 700; white-space: nowrap; width: 1%;" },
        isFirst
          ? div(
              {
                style:
                  "display: flex; align-items: center; gap: 0.5rem; white-space: nowrap;",
              },
              span({
                class: "damis-cal-course-badge",
                style: `background-color: ${color.hex};`,
              }),
              span(courseCode)
            )
          : ""
      );

      listRowNodes.push(
        tr(
          trProps,
          courseCell,
          td(isFirst ? courseTitle : ""),
          td({ style: "font-weight: 600;" }, section),
          td({ style: "font-weight: 500;" }, type),
          td({ style: "text-align: center;" }, isFirst ? String(units) : ""),
          td({ style: "font-weight: 500; white-space: nowrap;" }, scheduleStr),
          td({ style: "white-space: nowrap;" }, room),
          td(facultyName)
        )
      );
    });
  }

  const listCard = div(
    { class: "damis-card" },
    div(
      { class: "damis-table-scroll" },
      table(
        { class: "damis-table" },
        thead(
          tr(
            th({ style: "width: 1%; white-space: nowrap;" }, "Course"),
            th("Title"),
            th("Section"),
            th("Type"),
            th({ style: "text-align: center;" }, "Units"),
            th({ style: "white-space: nowrap;" }, "Schedule"),
            th({ style: "white-space: nowrap;" }, "Room"),
            th("Faculty")
          )
        ),
        tbody(...listRowNodes)
      )
    )
  );
  container.appendChild(listCard);
}

import { registerCustomPage } from "#core/router.js";

/**
 * Ensures the calendar page wrapper exists and renders the calendar content inside it.
 *
 * @param pageEl - The root page element provided by the custom page router.
 */
function renderCalendarPage(pageEl: HTMLElement) {
  let contentContainer = pageEl.querySelector<HTMLElement>(
    "#damis-calendar-content"
  );
  if (!contentContainer) {
    contentContainer = van.tags.div({
      class: "damis-page-container",
      id: "damis-calendar-content",
    }) as HTMLElement;
    pageEl.replaceChildren(
      van.tags.div({ class: "damis-page-wrapper" }, contentContainer)
    );
  }
  if (contentContainer) {
    renderCalendarContent(contentContainer);
  }
}

registerCustomPage({
  hash: "#/student/calendar",
  pageId: "damis-calendar-page",
  sidebarId: "damis-sidebar-calendar",
  linkId: "damis-calendar-link",
  title: "Calendar",
  icon: "mdi:calendar",
  render: renderCalendarPage,
});
