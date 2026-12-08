/**
 * Reusable modal dialog helpers (`showAlert`, `showConfirm`, `openModal`) built with VanJS.
 */

import van from "vanjs-core";

const { dialog: vanDialog, div, h2, button, p } = van.tags;

export interface OpenModalOptions {
  title?: string;
  body?: Node | string;
  footer?: Node | null;
  maxWidth?: string | null;
  bodyClass?: string;
  footerClass?: string;
  onMount?: (controls: {
    close: () => void;
    dialog: HTMLDialogElement;
  }) => void;
  onClose?: () => void;
}

/**
 * Displays a modal alert dialog with an OK button.
 *
 * @param message - Body text to display.
 * @param title - Optional dialog title.
 * @returns Promise that resolves when the dialog is dismissed.
 */
export function showAlert(
  message: string,
  title: string = "Notification"
): Promise<void> {
  return new Promise<void>((resolve) => {
    let dialog: HTMLDialogElement;
    let closeBtn: HTMLElement;
    let okBtn: HTMLElement;

    const closeDialog = () => {
      dialog.close();
      dialog.remove();
      resolve();
    };

    closeBtn = button(
      {
        class: "damis-dialog-close",
        "aria-label": "Close dialog",
        onclick: closeDialog,
      },
      "×"
    );
    okBtn = button(
      {
        class: "damis-btn damis-btn-primary",
        id: "damis-dialog-ok",
        onclick: closeDialog,
      },
      "OK"
    );

    dialog = vanDialog(
      { class: "damis-dialog" },
      div(
        { class: "damis-dialog-header" },
        h2({ class: "damis-dialog-title" }, title),
        closeBtn
      ),
      div(
        { class: "damis-dialog-body" },
        p(
          { class: "text-sm text-gray-700 font-medium whitespace-pre-wrap" },
          message
        )
      ),
      div({ class: "damis-dialog-footer" }, okBtn)
    ) as HTMLDialogElement;

    document.body.appendChild(dialog);

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dialog.addEventListener("click", (event: MouseEvent) => {
        if (event.target === dialog) {
          dialog.close();
        }
      });
    }

    dialog.showModal();
  });
}

/**
 * Displays a modal confirmation dialog with Cancel and Confirm buttons.
 *
 * @param message - Prompt text to display.
 * @param title - Optional dialog title.
 * @returns Promise resolving to `true` if confirmed, `false` otherwise.
 */
export function showConfirm(
  message: string,
  title: string = "Confirmation"
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let dialog: HTMLDialogElement;

    const closeDialog = (result: boolean) => {
      dialog.close();
      dialog.remove();
      resolve(result);
    };

    const closeBtn = button(
      {
        class: "damis-dialog-close",
        "aria-label": "Close dialog",
        onclick: () => {
          closeDialog(false);
        },
      },
      "×"
    );
    const cancelBtn = button(
      {
        class: "damis-btn damis-btn-secondary",
        id: "damis-dialog-cancel",
        onclick: () => {
          closeDialog(false);
        },
      },
      "Cancel"
    );
    const confirmBtn = button(
      {
        class: "damis-btn damis-btn-primary",
        id: "damis-dialog-confirm",
        onclick: () => {
          closeDialog(true);
        },
      },
      "Confirm"
    );

    dialog = vanDialog(
      { class: "damis-dialog" },
      div(
        { class: "damis-dialog-header" },
        h2({ class: "damis-dialog-title" }, title),
        closeBtn
      ),
      div(
        { class: "damis-dialog-body" },
        p(
          { class: "text-sm text-gray-700 font-medium whitespace-pre-wrap" },
          message
        )
      ),
      div({ class: "damis-dialog-footer" }, cancelBtn, confirmBtn)
    ) as HTMLDialogElement;

    document.body.appendChild(dialog);

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dialog.addEventListener("click", (event: MouseEvent) => {
        if (event.target === dialog) {
          dialog.close();
        }
      });
    }

    dialog.showModal();
  });
}

/**
 * Opens a customizable modal dialog with optional body, footer, and lifecycle callbacks.
 *
 * @param options - Configuration for modal content, styling, and callbacks.
 * @returns Object containing the `dialog` element and a `close` function.
 */
export function openModal(options: OpenModalOptions): {
  dialog: HTMLDialogElement;
  close: () => void;
} {
  let title = options?.title || "Dialog";
  let body = options?.body;
  let footer = options?.footer;
  let maxWidth = options?.maxWidth || null;
  let bodyClass = options?.bodyClass || "";
  let footerClass = options?.footerClass || "";
  let onMount = options?.onMount;
  let onClose = options?.onClose;

  let bodyNode =
    body instanceof Node
      ? div({ class: `damis-dialog-body ${bodyClass}`.trim() }, body)
      : div({ class: `damis-dialog-body ${bodyClass}`.trim() });

  let footerNode =
    footer instanceof Node
      ? div({ class: `damis-dialog-footer ${footerClass}`.trim() }, footer)
      : div({ class: `damis-dialog-footer ${footerClass}`.trim() });

  let dialog: HTMLDialogElement;
  const closeDialog = () => {
    dialog.close();
    dialog.remove();
    if (onClose) {
      onClose();
    }
  };

  const closeBtn = button(
    {
      class: "damis-dialog-close",
      "aria-label": "Close dialog",
      onclick: closeDialog,
    },
    "×"
  );

  const dialogProps: Record<string, any> = { class: "damis-dialog" };
  if (maxWidth) {
    dialogProps.style = `max-width: ${maxWidth};`;
  }

  dialog = vanDialog(
    dialogProps,
    div(
      { class: "damis-dialog-header" },
      h2({ class: "damis-dialog-title" }, title),
      closeBtn
    ),
    bodyNode,
    footerNode
  ) as HTMLDialogElement;

  document.body.appendChild(dialog);

  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (event: MouseEvent) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  }

  dialog.addEventListener("close", () => {
    if (document.body.contains(dialog)) {
      dialog.remove();
    }
  });

  dialog.showModal();

  if (onMount) {
    onMount({ dialog, close: closeDialog });
  }

  return { dialog, close: closeDialog };
}
