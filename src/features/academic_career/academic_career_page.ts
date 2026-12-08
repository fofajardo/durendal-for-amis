/**
 * @file Academic Career page registration, tab navigation, and refresh helpers.
 */

import { getValSilent, setVal } from "#core/globals.js";
import { StorageKeys } from "#core/storage_keys.js";
import { calculateGwa } from "#core/course_utils.js";
import { renderEmptyState } from "#core/ui.js";
import { renderSelectedCurriculumCard } from "./plan/selected_curriculum_card.js";
import { renderPlanTab } from "./plan/tab_content.js";
import { renderGradesTab } from "./grades/tab_content.js";
import { renderTermStatisticsTab } from "./term_statistics/tab_content.js";
import { createLatinHonorsCard } from "./term_statistics/latin_honors.js";
import { renderActiveModifiersWarning } from "./active_modifiers_warning.js";
import van from "vanjs-core";

const { div, h1, button } = van.tags;

/**
 * Renders the Academic Career page header, subtab navigation, active modifier
 * warning, and content panels (Plan, Grades, Term Statistics) into `container`.
 *
 * @param container - Target element to populate with the tabbed interface.
 */
export function renderAcademicCareerTabs(container: HTMLElement) {
  container.replaceChildren();

  let headerWrapper = div(
    { class: "damis-page-header", style: "margin-bottom: 1.5rem;" },
    div(h1({ class: "damis-page-title" }, "Academic Career"))
  );
  container.appendChild(headerWrapper);

  let gradesData = getValSilent(StorageKeys.STUDENT_GRADES);
  if (!gradesData || !gradesData.student_grades) {
    container.appendChild(
      renderEmptyState({
        icon: "lucide:graduation-cap",
        title: "No grades data available.",
        subtitle:
          "Grades will appear once you've loaded your Student Grades page in AMIS.",
      })
    );
    return;
  }

  let gwaData = calculateGwa(gradesData);
  if (!gwaData) {
    return;
  }

  let activeSubtab = getValSilent("active_subtab") || "plan";
  if (activeSubtab === "term_grades") {
    activeSubtab = "grades";
  } else if (activeSubtab === "overall_grades") {
    activeSubtab = "term_statistics";
  }

  let planBtnClass =
    "damis-subtab-btn" + (activeSubtab === "plan" ? " active" : "");
  let gradesBtnClass =
    "damis-subtab-btn" + (activeSubtab === "grades" ? " active" : "");
  let termStatisticsBtnClass =
    "damis-subtab-btn" + (activeSubtab === "term_statistics" ? " active" : "");

  // Create tab navigation
  let planBtn = button(
    { class: planBtnClass, id: "damis-subtab-plan" },
    "Plan"
  );
  let gradesBtn = button(
    { class: gradesBtnClass, id: "damis-subtab-grades" },
    "Grades"
  );
  let termStatisticsBtn = button(
    { class: termStatisticsBtnClass, id: "damis-subtab-term-statistics" },
    "Term Statistics"
  );

  let tabNav = div(
    { class: "damis-subtab-nav" },
    planBtn,
    gradesBtn,
    termStatisticsBtn
  );
  container.appendChild(tabNav);

  let warningNode = renderActiveModifiersWarning();
  if (warningNode) {
    container.appendChild(warningNode);
  }

  // Create tab content containers
  let planContainer = div({
    id: "damis-panel-plan",
    style: activeSubtab === "plan" ? "display: block;" : "display: none;",
  });
  container.appendChild(planContainer);

  let gradesContainer = div({
    id: "damis-panel-grades",
    style: activeSubtab === "grades" ? "display: block;" : "display: none;",
  });
  container.appendChild(gradesContainer);

  let termStatisticsContainer = div({
    id: "damis-panel-term-statistics",
    style:
      activeSubtab === "term_statistics" ? "display: block;" : "display: none;",
  });
  container.appendChild(termStatisticsContainer);

  // Render components into their respective containers
  // 1. Plan tab components
  renderSelectedCurriculumCard(planContainer);
  renderPlanTab(planContainer, gwaData.gradesRaw);

  // 2. Grades tab components
  renderGradesTab(gradesContainer, gwaData.gradesRaw, gwaData);

  // 3. Term Statistics tab components
  renderTermStatisticsTab(termStatisticsContainer, gwaData);
  let honorsCard = createLatinHonorsCard(gwaData.cumulativeGpa);
  if (honorsCard) {
    termStatisticsContainer.appendChild(honorsCard);
  }

  /**
   * Switches the visible Academic Career subtab and persists the selection.
   *
   * @param tab - Subtab identifier (`"plan"`, `"grades"`, or `"term_statistics"`).
   */
  function setActiveTab(tab: string) {
    setVal("active_subtab", tab);

    planBtn.className = "damis-subtab-btn" + (tab === "plan" ? " active" : "");
    gradesBtn.className =
      "damis-subtab-btn" + (tab === "grades" ? " active" : "");
    termStatisticsBtn.className =
      "damis-subtab-btn" + (tab === "term_statistics" ? " active" : "");

    planContainer.style.display = tab === "plan" ? "block" : "none";
    gradesContainer.style.display = tab === "grades" ? "block" : "none";
    termStatisticsContainer.style.display =
      tab === "term_statistics" ? "block" : "none";
  }

  planBtn.addEventListener("click", () => {
    setActiveTab("plan");
  });
  gradesBtn.addEventListener("click", () => {
    setActiveTab("grades");
  });
  termStatisticsBtn.addEventListener("click", () => {
    setActiveTab("term_statistics");
  });
}

import { registerCustomPage } from "#core/router.js";

/**
 * Mounts or re-renders the Academic Career page inside the router's page host.
 *
 * @param pageEl - Root element provided by the custom page router.
 */
function renderAcademicCareerPage(pageEl: HTMLElement) {
  let contentContainer = pageEl.querySelector<HTMLElement>(
    "#damis-academic-career-content"
  );
  if (!contentContainer) {
    pageEl.replaceChildren();
    contentContainer = div({
      class: "damis-page-container",
      id: "damis-academic-career-content",
    }) as HTMLElement;
    pageEl.appendChild(div({ class: "damis-page-wrapper" }, contentContainer));
  }
  if (contentContainer) {
    renderAcademicCareerTabs(contentContainer);
  }
}

/**
 * Re-renders the Academic Career tabs in place if the page is currently mounted.
 */
export function refreshAcademicCareer() {
  const contentContainer = document.getElementById(
    "damis-academic-career-content"
  );
  if (contentContainer) {
    renderAcademicCareerTabs(contentContainer);
  }
}

registerCustomPage({
  hash: "#/student/academic-career",
  pageId: "damis-academic-career-page",
  sidebarId: "damis-sidebar-academic-career",
  linkId: "damis-academic-career-link",
  title: "Academic Career",
  icon: "mdi:certificate",
  render: renderAcademicCareerPage,
});
