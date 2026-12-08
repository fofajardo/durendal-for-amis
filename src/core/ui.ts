/**
 * Shared VanJS UI primitives for Iconify icons and empty-state placeholders.
 */

import van from "vanjs-core";

const { div, p } = van.tags;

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
