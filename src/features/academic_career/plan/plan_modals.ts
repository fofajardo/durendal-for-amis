/**
 * @file Modal dialogs for setting planned grades and assigning planned courses
 * to elective/placeholder slots in Plan Mode.
 */

import { getValSilent, setVal, removeVal } from "#core/globals.js";
import { cleanCourseTitle } from "#core/course_utils.js";
import { openModal } from "#core/modals.js";
import {
  getPlannedGradeBaseKey,
  getPlannedNonGpaBaseKey,
  getPlannedUnitsBaseKey,
} from "./plan_storage.js";
import van from "vanjs-core";
import type {
  CourseCatalogItem,
  Curriculum,
  StudentGradeTerm,
} from "#types/plan.js";

const { div, label, select, option, button, input, span } = van.tags;

export interface GroupCourseOption {
  courseId: string | number;
  code: string;
  title: string;
  units?: number;
  isNonGpa?: boolean;
}

export interface OpenGradeModalOptions {
  year?: string | number | null;
  sem?: string | number | null;
  type?: string | null;
  index?: string | number | null;
  courseId?: string | number | null;
  currentGrade?: string;
  defaultUnits?: string | number | null;
  isNonGpa?: boolean;
  groupCourses?: GroupCourseOption[];
  selectedCurriculum?: Curriculum | null;
  onSave?: (grade?: string) => void;
}

/**
 * Opens a modal allowing the user to assign or clear a simulated planned grade
 * for a specific course or placeholder slot.
 *
 * @param options - Modal configuration including slot/course coordinates, current grade, and save callback.
 */
export function openGradeModal({
  year,
  sem,
  type,
  index,
  courseId,
  currentGrade,
  defaultUnits,
  isNonGpa,
  groupCourses,
  selectedCurriculum,
  onSave,
}: OpenGradeModalOptions) {
  const gradeOptions = [
    { value: "", label: "None (Exclude from GPA)" },
    { value: "1.0", label: "1.00 - Excellent" },
    { value: "1.25", label: "1.25" },
    { value: "1.5", label: "1.50 - Very Good" },
    { value: "1.75", label: "1.75" },
    { value: "2.0", label: "2.00 - Good" },
    { value: "2.25", label: "2.25" },
    { value: "2.5", label: "2.50 - Satisfactory" },
    { value: "2.75", label: "2.75" },
    { value: "3.0", label: "3.00 - Pass" },
    { value: "S", label: "S - Satisfactory" },
    { value: "U", label: "U - Unsatisfactory" },
    { value: "DRP", label: "DRP - Dropped" },
    { value: "5.0", label: "5.00 - Fail" },
  ];

  const selectNode = select(
    {
      id: "damis-grade-modal-select",
      class: "damis-form-control",
    },
    ...gradeOptions.map((opt) => {
      const props: Record<string, any> = { value: opt.value };
      if (currentGrade === opt.value) {
        props.selected = "selected";
      }
      return option(props, opt.label);
    })
  );

  let curriculumId = selectedCurriculum?.curriculum_id || 0;
  let hasGroupOptions = Boolean(groupCourses && groupCourses.length > 1);
  let activeCourseId =
    courseId || (hasGroupOptions ? groupCourses![0].courseId : courseId);

  let courseSelectNode: HTMLSelectElement | null = null;
  if (hasGroupOptions) {
    courseSelectNode = select(
      {
        id: "damis-grade-modal-course",
        class: "damis-form-control",
      },
      ...groupCourses!.map((opt) => {
        const props: Record<string, string> = {
          value: String(opt.courseId),
        };
        if (String(activeCourseId) === String(opt.courseId)) {
          props.selected = "selected";
        }
        let labelText = opt.title ? `${opt.code} - ${opt.title}` : opt.code;
        return option(props, labelText);
      })
    ) as HTMLSelectElement;
  }

  let unitsKey = getPlannedUnitsBaseKey(
    curriculumId,
    activeCourseId,
    year,
    sem,
    type,
    index
  );
  let savedUnits = getValSilent(unitsKey);
  let unitsPlaceholder =
    defaultUnits != null && String(defaultUnits) !== ""
      ? `${defaultUnits}`
      : "N/A";

  const unitsInput = input({
    type: "number",
    id: "damis-grade-modal-units",
    class: "damis-form-control",
    step: "0.5",
    min: "0",
    placeholder: unitsPlaceholder,
    value: savedUnits != null ? String(savedUnits) : "",
  }) as HTMLInputElement;

  let nonGpaKey = getPlannedNonGpaBaseKey(
    curriculumId,
    activeCourseId,
    year,
    sem,
    type,
    index
  );
  let savedNonGpa = getValSilent(nonGpaKey);
  let initialNonGpa =
    typeof savedNonGpa === "boolean" ? savedNonGpa : Boolean(isNonGpa);

  const nonGpaCheckbox = input({
    type: "checkbox",
    id: "damis-grade-modal-nongpa",
    class: "damis-plan-checkbox",
    checked: initialNonGpa,
  }) as HTMLInputElement;

  const modalFields = [];
  if (courseSelectNode) {
    modalFields.push(
      div(
        label(
          {
            class: "damis-form-label",
            for: "damis-grade-modal-course",
          },
          "Select Course"
        ),
        courseSelectNode
      )
    );
  }
  modalFields.push(
    div(
      label(
        {
          class: "damis-form-label",
        },
        "Select Grade Value"
      ),
      selectNode
    ),
    div(
      label(
        {
          class: "damis-form-label",
          for: "damis-grade-modal-units",
        },
        "Units Override (optional)"
      ),
      unitsInput
    ),
    label(
      { class: "damis-plan-tool-label" },
      nonGpaCheckbox,
      "This is a non-GPA course"
    )
  );

  const bodyNode = div({ class: "damis-modal-fields" }, ...modalFields);

  const cancelBtn = button(
    {
      class: "damis-btn damis-btn-secondary",
      id: "damis-grade-modal-cancel-btn",
    },
    "Cancel"
  );

  const saveBtn = button(
    {
      class: "damis-btn damis-btn-primary",
      id: "damis-grade-modal-save-btn",
    },
    "Save"
  );

  const footerNode = div({ class: "damis-modal-actions" }, cancelBtn, saveBtn);

  openModal({
    title: "Set Planned Grade",
    maxWidth: "24rem",
    body: bodyNode,
    footer: footerNode,
    onMount: ({ dialog, close }) => {
      cancelBtn.addEventListener("click", close);

      if (courseSelectNode && groupCourses) {
        courseSelectNode.addEventListener("change", function () {
          let chosenId = courseSelectNode!.value;
          let chosenOpt = groupCourses.find(
            (o) => String(o.courseId) === String(chosenId)
          );
          let uKey = getPlannedUnitsBaseKey(
            curriculumId,
            chosenId,
            year,
            sem,
            type,
            index
          );
          let uVal = getValSilent(uKey);
          unitsInput.value = uVal != null ? String(uVal) : "";
          unitsInput.placeholder =
            chosenOpt?.units != null ? `${chosenOpt.units}` : "N/A";
          let ngKey = getPlannedNonGpaBaseKey(
            curriculumId,
            chosenId,
            year,
            sem,
            type,
            index
          );
          let ngVal = getValSilent(ngKey);
          nonGpaCheckbox.checked =
            typeof ngVal === "boolean" ? ngVal : Boolean(chosenOpt?.isNonGpa);
        });
      }

      saveBtn.addEventListener("click", function () {
        let gradeVal = selectNode.value;
        let selectedCourseId = courseSelectNode
          ? courseSelectNode.value
          : activeCourseId;

        if (hasGroupOptions && groupCourses) {
          for (const opt of groupCourses) {
            if (String(opt.courseId) !== String(selectedCourseId)) {
              removeVal(
                getPlannedGradeBaseKey(
                  curriculumId,
                  opt.courseId,
                  year,
                  sem,
                  type,
                  index
                )
              );
              removeVal(
                getPlannedUnitsBaseKey(
                  curriculumId,
                  opt.courseId,
                  year,
                  sem,
                  type,
                  index
                )
              );
              removeVal(
                getPlannedNonGpaBaseKey(
                  curriculumId,
                  opt.courseId,
                  year,
                  sem,
                  type,
                  index
                )
              );
            }
          }
        }

        let gradeKey = getPlannedGradeBaseKey(
          curriculumId,
          selectedCourseId,
          year,
          sem,
          type,
          index
        );
        let targetUnitsKey = getPlannedUnitsBaseKey(
          curriculumId,
          selectedCourseId,
          year,
          sem,
          type,
          index
        );
        let targetNonGpaKey = getPlannedNonGpaBaseKey(
          curriculumId,
          selectedCourseId,
          year,
          sem,
          type,
          index
        );
        if (gradeVal) {
          setVal(gradeKey, gradeVal);
        } else {
          removeVal(gradeKey);
        }
        let rawUnits = unitsInput.value.trim();
        let parsedUnits = parseFloat(rawUnits);
        if (rawUnits !== "" && !isNaN(parsedUnits) && parsedUnits >= 0) {
          setVal(targetUnitsKey, parsedUnits);
        } else {
          removeVal(targetUnitsKey);
        }
        setVal(targetNonGpaKey, nonGpaCheckbox.checked);
        if (onSave) {
          onSave();
        }
        close();
      });
    },
  });
}

export interface OpenPlanModalOptions {
  year: string | number;
  sem: string | number;
  type: string;
  index: string | number;
  currentPlanned?: string | null;
  selectedCurriculum?: Curriculum | null;
  gradesRaw?: StudentGradeTerm[];
  onSave?: (code?: string) => void;
}

/**
 * Opens a searchable modal allowing the user to assign a planned course code to
 * a curriculum placeholder slot (GE elective, elective, major, or specialized).
 *
 * @param options - Modal configuration including slot coordinates, curriculum, grades, and save callback.
 */
export function openPlanModal({
  year,
  sem,
  type,
  index,
  currentPlanned,
  selectedCurriculum,
  gradesRaw,
  onSave,
}: OpenPlanModalOptions) {
  let modalTitle = "Plan Course";
  if (type === "GE_ELECTIVE") {
    modalTitle = "Plan GE Elective Course";
  } else if (type === "ELECTIVE") {
    modalTitle = "Plan Elective Course";
  } else if (type === "MAJOR") {
    modalTitle = "Plan Major Course";
  } else if (type === "SPECIALIZED") {
    modalTitle = "Plan Specialized Course";
  }

  let labelText = "Search";

  const searchInput = input({
    type: "text",
    id: "damis-modal-search",
    class: "damis-form-control",
    placeholder: "Type course code (e.g. HIST 1)…",
    value: currentPlanned || "",
  });

  const suggestionsContainer = div({
    id: "damis-modal-suggestions",
    class: "damis-suggestions-list",
  });

  const bodyNode = div(
    div(
      label(
        {
          class: "damis-form-label damis-form-label--tight",
        },
        labelText
      ),
      searchInput
    ),
    div(
      { class: "damis-suggestions-group" },
      span(
        {
          class: "damis-form-label damis-form-label--tight",
        },
        "Suggestions"
      ),
      suggestionsContainer
    )
  );

  const cancelBtn = button(
    {
      class: "damis-btn damis-btn-secondary",
      id: "damis-modal-cancel-btn",
    },
    "Cancel"
  );

  const saveBtn = button(
    {
      class: "damis-btn damis-btn-primary",
      id: "damis-modal-save-btn",
    },
    "Save"
  );

  const footerNode = div({ class: "damis-modal-actions" }, cancelBtn, saveBtn);

  openModal({
    title: modalTitle,
    maxWidth: "28rem",
    body: bodyNode,
    footer: footerNode,
    onMount: ({ dialog, close }) => {
      setTimeout(function () {
        searchInput.focus();
      }, 50);

      let coursesMap: Record<string, CourseCatalogItem> = {};
      if (gradesRaw) {
        for (const term of gradesRaw) {
          if (term.values) {
            for (const gradeRec of term.values) {
              if (gradeRec.course && gradeRec.course.course_code) {
                let code = gradeRec.course.course_code.toUpperCase().trim();
                let title = gradeRec.course.title || "";
                coursesMap[code] = {
                  code: gradeRec.course.course_code,
                  title: title,
                };
              }
            }
          }
        }
      }
      if (selectedCurriculum && selectedCurriculum.curriculum_courses) {
        for (const cc of selectedCurriculum.curriculum_courses) {
          if (cc.course && cc.course.course_code) {
            let code = cc.course.course_code.toUpperCase().trim();
            let title = cc.course.title || "";
            coursesMap[code] = { code: cc.course.course_code, title: title };
          }
        }
      }

      let candidates: CourseCatalogItem[] = Object.values(coursesMap);
      if (type === "GE_ELECTIVE") {
        candidates = candidates.filter(function (c: CourseCatalogItem) {
          return (c.title || "").includes("(GE).");
        });
      } else if (type === "ELECTIVE") {
        candidates = candidates.filter(function (c: CourseCatalogItem) {
          return !(c.title || "").includes("(GE).");
        });
      }

      candidates.sort(function (a: CourseCatalogItem, b: CourseCatalogItem) {
        return a.code.localeCompare(b.code);
      });

      /**
       * Filters candidate courses by the current search query and renders up to
       * 50 clickable suggestion items into the modal list.
       */
      function renderSuggestions() {
        let q = searchInput.value.toUpperCase().replace(/\s+/g, "");
        let filtered = candidates.filter(function (c: CourseCatalogItem) {
          let codeNorm = c.code.toUpperCase().replace(/\s+/g, "");
          let titleNorm = c.title.toUpperCase().replace(/\s+/g, "");
          return codeNorm.includes(q) || titleNorm.includes(q);
        });

        suggestionsContainer.replaceChildren();
        if (filtered.length === 0) {
          suggestionsContainer.appendChild(
            div(
              { class: "damis-suggestions-empty" },
              "No matching courses found"
            )
          );
          return;
        }

        let displayList = filtered.slice(0, 50);
        for (const c of displayList) {
          let item = div(
            {
              class: "damis-suggestion-item",
            },
            span(c.code),
            span({ class: "damis-suggestion-title" }, cleanCourseTitle(c.title))
          );
          item.addEventListener("click", function () {
            searchInput.value = c.code;
          });
          suggestionsContainer.appendChild(item);
        }
      }

      searchInput.addEventListener("input", renderSuggestions);
      renderSuggestions();

      cancelBtn.addEventListener("click", close);
      saveBtn.addEventListener("click", function () {
        let codeVal = searchInput.value.trim();
        if (codeVal) {
          let curriculumId = selectedCurriculum?.curriculum_id || 0;
          let plannedKey = `planned_course_${curriculumId}_${year}_${sem}_${type}_${index}`;
          setVal(plannedKey, codeVal);

          if (onSave) {
            onSave();
          }
          close();
        }
      });
    },
  });
}
