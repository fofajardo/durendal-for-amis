/**
 * @file Exports the rendered weekly timetable element as a high-resolution PNG image.
 */

/**
 * Recursively copies all computed CSS styles from a source DOM node to a target element.
 *
 * @param sourceNode - The live DOM element to read computed styles from.
 * @param targetNode - The cloned element to apply inline styles onto.
 */
function inlineAllComputedStyles(sourceNode: Element, targetNode: HTMLElement) {
  const sourceComputed = window.getComputedStyle(sourceNode);
  for (let i = 0; i < sourceComputed.length; i++) {
    const propName = sourceComputed[i];
    targetNode.style.setProperty(
      propName,
      sourceComputed.getPropertyValue(propName),
      sourceComputed.getPropertyPriority(propName)
    );
  }

  const sourceChildren = sourceNode.children;
  const targetChildren = targetNode.children;
  for (let i = 0; i < sourceChildren.length; i++) {
    if (sourceChildren[i] && targetChildren[i]) {
      inlineAllComputedStyles(
        sourceChildren[i],
        targetChildren[i] as HTMLElement
      );
    }
  }
}

/**
 * Serializes the timetable DOM element to an SVG foreignObject, renders it onto
 * a 2x-scaled canvas, and triggers a PNG download.
 *
 * @param params - Export options containing the timetable element and term label.
 */
export async function exportCalendarAsPng({
  timetableElement,
  termLabel,
}: {
  timetableElement: HTMLElement | null;
  termLabel: string;
}) {
  if (!timetableElement) {
    return;
  }

  const sourceRect = timetableElement.getBoundingClientRect();
  const innerWrapper = timetableElement.querySelector(
    ".damis-cal-timetable-wrapper"
  );
  const width =
    (innerWrapper ? innerWrapper.scrollWidth : sourceRect.width) || 960;
  const height =
    (innerWrapper ? innerWrapper.scrollHeight : sourceRect.height) || 820;

  // Clone node with deep children
  const clone = timetableElement.cloneNode(true) as HTMLElement;
  inlineAllComputedStyles(timetableElement, clone);

  clone.style.width = width + "px";
  clone.style.height = height + "px";
  clone.style.position = "static";
  clone.style.margin = "0";
  clone.style.boxSizing = "border-box";
  clone.style.backgroundColor = "#ffffff";
  clone.style.overflow = "visible";
  clone.style.borderRadius = "0";

  const cloneScroll = clone.querySelector<HTMLElement>(
    ".damis-cal-timetable-scroll"
  );
  if (cloneScroll) {
    cloneScroll.style.overflow = "visible";
    cloneScroll.style.width = width + "px";
  }

  const cloneWrapper = clone.querySelector<HTMLElement>(
    ".damis-cal-timetable-wrapper"
  );
  if (cloneWrapper) {
    cloneWrapper.style.width = width + "px";
  }

  const wrapper = document.createElement("div");
  wrapper.style.width = width + "px";
  wrapper.style.height = height + "px";
  wrapper.style.backgroundColor = "#ffffff";
  wrapper.style.boxSizing = "border-box";
  wrapper.appendChild(clone);

  const xhtml = new XMLSerializer().serializeToString(wrapper);
  const svgString = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <foreignObject width="100%" height="100%">
        <div xmlns="http://www.w3.org/1999/xhtml" style="width: 100%; height: 100%; background: #ffffff;">
          ${xhtml}
        </div>
      </foreignObject>
    </svg>
  `;

  const svgBlob = new Blob([svgString], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();

  img.onload = function () {
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0);

    URL.revokeObjectURL(url);

    canvas.toBlob(function (blob) {
      if (!blob) {
        return;
      }
      const safeTerm = (termLabel || "timetable").replace(/[\s\/\\]+/g, "-");
      const filename = `schedule-${safeTerm}.png`;
      const downloadHref = document.createElement("a");
      downloadHref.href = URL.createObjectURL(blob);
      downloadHref.download = filename;
      document.body.appendChild(downloadHref);
      downloadHref.click();
      document.body.removeChild(downloadHref);
    }, "image/png");
  };

  img.onerror = function (e) {
    console.error("Failed to capture calendar timetable", e);
    URL.revokeObjectURL(url);
  };

  img.src = url;
}
