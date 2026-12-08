/**
 * Reusable modal dialog helpers (`showAlert`, `showConfirm`, `openModal`) built with VanJS.
 */

import van from "vanjs-core";

const { dialog: vanDialog, div, h2, button, p } = van.tags;

function animateCloseDialog(dialog: HTMLDialogElement, onDone?: () => void) {
  if (dialog.classList.contains("damis-dialog--closing")) {
    return;
  }
  dialog.classList.add("damis-dialog--closing");
  setTimeout(() => {
    if (dialog.open) {
      dialog.close();
    }
    dialog.remove();
    if (onDone) {
      onDone();
    }
  }, 150);
}

function wireDialogDismiss(dialog: HTMLDialogElement, onDismiss: () => void) {
  dialog.addEventListener("cancel", (event: Event) => {
    event.preventDefault();
    onDismiss();
  });

  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (event: MouseEvent) => {
      if (event.target === dialog) {
        onDismiss();
      }
    });
  }
}

export interface OpenModalOptions {
  title?: string;
  body?: Node | string;
  footer?: Node | null;
  maxWidth?: string | null;
  bodyClass?: string;
  footerClass?: string;
  showClose?: boolean;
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
  title: string = "Notice"
): Promise<void> {
  return new Promise<void>((resolve) => {
    let dialog: HTMLDialogElement;
    let closeBtn: HTMLElement;
    let okBtn: HTMLElement;

    const closeDialog = () => {
      animateCloseDialog(dialog, resolve);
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
        p({ class: "damis-modal-message" }, message)
      ),
      div({ class: "damis-dialog-footer" }, okBtn)
    ) as HTMLDialogElement;

    document.body.appendChild(dialog);
    wireDialogDismiss(dialog, closeDialog);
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
  title: string = "Confirm action?",
  confirmLabel: string = "Confirm"
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let dialog: HTMLDialogElement;

    const closeDialog = (result: boolean) => {
      animateCloseDialog(dialog, () => {
        resolve(result);
      });
    };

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
      confirmLabel
    );

    dialog = vanDialog(
      { class: "damis-dialog" },
      div(
        { class: "damis-dialog-header" },
        h2({ class: "damis-dialog-title" }, title)
      ),
      div(
        { class: "damis-dialog-body" },
        p({ class: "damis-modal-message" }, message)
      ),
      div({ class: "damis-dialog-footer" }, cancelBtn, confirmBtn)
    ) as HTMLDialogElement;

    document.body.appendChild(dialog);
    wireDialogDismiss(dialog, () => {
      closeDialog(false);
    });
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
    animateCloseDialog(dialog, onClose);
  };

  const hasCancelBtn = Array.from(footerNode.querySelectorAll("button")).some(
    (btn) => {
      let text = (btn.textContent || "").trim().toLowerCase();
      return text === "cancel" || btn.id.toLowerCase().includes("cancel");
    }
  );
  const showClose =
    options?.showClose !== undefined ? options.showClose : !hasCancelBtn;

  const headerChildren: Node[] = [h2({ class: "damis-dialog-title" }, title)];
  if (showClose) {
    headerChildren.push(
      button(
        {
          class: "damis-dialog-close",
          "aria-label": "Close dialog",
          onclick: closeDialog,
        },
        "×"
      )
    );
  }

  const dialogProps: Record<string, any> = { class: "damis-dialog" };
  if (maxWidth) {
    dialogProps.style = `max-width: ${maxWidth};`;
  }

  dialog = vanDialog(
    dialogProps,
    div({ class: "damis-dialog-header" }, ...headerChildren),
    bodyNode,
    footerNode
  ) as HTMLDialogElement;

  document.body.appendChild(dialog);
  wireDialogDismiss(dialog, closeDialog);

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
