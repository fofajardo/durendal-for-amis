/**
 * @file Searchable modal dialog for assigning planned courses to elective
 * and placeholder slots in Plan Mode.
 */

import { cleanCourseTitle } from "#core/course_utils.js";
import { openModal } from "#core/modals.js";
import { getPlanSlotKey, updatePlanEntry } from "./plan_storage.js";
import van from "vanjs-core";
import type {
  CourseCatalogItem,
  Curriculum,
  StudentGradeTerm,
} from "#types/plan.js";

const { div, label, button, input, span } = van.tags;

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
        "Search"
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
    onMount: ({ close }) => {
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
          let slotKey = getPlanSlotKey("", year, sem, type, index);
          updatePlanEntry(curriculumId, slotKey, { courseCode: codeVal });

          if (onSave) {
            onSave();
          }
          close();
        }
      });
    },
  });
}
