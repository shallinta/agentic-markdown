import { foldedRanges } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

import { currentFenceLanguage } from "./fence-language-edit";
import { canOpenFenceControl, openFenceControl } from "./inline-format-input";

export function visibleFenceControl(
  state: EditorState,
  visible: readonly { from: number; to: number }[]
) {
  const edit = currentFenceLanguage(state);
  if (!edit) return;
  const line = state.doc.lineAt(edit.closingTo);
  if (!visible.some((r) => r.from <= line.from && r.to >= line.to)) return;
  let folded = false;
  foldedRanges(state).between(line.from, line.to, () => {
    folded = true;
  });
  if (!folded) return { end: line.to, language: edit.language };
}

const width = 78,
  height = 18;

// Only occupy unused space to the right of a single, unwrapped closing mark.
export function controlOffset(
  lineWidth: number,
  textEnd: number,
  lineHeight: number,
  rowHeight: number
) {
  const left = lineWidth - width - 6;
  if (lineHeight < height || lineHeight > rowHeight + 1 || textEnd + 12 > left)
    return;
  return { left, top: (lineHeight - height) / 2 };
}

// Keep the button outside the editable tree. Scrolling moves it along with
// the closing line without changing wrapping, source offsets or copy ranges.
const control = ViewPlugin.fromClass(
  class {
    private button: HTMLButtonElement;
    private shown?: EditorState;
    private pressed?: EditorState;
    private alive = true;
    constructor(private view: EditorView) {
      const button = (this.button =
        view.dom.ownerDocument.createElement("button"));
      button.type = "button";
      button.className = "cm-fence-language";
      button.tabIndex = -1; // Keyboard access is via the same command in ⌘⇧P.
      button.hidden = true;
      button.setAttribute("aria-haspopup", "dialog");
      button.onpointerdown = (event) => {
        this.pressed = undefined;
        if (event.button !== 0 || !event.isPrimary) return;
        event.preventDefault();
        if (canOpenFenceControl(view)) this.pressed = this.shown;
      };
      button.onpointercancel = () => {
        this.pressed = undefined;
      };
      button.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        const target = event.detail === 0 ? this.shown : this.pressed;
        this.pressed = undefined;
        if (target && target === this.shown) openFenceControl(view, target);
      };
      view.scrollDOM.appendChild(button);
      this.schedule();
    }
    private measure() {
      const view = this.view;
      if (!this.alive || !canOpenFenceControl(view)) return;
      const state = view.state;
      const active = visibleFenceControl(state, view.visibleRanges);
      if (!active) return;
      const { node } = view.domAtPos(active.end, -1);
      const element =
        node.nodeType === 1 ? (node as Element) : node.parentElement;
      const line = element?.closest(".cm-live-code-block-last");
      if (!line) return;
      const end = view.coordsAtPos(active.end, -1);
      if (!end) return;
      const box = line.getBoundingClientRect();
      const { scaleX, scaleY, scrollDOM } = view;
      // A quote's final line has extra space below its text. This is not
      // a wrapped delimiter and the control belongs above that space.
      const padding = line.classList.contains("cm-live-quote-last")
        ? parseFloat(
            line.ownerDocument.defaultView?.getComputedStyle(line)
              .paddingBottom ?? "0"
          )
        : 0;
      const offset = controlOffset(
        box.width / scaleX,
        (end.right - box.left) / scaleX,
        box.height / scaleY - padding,
        view.defaultLineHeight
      );
      if (!offset) return;
      const host = scrollDOM.getBoundingClientRect();
      return {
        state,
        language: active.language,
        left:
          scrollDOM.scrollLeft + (box.left - host.left) / scaleX + offset.left,
        top: scrollDOM.scrollTop + (box.top - host.top) / scaleY + offset.top,
      };
    }
    private schedule() {
      this.view.requestMeasure({
        key: this,
        read: () => this.measure(),
        write: (result) => {
          if (!this.alive) return;
          const button = this.button;
          if (result?.state !== this.view.state) {
            this.shown = this.pressed = undefined;
            button.hidden = true;
            return;
          }
          this.shown = result.state;
          const label = result.language
            ? "修改代码块语言，当前为 " + result.language
            : "设置代码块语言";
          if (button.title !== label) {
            button.title = label;
            button.setAttribute("aria-label", label);
            button.textContent = (result.language || "设置语言") + " ⌄";
          }
          button.style.left = result.left + "px";
          button.style.top = result.top + "px";
          button.hidden = false;
        },
      });
    }
    update(update: ViewUpdate) {
      if (
        update.focusChanged ||
        update.geometryChanged ||
        update.viewportChanged ||
        update.state !== update.startState
      ) {
        this.pressed = undefined;
        this.schedule();
      }
    }
    destroy() {
      this.alive = false;
      this.shown = this.pressed = undefined;
      this.button.remove();
    }
  }
);

export const fenceLanguageControl = [
  control,
  EditorView.baseTheme({
    ".cm-fence-language": {
      position: "absolute",
      zIndex: 3,
      width: width + "px",
      height: height + "px",
      padding: "0 5px",
      boxSizing: "border-box",
      fontSize: "12px",
      lineHeight: "16px",
      border: "1px solid var(--border)",
      borderRadius: "5px",
      color: "var(--muted-foreground)",
      backgroundColor: "var(--background)",
      overflow: "hidden",
      whiteSpace: "nowrap",
      textOverflow: "ellipsis",
      cursor: "pointer",
      userSelect: "none",
    },
    ".cm-fence-language:hover": {
      color: "var(--foreground)",
      borderColor: "var(--muted-foreground)",
    },
  }),
];
