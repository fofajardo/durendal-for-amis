/**
 * Shared VanJS UI primitives.
 */

import van from "vanjs-core";

const { div, p, button, span } = van.tags;

export type DropdownEntry =
  | { kind: "divider" }
  | {
      kind?: "action";
      id?: string;
      label: string;
      icon?: string;
      className?: string;
      onClick?: () => void;
    }
  | {
      kind: "checkbox";
      id?: string;
      label: string;
      checked: boolean;
      onClick?: (btn: HTMLButtonElement) => void;
    };

export interface DropdownOptions {
  id?: string;
  triggerId?: string;
  menuId?: string;
  label: string;
  icon?: string;
  triggerClass?: string;
  items: DropdownEntry[];
}

export interface EmptyStateOptions {
  icon?: string;
  title?: string | Node;
  subtitle?: string | Node;
  className?: string;
}

/**
 * Renders an `<iconify-icon>` custom element with the given attributes.
 *
 * @param props - Element attributes passed to `<iconify-icon>`.
 * @returns The created icon element.
 */
export function Icon(props: Record<string, any> = {}) {
  return (van.tags as any)["iconify-icon"](props);
}

/**
 * Builds an empty-state placeholder element with optional icon, title, and subtitle.
 *
 * @param options - Display options for the empty state.
 * @returns Container `<div>` element for the empty state.
 */
export function renderEmptyState({
  icon,
  title,
  subtitle,
  className = "",
}: EmptyStateOptions) {
  const children = [];
  if (icon) {
    children.push(
      Icon({
        icon,
        width: "32",
        height: "32",
        class: "damis-empty-icon",
      })
    );
  }
  if (title) {
    children.push(p({ class: "damis-empty-text" }, title));
  }
  if (subtitle) {
    children.push(p({ class: "damis-empty-sub" }, subtitle));
  }
  return div({ class: `damis-empty-state ${className}`.trim() }, ...children);
}

/**
 * Returns the serialized HTML string for an empty-state placeholder.
 *
 * @param options - Display options for the empty state.
 * @returns `outerHTML` of the rendered empty-state element.
 */
export function getEmptyStateHtml({
  icon,
  title,
  subtitle,
  className = "",
}: EmptyStateOptions) {
  return (renderEmptyState({ icon, title, subtitle, className }) as HTMLElement)
    .outerHTML;
}

/**
 * Builds a dropdown menu button with toggle and outside-click dismissal,
 * supporting action buttons, checkable menu items, and dividers.
 */
export function createDropdown(opts: DropdownOptions): HTMLElement {
  const triggerChildren = [];
  if (opts.icon) {
    triggerChildren.push(Icon({ icon: opts.icon, width: "16", height: "16" }));
  }
  triggerChildren.push(
    span(opts.label),
    Icon({ icon: "mdi:chevron-down", width: "16", height: "16" })
  );

  const triggerProps: Record<string, string> = {
    type: "button",
    class: opts.triggerClass || "damis-btn damis-btn-primary",
  };
  if (opts.triggerId) {
    triggerProps.id = opts.triggerId;
  }
  const trigger = button(triggerProps, ...triggerChildren);

  const menuProps: Record<string, string> = {
    class: "damis-dropdown-menu",
    role: "menu",
  };
  if (opts.menuId) {
    menuProps.id = opts.menuId;
  }

  const menuNodes: HTMLElement[] = [];
  const menu = div(menuProps);

  const mobileCloseBtn = button(
    {
      type: "button",
      class: "damis-dropdown-mobile-close",
      "aria-label": "Close menu",
    },
    Icon({ icon: "lucide:x", width: "20", height: "20" })
  );
  mobileCloseBtn.addEventListener("click", () => {
    menu.classList.remove("damis-dropdown-open");
  });

  menuNodes.push(
    div(
      { class: "damis-dropdown-mobile-header" },
      span({ class: "damis-dropdown-mobile-title" }, opts.label),
      mobileCloseBtn
    )
  );

  for (const item of opts.items) {
    if (item.kind === "divider") {
      menuNodes.push(div({ class: "damis-dropdown-divider" }));
      continue;
    }

    if (item.kind === "checkbox") {
      const btnProps: Record<string, string> = {
        type: "button",
        role: "menuitemcheckbox",
        "aria-checked": String(item.checked),
        class: "damis-dropdown-item",
      };
      if (item.id) {
        btnProps.id = item.id;
      }
      const btn = button(
        btnProps,
        span(
          { class: "damis-dropdown-check" },
          item.checked
            ? Icon({ icon: "lucide:check", width: "16", height: "16" })
            : ""
        ),
        span(item.label)
      ) as HTMLButtonElement;
      if (item.onClick) {
        btn.addEventListener("click", () => {
          item.onClick!(btn);
        });
      }
      menuNodes.push(btn);
      continue;
    }

    const btnProps: Record<string, string> = {
      type: "button",
      class: item.className
        ? `damis-dropdown-item ${item.className}`
        : "damis-dropdown-item",
    };
    if (item.id) {
      btnProps.id = item.id;
    }
    const itemChildren = [];
    if (item.icon) {
      itemChildren.push(Icon({ icon: item.icon, width: "16", height: "16" }));
    }
    itemChildren.push(span(item.label));
    const btn = button(btnProps, ...itemChildren);
    if (item.onClick) {
      btn.addEventListener("click", () => {
        menu.classList.remove("damis-dropdown-open");
        item.onClick!();
      });
    }
    menuNodes.push(btn);
  }

  menu.append(...menuNodes);

  const rootProps: Record<string, string> = { class: "damis-dropdown" };
  if (opts.id) {
    rootProps.id = opts.id;
  }
  const root = div(rootProps, trigger, menu);

  trigger.addEventListener("click", function (e: MouseEvent) {
    e.stopPropagation();
    menu.classList.toggle("damis-dropdown-open");
  });

  document.addEventListener("click", function (e: MouseEvent) {
    if (!menu.contains(e.target as Node) && e.target !== trigger) {
      menu.classList.remove("damis-dropdown-open");
    }
  });

  return root;
}
