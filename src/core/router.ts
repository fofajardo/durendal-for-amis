/**
 * Hash-based custom page router and sidebar link manager for injecting pages into AMIS.
 */

let showDisclaimer = true;

/**
 * Controls whether the unofficial-data disclaimer footer is appended to custom pages.
 *
 * @param show - `true` to display the disclaimer, `false` to omit it.
 */
export function setShowDisclaimer(show: boolean): void {
  showDisclaimer = show;
}
import van from "vanjs-core";
import { Icon } from "./ui.js";

const { span, a, div, p, strong } = van.tags;

export interface CustomPageConfig {
  hash: string;
  pageId: string;
  sidebarId: string;
  linkId: string;
  title: string;
  icon: string;
  render: (pageEl: HTMLElement) => void;
  showPage?: () => void;
  insertSidebarLink?: () => void;
}

const registeredPages = new Map<string, CustomPageConfig>();

/**
 * Locates the main native AMIS content container element.
 *
 * @returns The native content container, or `null` if not found.
 */
function getOriginalContent(): HTMLElement | null {
  const nav = document.querySelector("nav");
  if (nav) {
    const navContainer = nav.closest("div");
    if (navContainer && navContainer.nextElementSibling) {
      let sibling: Element | null = navContainer.nextElementSibling;
      while (sibling) {
        if (
          sibling.tagName === "DIV" &&
          (sibling.classList.contains("relative") ||
            sibling.querySelector(".py-12") ||
            sibling.querySelector(".max-w-7xl"))
        ) {
          return sibling as HTMLElement;
        }
        sibling = sibling.nextElementSibling;
      }
    }
  }
  return (
    (document.querySelector(
      ".relative.overflow-x-hidden.min-h-screen"
    ) as HTMLElement) ||
    (document.querySelector('div[class*="min-h-screen"]') as HTMLElement) ||
    (document.querySelector("#__layout > div > div:last-child") as HTMLElement)
  );
}

/**
 * Hides all registered custom pages and restores the original AMIS page content and styles.
 */
function restoreOriginalContent() {
  const originalContent = getOriginalContent();
  if (!originalContent) {
    return;
  }

  // Hide all custom pages
  for (const page of registeredPages.values()) {
    const el = document.getElementById(page.pageId);
    if (el) {
      el.style.display = "none";
    }
    const link = document.getElementById(page.linkId);
    if (link) {
      link.classList.remove("nuxt-link-active", "nuxt-link-exact-active");
      link.removeAttribute("aria-current");
      const activeSpan = link.querySelector(".damis-sidebar-link");
      if (activeSpan) {
        activeSpan.classList.remove("damis-sidebar-link--active");
      }
    }
  }

  // Restore native children
  const customPageIds = new Set(
    Array.from(registeredPages.values()).map((p) => p.pageId)
  );

  for (const child of Array.from(originalContent.children) as HTMLElement[]) {
    if (!customPageIds.has(child.id)) {
      child.style.display = child.dataset.origDisplay || "";
    }
  }

  if (originalContent.dataset.origClass !== undefined) {
    originalContent.className = originalContent.dataset.origClass;
  }
  if (originalContent.dataset.origAlignItems !== undefined) {
    originalContent.style.alignItems = originalContent.dataset.origAlignItems;
  }
  if (originalContent.dataset.origJustifyContent !== undefined) {
    originalContent.style.justifyContent =
      originalContent.dataset.origJustifyContent;
  }
}

/**
 * Updates sidebar link classes and `aria-current` state to highlight the active custom page.
 *
 * @param activeLinkId - DOM ID of the sidebar link to mark active.
 */
function updateActiveSidebarLink(activeLinkId: string): void {
  const otherLinks = document.querySelectorAll("aside a");
  for (const l of otherLinks) {
    if (l.id !== activeLinkId) {
      l.classList.remove("nuxt-link-active", "nuxt-link-exact-active");
      l.removeAttribute("aria-current");
      const innerSpan = l.querySelector("span.flex, .damis-sidebar-link");
      if (innerSpan) {
        innerSpan.classList.remove(
          "bg-gray-200",
          "bg-gray-300",
          "bg-gray-100",
          "damis-sidebar-link--active"
        );
      }
    }
  }

  const activeLink = document.getElementById(activeLinkId);
  if (activeLink) {
    activeLink.classList.add("nuxt-link-active", "nuxt-link-exact-active");
    activeLink.setAttribute("aria-current", "page");
    const activeSpan = activeLink.querySelector(".damis-sidebar-link");
    if (activeSpan) {
      activeSpan.classList.add("damis-sidebar-link--active");
    }
  }
}

/**
 * Registers a custom hash-routed page and attaches its `showPage` and `insertSidebarLink` handlers.
 *
 * @param config - Page configuration including hash, IDs, sidebar metadata, and render callback.
 */
export function registerCustomPage(config: CustomPageConfig): void {
  const { hash, pageId, sidebarId, linkId, title, icon, render } = config;

  registeredPages.set(hash, config);

  /**
   * Hides native and other custom pages, mounts or reveals this page's container, and renders it.
   */
  function showPage() {
    const originalContent = getOriginalContent();
    if (!originalContent) {
      return;
    }

    // Hide other custom pages
    for (const page of registeredPages.values()) {
      if (page.pageId !== pageId) {
        const el = document.getElementById(page.pageId);
        if (el) {
          el.style.display = "none";
        }
      }
    }

    // Hide native content children
    const customPageIds = new Set(
      Array.from(registeredPages.values()).map((p) => p.pageId)
    );

    for (const child of Array.from(originalContent.children) as HTMLElement[]) {
      if (!customPageIds.has(child.id)) {
        if (child.dataset.origDisplay === undefined) {
          child.dataset.origDisplay = child.style.display;
        }
        child.style.display = "none";
      }
    }

    // Save original classes and styles before replacing
    if (originalContent.dataset.origClass === undefined) {
      originalContent.dataset.origClass = originalContent.className;
    }
    if (originalContent.dataset.origAlignItems === undefined) {
      originalContent.dataset.origAlignItems =
        originalContent.style.alignItems || "";
    }
    if (originalContent.dataset.origJustifyContent === undefined) {
      originalContent.dataset.origJustifyContent =
        originalContent.style.justifyContent || "";
    }

    originalContent.className =
      "relative overflow-x-hidden items-top min-h-screen h-full bg-gray-100 pt-10";
    originalContent.style.alignItems = "";
    originalContent.style.justifyContent = "";

    let pageEl = document.getElementById(pageId);
    if (!pageEl) {
      pageEl = document.createElement("div");
      pageEl.id = pageId;
      pageEl.className = "damis-page-root";
      originalContent.appendChild(pageEl);
    }
    pageEl.style.display = "block";

    render(pageEl);

    if (showDisclaimer) {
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

    updateActiveSidebarLink(linkId);
  }

  /**
   * Appends the sidebar navigation link for this custom page if not already present.
   */
  function insertSidebarLink() {
    const sidebarContainer = document.querySelector("aside > div");
    if (!sidebarContainer || document.getElementById(sidebarId)) {
      return;
    }

    const link = a(
      { href: hash, id: linkId },
      span(
        {
          class: "damis-sidebar-link",
        },
        span(
          { class: "damis-sidebar-icon" },
          Icon({ icon, width: "16", height: "16" })
        ),
        span({ class: "damis-sidebar-label" }, title)
      )
    );

    const item = span({ class: "damis-font-semibold", id: sidebarId }, link);

    sidebarContainer.appendChild(item);

    if (link) {
      link.addEventListener("click", () => {
        showPage();
      });
    }
  }

  config.showPage = showPage;
  config.insertSidebarLink = insertSidebarLink;
}

// Router Event Listeners
/**
 * Syncs the displayed view with the current `window.location.hash`.
 */
function handleRouting() {
  const currentHash = window.location.hash;
  const match = registeredPages.get(currentHash);
  if (match) {
    match.showPage();
  } else {
    restoreOriginalContent();
  }
}

window.addEventListener("hashchange", handleRouting);
window.addEventListener("popstate", handleRouting);

document.body.addEventListener("click", (e: MouseEvent) => {
  const clickedLink = (e.target as HTMLElement | null)?.closest("a");
  if (!clickedLink) {
    return;
  }
  const customLinkIds = new Set(
    Array.from(registeredPages.values()).map((p) => p.linkId)
  );
  if (customLinkIds.has(clickedLink.id)) {
    return;
  }
  const href = clickedLink.getAttribute("href");
  if (
    href &&
    href !== "#" &&
    !href.startsWith("#") &&
    !href.startsWith("javascript:")
  ) {
    restoreOriginalContent();
  }
});

// Periodic sidebar link insertion and state sync
setInterval(() => {
  for (const page of registeredPages.values()) {
    page.insertSidebarLink();
  }

  const currentHash = window.location.hash;
  const match = registeredPages.get(currentHash);
  if (match) {
    const pageEl = document.getElementById(match.pageId);
    if (!pageEl || pageEl.style.display === "none") {
      match.showPage();
    }
  }
}, 500);
