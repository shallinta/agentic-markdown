import {
  foldedRanges,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";
import {
  Decoration,
  ViewPlugin,
  type EditorView,
  type ViewUpdate,
} from "@codemirror/view";

import { asyncMarkdownSession } from "./async-markdown";
import { editorFaultSession } from "./editor-fault";
import { getEditorMode, isSafeSource } from "./editor-mode-state";
import { onlyEditorPermissionChanged } from "./editor-view-sync";
import { createFenceModules, type FenceWorkerLoader } from "./fence-batches";
import { boundedFenceRows, fenceColors, fenceColorTheme } from "./fence-colors";
import {
  createFenceLanguageRegistry,
  FENCE_INFO_PREFIX,
  fenceLanguageId,
  type FenceLoader,
} from "./fence-language-registry";
import { measure } from "./fence-measurement";
import {
  empty,
  fenceModule,
  FENCE_LIMIT,
  type FenceModule,
  type FenceRows,
  type FenceLanguage,
  type Measurement,
} from "./fence-protocol";
import { fenceSelection } from "./fence-selection";
import { createFenceWorkerClient } from "./fence-worker-client";
import { listFence } from "./list-fence";
import { mappedSpans, mappedText, type MappedFence } from "./mapped-fence";
import { quotedFence } from "./quoted-fence";

type VisibleEditor = Pick<EditorView, "state" | "visibleRanges">;
const containers = new Set([
  "Document",
  "Blockquote",
  "BulletList",
  "OrderedList",
  "ListItem",
  "FencedCode",
]);

interface Body {
  language: FenceLanguage;
  from: number;
  to: number;
  painted?: boolean;
  mapping?: MappedFence;
}

function sameBody(a: Body, b: Body) {
  return a.from === b.from && a.to === b.to && a.language === b.language;
}

function scanVisible(
  { state, visibleRanges }: VisibleEditor,
  bodies?: Body[],
  includeDialects = false
) {
  if (
    getEditorMode(state) !== "editing" ||
    isSafeSource(state) ||
    state.field(editorFaultSession, false)?.fault
  )
    return false;
  const tree = syntaxTree(state);
  const folds = foldedRanges(state);
  let demand = false;
  let lastContainer = -1;
  const selection = bodies && fenceSelection(bodies);
  const complete = state
    .field(asyncMarkdownSession, false)
    ?.hasCompleteTree(state.doc, tree);
  for (const { from, to } of visibleRanges) {
    if (from >= to) continue;
    tree.iterate({
      from,
      to,
      enter(node) {
        if (
          (demand && !bodies) ||
          selection?.full() ||
          node.to <= from ||
          node.from >= to
        )
          return false;
        if (node.name !== "CodeText") return containers.has(node.name);
        const fence = node.node.parent;
        if (fence?.name !== "FencedCode") return;
        if (fence.from === lastContainer) return;
        const parent = fence.parent?.name;
        const container =
          parent === "Blockquote"
            ? quotedFence
            : parent === "ListItem"
              ? listFence
              : undefined;
        if (container && bodies) {
          lastContainer = fence.from;
          if (!includeDialects) return;
        }
        const info = fence.firstChild?.nextSibling;
        if (info?.name !== "CodeInfo") return;
        // Examine the original info token, never a sanitized display label.
        const prefix = state.sliceDoc(
          info.from,
          Math.min(info.from + FENCE_INFO_PREFIX, info.to)
        );
        const language = fenceLanguageId(prefix);
        if (!language || (!includeDialects && language !== "javascript"))
          return;
        // CM can include short replacements in visibleRanges. A code or
        // ancestor heading fold hides the whole body, even on a full viewport.
        let hidden = false;
        // An unclosed fence can leave its final LF outside the fold.
        const { from: lineStart, to: openingEnd } = state.doc.lineAt(info.from);
        folds.between(openingEnd, openingEnd, (start, end) => {
          if (start <= openingEnd && end > openingEnd) {
            hidden = true;
            return false;
          }
        });
        if (hidden) return;
        if (container && selection) {
          if (!complete && !syntaxTreeAvailable(state, fence.to)) return;
          const mapping = container(state.doc, fence);
          if (mapping) {
            demand = true;
            selection.add(
              { from: mapping.from, to: mapping.to, language, mapping },
              mapping.units
            );
          }
          return;
        }
        const close = node.node.nextSibling;
        // With just one empty line, CodeText can include the separator LF.
        if (
          close?.name === "CodeMark" &&
          state.doc.lineAt(close.from).from - 1 <= node.from
        )
          return;
        demand = true;
        if (!bodies || !selection) return;
        // A single continuous body maps to Markdown offsets without decoding
        // list indentation or removing quote marks. Never parse a partial block.
        const length = node.to - node.from;
        // CodeText already includes each editable line's indentation. Keep
        // it in LF coordinates so marks, limits and scroll reuse agree.
        const prefixLength = fence.from - lineStart;
        const allowedPrefix = lineStart === 0 ? /^\uFEFF? {0,3}$/ : /^ {1,3}$/;
        if (
          length > FENCE_LIMIT.single ||
          parent !== "Document" ||
          (prefixLength !== 0 &&
            (prefixLength > 4 ||
              !allowedPrefix.test(state.sliceDoc(lineStart, fence.from)))) ||
          node.from !== openingEnd + 1 ||
          close?.name !== "CodeMark" ||
          node.to !== state.doc.lineAt(close.from).from - 1 ||
          (!complete && !syntaxTreeAvailable(state, fence.to)) ||
          bodies.some((body) => body.from === node.from)
        )
          return;
        selection.add({ from: node.from, to: node.to, language }, length);
      },
    });
    if ((demand && !bodies) || selection?.full()) break;
  }
  selection?.finish();
  return demand;
}

export function needsJavaScript(view: VisibleEditor) {
  return scanVisible(view);
}

function schedule(run: () => void) {
  const timer = setTimeout(run, 60);
  return () => clearTimeout(timer);
}

interface Redraw {
  before: number;
  kept: number;
  ms: number;
}

export function createFenceLanguageLab(
  load: "direct" | "worker" | FenceLoader = "direct",
  defer = schedule,
  color: boolean | "reuse" | "bounded" | "lines" = false
) {
  return createFenceSession(load, defer, color, true);
}

// One registry per ordinary window. No source highlighting, cache retention
// experiments or view-update timing probes accompany this extension.
export function createEditingFenceHighlighting(
  load?: FenceWorkerLoader,
  defer = schedule,
  options?: Parameters<typeof createFenceModules>[1]
) {
  const { plugin } = createFenceSession(
    "worker",
    defer,
    "lines",
    false,
    createFenceModules(load, options)
  );
  return [plugin, fenceColorTheme()] as const;
}

function createFenceSession(
  load: "direct" | "worker" | FenceLoader,
  defer: typeof schedule,
  color: boolean | "reuse" | "bounded" | "lines",
  observe: boolean,
  createView?: ReturnType<typeof createFenceModules>
) {
  const active = new Set<{
    queue(): void;
    result: Measurement;
    bytes: number;
    marks: number;
    limited: number;
    headOffset: number | undefined;
    updateMs: number;
    scroll?: Redraw;
    edit?: Redraw;
    client?: ReturnType<typeof createFenceWorkerClient>;
  }>();
  const registry = createFenceLanguageRegistry(load, () => {
    for (const slot of active) slot.queue();
  });
  const plugin = ViewPlugin.define(
    (view) => {
      const modules = createView?.(() => !view.compositionStarted);
      let requested: Body[] | undefined;
      // A successful empty result counts too. Keep only this viewport's
      // markers, never the text or the worker's arrays.
      function remember(bodies: Body[], reuse: boolean) {
        if (reuse && requested) {
          for (const body of bodies)
            body.painted = requested.some(
              (old) => old.painted && sameBody(body, old)
            );
        }
        requested = bodies;
      }
      let generation = 0;
      let decorations = Decoration.none;
      let delayed = false;
      let pending:
        | {
            kind: "edit" | "scroll";
            start: number;
            before: number;
          }
        | undefined;
      let cancel: (() => void) | undefined;
      let cancelFocus: (() => void) | undefined;
      let focusAfterComposition = false;
      function clearFocusRetry() {
        cancelFocus?.();
        cancelFocus = undefined;
        focusAfterComposition = false;
      }
      function retryOnFocus() {
        if (!modules?.hasDeferred() || cancelFocus || cancel) return;
        // Keep even synchronous worker replies outside CodeMirror updates.
        const stop = defer(() => {
          if (cancelFocus !== stop) return;
          cancelFocus = undefined;
          if (!view.hasFocus) return;
          if (view.compositionStarted) focusAfterComposition = true;
          else modules.retryDeferred();
        });
        cancelFocus = stop;
      }
      const slot = {
        result: empty(),
        bytes: 0,
        marks: 0,
        limited: 0,
        headOffset: undefined as number | undefined,
        updateMs: 0,
        scroll: undefined as Redraw | undefined,
        edit: undefined as Redraw | undefined,
        client: undefined as
          ReturnType<typeof createFenceWorkerClient> | undefined,
        queue(immediate = false) {
          const current = generation;
          const run = () => {
            const parser = registry.engine("javascript");
            if (current !== generation) return;
            cancel = undefined;
            const bodies: Body[] = [];
            scanVisible(view, bodies, !observe);
            if (modules) {
              remember(bodies, true);
              if (bodies.length && bodies.every((body) => body.painted)) return;
            }
            if (!bodies.length) {
              modules?.cancel();
              slot.client?.cancel(true);
              return;
            }
            const texts = bodies.map(({ from, to, mapping }) =>
              mapping
                ? mappedText(view.state.doc, mapping)
                : view.state.sliceDoc(from, to)
            );
            function publish(
              result: Measurement | undefined,
              rows?: FenceRows,
              waiting?: ReadonlySet<FenceModule>
            ) {
              if (
                current === generation &&
                !view.state.field(editorFaultSession, false)?.fault
              ) {
                if (observe && result) {
                  slot.result = result;
                  slot.bytes =
                    rows?.reduce((n, row) => n + (row?.byteLength ?? 0), 0) ??
                    0;
                }
                if (
                  !color ||
                  !rows ||
                  (result?.spans === 0 && !decorations.size)
                )
                  return;
                if (view.compositionStarted) {
                  delayed = true;
                  return;
                }
                const start = observe ? performance.now() : 0;
                pending = undefined;
                if (observe) {
                  const head = view.state.selection.main.head;
                  slot.headOffset = head - view.state.doc.lineAt(head).from;
                }
                const batch =
                  color === "bounded" || color === "lines"
                    ? boundedFenceRows(texts, rows, color)
                    : { rows, limited: 0 };
                slot.limited = batch.limited;
                const previous = decorations.size;
                decorations = fenceColors(
                  bodies,
                  batch.rows.map((row, i) => {
                    const mapping = bodies[i].mapping;
                    return mapping && row ? mappedSpans(mapping, row) : row;
                  }),
                  waiting && previous
                    ? (i) =>
                        bodies[i].painted ||
                        waiting.has(fenceModule(bodies[i].language))
                          ? decorations
                          : undefined
                    : undefined
                );
                if (modules)
                  rows.forEach((row, i) => {
                    if (row !== null) bodies[i].painted = true;
                  });
                slot.marks = decorations.size;
                // Refresh the view-local marks without a document transaction.
                if (previous || slot.marks) view.update([]);
                if (observe && generation === current)
                  slot.updateMs = performance.now() - start;
              }
            }
            if (modules) {
              modules.run(
                texts,
                bodies.map((body) => body.language),
                () =>
                  current === generation &&
                  !view.state.field(editorFaultSession, false)?.fault,
                (rows, waiting) => publish(undefined, rows, waiting),
                {
                  document: view.state.doc,
                  positions: bodies.map((body) => body.from),
                  completed: bodies.map((body) => !!body.painted),
                }
              );
            } else if (typeof parser === "function") {
              slot.client ??= createFenceWorkerClient(parser);
              slot.client.run(
                texts,
                publish,
                bodies.map((body) => body.language)
              );
            } else if (parser) publish(measure(texts, parser));
          };
          if (immediate) run();
          else cancel = defer(run);
        },
      };
      function request(
        target?: VisibleEditor,
        scroll = false,
        immediate = false
      ) {
        const retain = scroll && !!decorations.size;
        const bodies: Body[] | undefined = modules || retain ? [] : undefined;
        const demand = target && scanVisible(target, bodies, !observe);
        // Only a pure scroll preserves the meaning of these offsets. Keep
        // the original timer, import or worker even before the first paint.
        if (modules && bodies) {
          const previous = requested;
          if (
            scroll &&
            previous?.length === bodies.length &&
            bodies.every((body, i) => sameBody(body, previous[i])) &&
            !modules.needsRetry()
          )
            return;
          remember(bodies, scroll);
        }
        const next = modules ? !!bodies?.length : !!demand;
        const keep = retain ? bodies : undefined;
        generation++;
        clearFocusRetry();
        cancel?.();
        cancel = undefined;
        if (modules && scroll && bodies && next)
          modules.pause(view.state.doc, bodies);
        else modules?.cancel(bodies?.map((body) => body.language));
        slot.client?.cancel(!next);
        if (observe) {
          slot.result = empty();
          slot.bytes = 0;
          slot.limited = 0;
          slot.headOffset = undefined;
          slot.updateMs = 0;
        }
        // A pure viewport change cannot change token offsets. Only retain
        // whole bodies that fit the NEW batch, including its aggregate cap.
        decorations =
          next && keep?.length
            ? decorations.update({
                filter: (from, to) =>
                  keep.some((body) => from >= body.from && to <= body.to),
              })
            : Decoration.none;
        slot.marks = decorations.size;
        delayed = false;
        if (modules) {
          if (bodies?.some((body) => !body.painted)) slot.queue(immediate);
          return;
        }
        if (!next) {
          active.delete(slot);
          return;
        }
        if (!active.has(slot)) {
          active.add(slot);
          void registry.acquire("javascript");
        }
        if (registry.engine("javascript")) slot.queue();
      }
      if (modules?.shared && view.hasFocus) modules.activate();
      request(view);
      let destroyed = false;
      function currentSample() {
        if (
          destroyed ||
          !view.inView ||
          view.compositionStarted ||
          cancel ||
          !requested?.length ||
          requested.length > 2
        )
          return false;
        const batch = requested;
        const language = batch[0].language;
        if (fenceModule(language) !== language) return false;
        const visible: Body[] = [];
        scanVisible(view, visible, true);
        return (
          visible.length === batch.length &&
          visible.every(
            (body, i) => body.language === language && sameBody(body, batch[i])
          )
        );
      }
      function ready() {
        return (
          currentSample() &&
          !!requested?.every((body) => {
            if (!body.painted) return false;
            const mark = decorations.iter(body.from);
            return !!mark.value && mark.from >= body.from && mark.to <= body.to;
          })
        );
      }
      return {
        // The region lab issues all three warm requests in one button event.
        // Only bypass the debounce, never the shared queue or the Worker.
        probe: modules?.shared
          ? {
              ready,
              repaint() {
                // Updating another view can tear this one down synchronously.
                if (!ready()) return;
                const turn = generation + 1;
                request(view, false, true);
                if (destroyed || generation !== turn) return;
                view.update([]);
                return () => generation === turn && currentSample();
              },
              deferred: () => modules.hasDeferred(),
              marks: () => decorations.size,
            }
          : undefined,
        get decorations() {
          return decorations;
        },
        resume() {
          // Two composition sessions may finish before the same retry runs.
          // A new document or batch already cancelled the old timer.
          if (delayed) {
            delayed = false;
            clearFocusRetry();
            if (!cancel) slot.queue();
          } else if (focusAfterComposition) {
            focusAfterComposition = false;
            retryOnFocus();
          }
          if (!cancel && modules?.shared) modules.resumeAfterComposition();
        },
        update(update: ViewUpdate) {
          pending = undefined;
          if (
            observe &&
            color &&
            decorations.size &&
            (update.docChanged || update.viewportChanged)
          )
            pending = {
              kind: update.docChanged ? "edit" : "scroll",
              start: performance.now(),
              before: decorations.size,
            };
          const invalid =
            update.docChanged ||
            getEditorMode(update.startState) !== getEditorMode(update.state) ||
            foldedRanges(update.startState) !== foldedRanges(update.state) ||
            update.transactions.some(
              (tr) =>
                tr.reconfigured &&
                !(modules?.shared && onlyEditorPermissionChanged(tr))
            ) ||
            syntaxTree(update.startState) !== syntaxTree(update.state) ||
            update.state.field(editorFaultSession, false)?.fault;
          const focusChanged = modules?.shared && update.focusChanged;
          if (focusChanged) {
            if (view.hasFocus) modules.activate();
            else {
              modules.deactivate();
              clearFocusRetry();
            }
          }
          if (invalid || update.viewportChanged)
            request(update.view, typeof color === "string" && !invalid);
          if (focusChanged && view.hasFocus) retryOnFocus();
        },
        docViewUpdate() {
          if (!pending) return;
          const { kind, start, before } = pending;
          pending = undefined;
          slot[kind] = {
            before,
            kept: decorations.size,
            ms: performance.now() - start,
          };
        },
        destroy() {
          destroyed = true;
          modules?.deactivate();
          request();
        },
      };
    },
    color
      ? {
          decorations: (value) => value.decorations,
          eventObservers: {
            compositionend() {
              this.resume();
            },
          },
        }
      : undefined
  );
  return {
    plugin,
    read() {
      const { loads, hits, status } = registry.read("javascript");
      return {
        active: active.size,
        loads,
        hits,
        status: active.size ? status : "无需求",
      };
    },
    background() {
      if (typeof registry.engine("javascript") !== "function") return undefined;
      const single =
        active.size === 1 ? active.values().next().value : undefined;
      const total = {
        live: 0,
        running: 0,
        completed: 0,
        failed: 0,
        ms: 0,
        bytes: 0,
        color: !!color,
        limitedUnit: color === "lines" ? "行" : "块",
        limited: 0,
        headOffset: single?.headOffset,
        redraw:
          color && single
            ? { edit: single.edit, scroll: single.scroll }
            : undefined,
        marks: 0,
        updateMs: 0,
      };
      for (const { client, bytes, marks, updateMs, limited } of active) {
        if (!client) continue;
        total.limited += limited;
        total.bytes += bytes;
        total.marks += marks;
        total.updateMs += updateMs;
        const sample = client.read();
        if (sample.live) total.live++;
        if (sample.state === "解析中") total.running++;
        if (sample.state === "完成") total.completed++;
        if (sample.state === "失败") total.failed++;
        total.ms += sample.ms;
      }
      return total;
    },
    parsed() {
      const total = empty();
      for (const { result } of active) {
        total.blocks += result.blocks;
        total.units += result.units;
        total.spans += result.spans;
        total.failures += result.failures;
      }
      return total;
    },
  };
}

export type FenceLanguageLab = ReturnType<typeof createFenceLanguageLab>;
